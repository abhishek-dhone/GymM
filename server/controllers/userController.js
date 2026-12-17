// Admin management of MEMBERS (role = 'member'). Admin accounts can't be
// edited or deleted through these endpoints.
const User = require('../models/User');
const Class = require('../models/Class');
const Trainer = require('../models/Trainer');
const Attendance = require('../models/Attendance');
const RefreshToken = require('../models/RefreshToken');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, escapeRegex } = require('../utils/helpers');
const { paginate } = require('../utils/pagination');
const tokens = require('../services/tokenService');
const membership = require('../services/membershipService');
const assignments = require('../services/assignmentService');

const MEMBER_FIELDS = ['name', 'email', 'phone', 'address', 'dateOfBirth', 'gender', 'membershipStatus'];

const findMember = async (id) => {
  const member = await User.findOne({ _id: id, role: 'member' });
  if (!member) throw new AppError('Member not found', 404);
  return member;
};

const populatedMember = (id) =>
  User.findById(id)
    .populate('assignedPlan')
    .populate('assignedClasses')
    .populate('assignedTrainer')
    .populate('purchasedPlans.plan')
    .populate('purchasedClasses.class');

// GET /users?search=&status=&page=&limit=
exports.listMembers = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const filter = { role: 'member' };

  if (status) filter.membershipStatus = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const query = User.find(filter)
    .populate('assignedPlan')
    .populate('assignedClasses')
    .populate('assignedTrainer')
    .sort({ createdAt: -1 });

  res.json(await paginate(req, res, User, filter, query));
});

// GET /users/:id
exports.getMember = asyncHandler(async (req, res) => {
  await findMember(req.params.id);
  res.json(await populatedMember(req.params.id));
});

// POST /users
exports.createMember = asyncHandler(async (req, res) => {
  const data = pick(req.body, [...MEMBER_FIELDS, 'password']);

  if (await User.exists({ email: data.email })) {
    throw new AppError('Member already exists with this email', 409);
  }

  const member = await User.create({
    ...data,
    membershipStatus: data.membershipStatus || 'inactive',
    role: 'member'
  });

  res.status(201).json(member); // password hash removed by the User toJSON transform
});

// PUT /users/:id
exports.updateMember = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  const data = pick(req.body, [...MEMBER_FIELDS, 'password']);
  const passwordChanged = Boolean(data.password);

  Object.assign(member, data);
  await member.save();

  // if an admin resets a password, kick the member out of all devices
  if (passwordChanged) await tokens.revokeAllForUser(member._id);

  res.json(member);
});

// DELETE /users/:id
exports.deleteMember = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);

  // MongoDB has no cascading deletes, so we clean up every place that points at this member
  const activePlanIds = member.purchasedPlans.filter((p) => p.status === 'active').map((p) => p.plan);
  await Promise.all([
    Class.updateMany({ enrolledMembers: member._id }, { $pull: { enrolledMembers: member._id } }),
    Trainer.updateMany({ assignedMembers: member._id }, { $pull: { assignedMembers: member._id } }),
    Attendance.deleteMany({ user: member._id, userType: 'member' }),
    RefreshToken.deleteMany({ user: member._id }),
    ...activePlanIds.map((planId) => membership.releasePlanSlot(planId))
  ]);

  await member.deleteOne();
  res.json({ message: 'Member removed successfully' });
});

// POST /users/:id/assign-plan   { planId, duration? }
exports.assignPlan = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  await membership.purchasePlan(member, req.body.planId, { months: req.body.duration });
  res.json(await populatedMember(member._id));
});

// POST /users/:id/cancel-plan
exports.cancelPlan = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  await membership.cancelActivePlan(member);
  res.json(await populatedMember(member._id));
});

// POST /users/:id/assign-class   { classId }
exports.assignClass = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  await membership.enrollInClass(member, req.body.classId);
  res.json(await populatedMember(member._id));
});

// DELETE /users/:id/classes/:classId
exports.removeClass = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  await membership.unenrollFromClass(member, req.params.classId);
  res.json(await populatedMember(member._id));
});

// POST /users/:id/assign-trainer   { trainerId }
exports.assignTrainer = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  await assignments.assignTrainerToMember(member, req.body.trainerId);
  res.json(await populatedMember(member._id));
});

// DELETE /users/:id/trainer
exports.removeTrainer = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.id);
  await assignments.unassignTrainerFromMember(member);
  res.json(await populatedMember(member._id));
});

// GET /users/stats/overview
exports.stats = asyncHandler(async (req, res) => {
  const [totalMembers, activeMembers, inactiveMembers, expiredMembers] = await Promise.all([
    User.countDocuments({ role: 'member' }),
    User.countDocuments({ role: 'member', membershipStatus: 'active' }),
    User.countDocuments({ role: 'member', membershipStatus: 'inactive' }),
    User.countDocuments({ role: 'member', membershipStatus: 'expired' })
  ]);
  res.json({ totalMembers, activeMembers, inactiveMembers, expiredMembers });
});
