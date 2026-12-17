// Self-service endpoints for a logged-in MEMBER (req.user is the member).
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const membership = require('../services/membershipService');

const DAY_MS = 24 * 60 * 60 * 1000;

const dashboardUser = (id) =>
  User.findById(id)
    .populate('assignedPlan')
    .populate({
      path: 'assignedClasses',
      populate: { path: 'trainer', select: 'name specialization email phone' }
    })
    .populate('assignedTrainer')
    .populate({
      path: 'purchasedPlans.plan',
      select: 'name description price duration features benefits membershipType discount'
    })
    .populate({
      path: 'purchasedClasses.class',
      select: 'name description price schedule duration category',
      populate: { path: 'trainer', select: 'name' }
    });

// GET /member/dashboard
exports.dashboard = asyncHandler(async (req, res) => {
  // lazily expire finished plans so the member never sees stale "active" data
  await membership.expireUserPlans(req.user);

  const user = await dashboardUser(req.user._id);
  const activePurchase = user.purchasedPlans.find((p) => p.status === 'active');

  res.json({
    user,
    stats: {
      activePlans: user.purchasedPlans.filter((p) => p.status === 'active').length,
      totalClasses: user.assignedClasses.length,
      membershipStatus: user.membershipStatus,
      daysRemaining: activePurchase
        ? Math.max(Math.ceil((activePurchase.expiryDate - Date.now()) / DAY_MS), 0)
        : 0
    }
  });
});

// GET /member/plans
exports.myPlans = asyncHandler(async (req, res) => {
  await membership.expireUserPlans(req.user);
  const user = await User.findById(req.user._id).populate('purchasedPlans.plan');
  res.json(user.purchasedPlans);
});

// GET /member/classes
exports.myClasses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: 'assignedClasses',
    populate: { path: 'trainer', select: 'name specialization' }
  });
  res.json(user.assignedClasses);
});

// GET /member/trainer
exports.myTrainer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('assignedTrainer');
  if (!user.assignedTrainer) throw new AppError('No trainer assigned yet', 404);
  res.json(user.assignedTrainer);
});

// POST /member/purchase-plan   { planId }
exports.purchasePlan = asyncHandler(async (req, res) => {
  const plan = await membership.purchasePlan(req.user, req.body.planId);

  const user = await User.findById(req.user._id)
    .populate('purchasedPlans.plan')
    .populate('assignedPlan');

  res.status(201).json({ message: `Plan "${plan.name}" purchased successfully`, user });
});

// POST /member/purchase-class   { classId }
exports.purchaseClass = asyncHandler(async (req, res) => {
  const gymClass = await membership.enrollInClass(req.user, req.body.classId);

  const user = await User.findById(req.user._id).populate({
    path: 'assignedClasses',
    populate: { path: 'trainer', select: 'name specialization' }
  });

  res.status(201).json({ message: `Enrolled in "${gymClass.name}"`, user });
});

// DELETE /member/classes/:classId   (cancel my enrolment)
exports.cancelClass = asyncHandler(async (req, res) => {
  await membership.unenrollFromClass(req.user, req.params.classId);

  const user = await User.findById(req.user._id).populate({
    path: 'assignedClasses',
    populate: { path: 'trainer', select: 'name specialization' }
  });

  res.json({ message: 'Enrolment cancelled', user });
});
