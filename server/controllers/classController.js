const Class = require('../models/Class');
const User = require('../models/User');
const Trainer = require('../models/Trainer');
const Plan = require('../models/Plan');
const Attendance = require('../models/Attendance');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, escapeRegex } = require('../utils/helpers');
const { paginate } = require('../utils/pagination');
const membership = require('../services/membershipService');
const assignments = require('../services/assignmentService');

// Trainer fields a PUBLIC visitor may see. (Before: the whole trainer document,
// including salary, email and phone, was exposed to anyone.)
const PUBLIC_TRAINER_FIELDS = 'name specialization experience bio';

const isAdmin = (req) => req.user && req.user.role === 'admin';

const findClass = async (id) => {
  const gymClass = await Class.findById(id);
  if (!gymClass) throw new AppError('Class not found', 404);
  return gymClass;
};

const findMember = async (id) => {
  const member = await User.findOne({ _id: id, role: 'member' });
  if (!member) throw new AppError('Member not found', 404);
  return member;
};

// GET /classes   (public; admins get the full view)
exports.listClasses = asyncHandler(async (req, res) => {
  const { status, category, day, search } = req.query;
  const filter = {};

  // guests and members only ever see active classes; admins can filter by status
  if (isAdmin(req)) {
    if (status) filter.status = status;
  } else {
    filter.status = 'active';
  }
  if (category) filter.category = category;
  if (day) filter['schedule.day'] = day;
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');

  const query = Class.find(filter)
    .populate('trainer', isAdmin(req) ? undefined : PUBLIC_TRAINER_FIELDS)
    .sort({ 'schedule.day': 1, 'schedule.startTime': 1 });

  res.json(await paginate(req, res, Class, filter, query));
});

// GET /classes/:id   (public; admins get the full view)
exports.getClass = asyncHandler(async (req, res) => {
  const gymClass = await Class.findById(req.params.id).populate(
    'trainer',
    isAdmin(req) ? undefined : PUBLIC_TRAINER_FIELDS
  );

  if (!gymClass || (!isAdmin(req) && gymClass.status !== 'active')) {
    throw new AppError('Class not found', 404);
  }
  res.json(gymClass);
});

// GET /classes/:id/members   (admin: who is enrolled?)
exports.classMembers = asyncHandler(async (req, res) => {
  const gymClass = await Class.findById(req.params.id).populate(
    'enrolledMembers',
    'name email phone membershipStatus'
  );
  if (!gymClass) throw new AppError('Class not found', 404);
  res.json(gymClass.enrolledMembers);
});

// POST /classes
exports.createClass = asyncHandler(async (req, res) => {
  const data = pick(req.body, [
    'name', 'description', 'trainer', 'capacity', 'duration', 'difficulty', 'price', 'category'
  ]);
  const schedule = pick(req.body.schedule || {}, ['day', 'startTime', 'endTime']);

  await assignments.getActiveTrainer(data.trainer);

  const gymClass = await Class.create({ ...data, schedule });
  await assignments.syncClassTrainer(gymClass._id, null, gymClass.trainer);

  res.status(201).json(await Class.findById(gymClass._id).populate('trainer'));
});

// PUT /classes/:id
exports.updateClass = asyncHandler(async (req, res) => {
  const gymClass = await findClass(req.params.id);
  const data = pick(req.body, [
    'name', 'description', 'capacity', 'duration', 'difficulty', 'price', 'status', 'category'
  ]);

  if (data.capacity !== undefined && data.capacity < gymClass.enrolledMembers.length) {
    throw new AppError(
      `Capacity cannot be lower than the ${gymClass.enrolledMembers.length} members already enrolled`,
      400
    );
  }

  Object.assign(gymClass, data);

  // merge schedule fields one by one so a partial schedule doesn't wipe the rest
  const schedule = pick(req.body.schedule || {}, ['day', 'startTime', 'endTime']);
  Object.keys(schedule).forEach((key) => {
    gymClass.schedule[key] = schedule[key];
  });

  let oldTrainer;
  if (req.body.trainer && String(req.body.trainer) !== String(gymClass.trainer)) {
    await assignments.getActiveTrainer(req.body.trainer);
    oldTrainer = gymClass.trainer;
    gymClass.trainer = req.body.trainer;
  }

  await gymClass.save();
  if (oldTrainer) await assignments.syncClassTrainer(gymClass._id, oldTrainer, gymClass.trainer);

  res.json(await Class.findById(gymClass._id).populate('trainer'));
});

// DELETE /classes/:id
exports.deleteClass = asyncHandler(async (req, res) => {
  const gymClass = await findClass(req.params.id);

  if (gymClass.enrolledMembers.length > 0) {
    throw new AppError(
      `${gymClass.enrolledMembers.length} member(s) are enrolled. Set the class status to "cancelled" instead, or unenroll everyone first.`,
      409
    );
  }

  await Promise.all([
    Trainer.updateOne({ _id: gymClass.trainer }, { $pull: { assignedClasses: gymClass._id } }),
    Plan.updateMany({ classesIncluded: gymClass._id }, { $pull: { classesIncluded: gymClass._id } }),
    Attendance.updateMany({ class: gymClass._id }, { $unset: { class: 1 } })
  ]);

  await gymClass.deleteOne();
  res.json({ message: 'Class removed successfully' });
});

// POST /classes/:id/enroll   { memberId }   (admin enrols a member)
exports.enrollMember = asyncHandler(async (req, res) => {
  const member = await findMember(req.body.memberId);
  await membership.enrollInClass(member, req.params.id);
  res.json(await Class.findById(req.params.id).populate('enrolledMembers', 'name email phone'));
});

// DELETE /classes/:id/unenroll/:memberId
exports.unenrollMember = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.memberId);
  await membership.unenrollFromClass(member, req.params.id);
  res.json(await Class.findById(req.params.id).populate('enrolledMembers', 'name email phone'));
});

// GET /classes/stats/overview
exports.stats = asyncHandler(async (req, res) => {
  const [totalClasses, activeClasses, enrolled] = await Promise.all([
    Class.countDocuments(),
    Class.countDocuments({ status: 'active' }),
    Class.aggregate([{ $group: { _id: null, total: { $sum: { $size: '$enrolledMembers' } } } }])
  ]);

  res.json({ totalClasses, activeClasses, totalEnrolled: enrolled[0] ? enrolled[0].total : 0 });
});
