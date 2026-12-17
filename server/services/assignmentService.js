// Keeps two-sided relationships in sync.
// MongoDB has no foreign keys, so "member <-> trainer" and "class <-> trainer"
// are stored on BOTH documents. These helpers always update both sides.
const Trainer = require('../models/Trainer');
const Class = require('../models/Class');
const AppError = require('../utils/AppError');

const sameId = (a, b) => String(a) === String(b);

const getActiveTrainer = async (trainerId) => {
  const trainer = await Trainer.findById(trainerId);
  if (!trainer) throw new AppError('Trainer not found', 404);
  if (trainer.status !== 'active') throw new AppError('Trainer is not active', 400);
  return trainer;
};

const assignTrainerToMember = async (member, trainerId) => {
  const trainer = await getActiveTrainer(trainerId);

  // moving from another trainer? remove the member from the old one first
  if (member.assignedTrainer && !sameId(member.assignedTrainer, trainer._id)) {
    await Trainer.updateOne({ _id: member.assignedTrainer }, { $pull: { assignedMembers: member._id } });
  }

  await Trainer.updateOne({ _id: trainer._id }, { $addToSet: { assignedMembers: member._id } });
  member.assignedTrainer = trainer._id;
  await member.save();
};

const unassignTrainerFromMember = async (member) => {
  if (member.assignedTrainer) {
    await Trainer.updateOne({ _id: member.assignedTrainer }, { $pull: { assignedMembers: member._id } });
  }
  member.assignedTrainer = undefined;
  await member.save();
};

// Keep Trainer.assignedClasses in step with Class.trainer
const syncClassTrainer = async (classId, oldTrainerId, newTrainerId) => {
  if (oldTrainerId && !sameId(oldTrainerId, newTrainerId)) {
    await Trainer.updateOne({ _id: oldTrainerId }, { $pull: { assignedClasses: classId } });
  }
  await Trainer.updateOne({ _id: newTrainerId }, { $addToSet: { assignedClasses: classId } });
};

const assignClassToTrainer = async (trainerId, classId) => {
  const trainer = await getActiveTrainer(trainerId);
  const gymClass = await Class.findById(classId);
  if (!gymClass) throw new AppError('Class not found', 404);
  if (sameId(gymClass.trainer, trainer._id)) {
    throw new AppError('Class is already assigned to this trainer', 409);
  }

  const oldTrainerId = gymClass.trainer;
  gymClass.trainer = trainer._id;
  await gymClass.save();
  await syncClassTrainer(gymClass._id, oldTrainerId, trainer._id);
};

module.exports = {
  getActiveTrainer,
  assignTrainerToMember,
  unassignTrainerFromMember,
  syncClassTrainer,
  assignClassToTrainer
};
