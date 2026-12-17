const Plan = require('../models/Plan');
const Class = require('../models/Class');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick } = require('../utils/helpers');
const { paginate } = require('../utils/pagination');

// public pages only need a few class fields
const PUBLIC_CLASS_FIELDS = 'name category difficulty schedule duration price';

const PLAN_FIELDS = [
  'name', 'description', 'duration', 'price', 'features', 'classesIncluded',
  'membershipType', 'discount', 'benefits', 'restrictions', 'maxMembers'
];

const findPlan = async (id) => {
  const plan = await Plan.findById(id);
  if (!plan) throw new AppError('Plan not found', 404);
  return plan;
};

const assertClassesExist = async (ids = []) => {
  if (!ids.length) return;
  const unique = [...new Set(ids.map(String))];
  const found = await Class.countDocuments({ _id: { $in: unique } });
  if (found !== unique.length) throw new AppError('One or more classes do not exist', 400);
};

// GET /plans   (public: only active plans)
exports.listPlans = asyncHandler(async (req, res) => {
  const plans = await Plan.find({ status: 'active' })
    .populate('classesIncluded', PUBLIC_CLASS_FIELDS)
    .sort({ price: 1 });
  res.json(plans);
});

// GET /plans/:id   (public)
exports.getPlan = asyncHandler(async (req, res) => {
  const plan = await Plan.findById(req.params.id).populate('classesIncluded', PUBLIC_CLASS_FIELDS);
  if (!plan) throw new AppError('Plan not found', 404);
  res.json(plan);
});

// GET /plans/admin/all   (admin: includes inactive plans)
exports.listAllPlans = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const query = Plan.find(filter).populate('classesIncluded').sort({ createdAt: -1 });
  res.json(await paginate(req, res, Plan, filter, query));
});

// POST /plans
exports.createPlan = asyncHandler(async (req, res) => {
  const data = pick(req.body, PLAN_FIELDS); // currentMembers is NOT whitelisted: only the server changes it

  if (await Plan.exists({ name: data.name })) {
    throw new AppError('Plan with this name already exists', 409);
  }
  await assertClassesExist(data.classesIncluded);

  const plan = await Plan.create(data);
  res.status(201).json(await Plan.findById(plan._id).populate('classesIncluded'));
});

// PUT /plans/:id
exports.updatePlan = asyncHandler(async (req, res) => {
  const plan = await findPlan(req.params.id);
  const data = pick(req.body, [...PLAN_FIELDS, 'status']);

  if (data.maxMembers !== undefined && data.maxMembers < plan.currentMembers) {
    throw new AppError(
      `Max members cannot be lower than the ${plan.currentMembers} members currently on this plan`,
      400
    );
  }
  await assertClassesExist(data.classesIncluded);

  Object.assign(plan, data);
  await plan.save();

  res.json(await Plan.findById(plan._id).populate('classesIncluded'));
});

// DELETE /plans/:id
exports.deletePlan = asyncHandler(async (req, res) => {
  const plan = await findPlan(req.params.id);

  // purchase history must keep pointing at a real plan
  if (await User.exists({ 'purchasedPlans.plan': plan._id })) {
    throw new AppError(
      'This plan has purchase history and cannot be deleted. Set its status to "inactive" instead.',
      409
    );
  }

  await plan.deleteOne();
  res.json({ message: 'Plan removed successfully' });
});

// POST /plans/:id/add-class   { classId }
exports.addClass = asyncHandler(async (req, res) => {
  const plan = await findPlan(req.params.id);
  await assertClassesExist([req.body.classId]);

  if (plan.classesIncluded.some((id) => String(id) === String(req.body.classId))) {
    throw new AppError('Class already included in this plan', 409);
  }

  plan.classesIncluded.push(req.body.classId);
  await plan.save();
  res.json(await Plan.findById(plan._id).populate('classesIncluded'));
});

// DELETE /plans/:id/remove-class/:classId
exports.removeClass = asyncHandler(async (req, res) => {
  const plan = await findPlan(req.params.id);
  plan.classesIncluded.pull(req.params.classId);
  await plan.save();
  res.json(await Plan.findById(plan._id).populate('classesIncluded'));
});

// GET /plans/stats/overview
exports.stats = asyncHandler(async (req, res) => {
  const [totalPlans, activePlans, planRevenue, classRevenue, activeMemberships] = await Promise.all([
    Plan.countDocuments(),
    Plan.countDocuments({ status: 'active' }),
    User.aggregate([
      { $unwind: '$purchasedPlans' },
      { $match: { 'purchasedPlans.status': { $ne: 'cancelled' } } },
      { $group: { _id: null, total: { $sum: '$purchasedPlans.pricePaid' } } }
    ]),
    User.aggregate([
      { $unwind: '$purchasedClasses' },
      { $group: { _id: null, total: { $sum: '$purchasedClasses.pricePaid' } } }
    ]),
    Plan.aggregate([{ $group: { _id: null, total: { $sum: '$currentMembers' } } }])
  ]);

  // Revenue now comes from the price stored AT PURCHASE TIME (pricePaid),
  // not from "current price x current members" like before.
  const plans = planRevenue[0] ? planRevenue[0].total : 0;
  const classes = classRevenue[0] ? classRevenue[0].total : 0;

  res.json({
    totalPlans,
    activePlans,
    activeMemberships: activeMemberships[0] ? activeMemberships[0].total : 0,
    planRevenue: plans.toFixed(2),
    classRevenue: classes.toFixed(2),
    totalRevenue: (plans + classes).toFixed(2)
  });
});
