const Trainer = require('../models/Trainer');
const User = require('../models/User');
const Class = require('../models/Class');
const Attendance = require('../models/Attendance');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, escapeRegex } = require('../utils/helpers');
const { paginate } = require('../utils/pagination');
const assignments = require('../services/assignmentService');

const TRAINER_FIELDS = [
  'name', 'email', 'phone', 'specialization', 'experience',
  'certifications', 'bio', 'availability', 'salary'
];

const withRelations = (query) =>
  query
    .populate('assignedMembers', 'name email phone membershipStatus')
    .populate('assignedClasses', 'name schedule category status');

const findTrainer = async (id) => {
  const trainer = await Trainer.findById(id);
  if (!trainer) throw new AppError('Trainer not found', 404);
  return trainer;
};

const findMember = async (id) => {
  const member = await User.findOne({ _id: id, role: 'member' });
  if (!member) throw new AppError('Member not found', 404);
  return member;
};

// GET /trainers?search=&status=&page=&limit=
exports.listTrainers = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const filter = {};

  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { specialization: rx }];
  }

  const query = withRelations(Trainer.find(filter)).sort({ createdAt: -1 });
  res.json(await paginate(req, res, Trainer, filter, query));
});

// GET /trainers/:id
exports.getTrainer = asyncHandler(async (req, res) => {
  const trainer = await withRelations(Trainer.findById(req.params.id));
  if (!trainer) throw new AppError('Trainer not found', 404);
  res.json(trainer);
});

// POST /trainers
exports.createTrainer = asyncHandler(async (req, res) => {
  const data = pick(req.body, TRAINER_FIELDS);

  if (await Trainer.exists({ email: data.email })) {
    throw new AppError('Trainer already exists with this email', 409);
  }

  const trainer = await Trainer.create({ ...data, certifications: req.body.certifications || [] });
  res.status(201).json(trainer);
});

// PUT /trainers/:id
exports.updateTrainer = asyncHandler(async (req, res) => {
  const trainer = await findTrainer(req.params.id);
  const data = pick(req.body, [...TRAINER_FIELDS, 'status']);

  Object.assign(trainer, data);
  if (Array.isArray(req.body.certifications)) trainer.certifications = req.body.certifications;

  await trainer.save();
  res.json(trainer);
});

// DELETE /trainers/:id
exports.deleteTrainer = asyncHandler(async (req, res) => {
  const trainer = await findTrainer(req.params.id);

  // a class MUST have a trainer, so refuse instead of leaving classes orphaned
  const classCount = await Class.countDocuments({ trainer: trainer._id });
  if (classCount > 0) {
    throw new AppError(
      `This trainer still teaches ${classCount} class(es). Reassign or delete them first.`,
      409
    );
  }

  await Promise.all([
    User.updateMany({ assignedTrainer: trainer._id }, { $unset: { assignedTrainer: 1 } }),
    Attendance.deleteMany({ user: trainer._id, userType: 'trainer' })
  ]);

  await trainer.deleteOne();
  res.json({ message: 'Trainer removed successfully' });
});

// POST /trainers/:id/assign-member   { memberId }
exports.assignMember = asyncHandler(async (req, res) => {
  const trainer = await findTrainer(req.params.id);
  const member = await findMember(req.body.memberId);

  if (member.assignedTrainer && String(member.assignedTrainer) === String(trainer._id)) {
    throw new AppError('Member already assigned to this trainer', 409);
  }

  await assignments.assignTrainerToMember(member, trainer._id);
  res.json(await withRelations(Trainer.findById(trainer._id)));
});

// DELETE /trainers/:id/remove-member/:memberId
exports.removeMember = asyncHandler(async (req, res) => {
  const trainer = await findTrainer(req.params.id);
  const member = await findMember(req.params.memberId);

  if (!member.assignedTrainer || String(member.assignedTrainer) !== String(trainer._id)) {
    throw new AppError('This member is not assigned to this trainer', 404);
  }

  await assignments.unassignTrainerFromMember(member);
  res.json(await withRelations(Trainer.findById(trainer._id)));
});

// POST /trainers/:id/assign-class   { classId }
exports.assignClass = asyncHandler(async (req, res) => {
  const trainer = await findTrainer(req.params.id);
  await assignments.assignClassToTrainer(trainer._id, req.body.classId);
  res.json(await withRelations(Trainer.findById(trainer._id)));
});

// GET /trainers/stats/overview
exports.stats = asyncHandler(async (req, res) => {
  const [totalTrainers, activeTrainers, inactiveTrainers] = await Promise.all([
    Trainer.countDocuments(),
    Trainer.countDocuments({ status: 'active' }),
    Trainer.countDocuments({ status: 'inactive' })
  ]);
  res.json({ totalTrainers, activeTrainers, inactiveTrainers });
});
