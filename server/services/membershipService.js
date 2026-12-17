// Business rules for plans and class enrolment live HERE, in one place,
// so the member flow (/member/*) and the admin flow (/users/*) can never disagree.
//
// Capacity is protected with ATOMIC updates: the "is there space?" check and
// the "+1" happen in ONE database operation. Two people buying the last slot
// at the same moment cannot both succeed (the old code read first, then saved).
const User = require('../models/User');
const Plan = require('../models/Plan');
const Class = require('../models/Class');
const AppError = require('../utils/AppError');
const { addMonths } = require('../utils/helpers');

const sameId = (a, b) => String(a) === String(b);

const releasePlanSlot = (planId) =>
  Plan.updateOne({ _id: planId, currentMembers: { $gt: 0 } }, { $inc: { currentMembers: -1 } });

// Mark finished plans as expired and free their slots. Returns true if something changed.
const expireUserPlans = async (user, now = new Date()) => {
  const toRelease = [];

  user.purchasedPlans.forEach((purchase) => {
    if (purchase.status === 'active' && purchase.expiryDate && purchase.expiryDate <= now) {
      purchase.status = 'expired';
      toRelease.push(purchase.plan);
    }
  });

  if (!toRelease.length) return false;

  if (!user.purchasedPlans.some((p) => p.status === 'active')) {
    user.membershipStatus = 'expired';
    user.assignedPlan = undefined;
  }

  await user.save();
  await Promise.all(toRelease.map(releasePlanSlot));
  return true;
};

// Used by the nightly job (jobs/expireMemberships.js)
const expireAllMemberships = async () => {
  const now = new Date();
  const users = await User.find({
    purchasedPlans: { $elemMatch: { status: 'active', expiryDate: { $lte: now } } }
  });
  let expired = 0;
  for (const user of users) {
    if (await expireUserPlans(user, now)) expired += 1;
  }
  return expired;
};

// Reserve one slot in a plan atomically, or explain why not.
const reservePlanSlot = async (planId) => {
  const plan = await Plan.findOneAndUpdate(
    { _id: planId, status: 'active', $expr: { $lt: ['$currentMembers', '$maxMembers'] } },
    { $inc: { currentMembers: 1 } },
    { new: true }
  );
  if (plan) return plan;

  const existing = await Plan.findById(planId);
  if (!existing) throw new AppError('Plan not found', 404);
  if (existing.status !== 'active') throw new AppError('This plan is not available', 400);
  throw new AppError('This plan has reached maximum capacity', 409);
};

const purchasePlan = async (user, planId, { months } = {}) => {
  await expireUserPlans(user);

  if (user.purchasedPlans.some((p) => p.status === 'active')) {
    throw new AppError(
      'Member already has an active plan. Wait for it to expire or cancel it first.',
      409
    );
  }

  const plan = await reservePlanSlot(planId);

  try {
    const purchaseDate = new Date();
    user.purchasedPlans.push({
      plan: plan._id,
      purchaseDate,
      expiryDate: addMonths(purchaseDate, months || plan.duration),
      pricePaid: plan.discountedPrice,
      status: 'active'
    });
    user.assignedPlan = plan._id;
    user.membershipStatus = 'active';
    await user.save();
  } catch (error) {
    // we already reserved the slot, so give it back (manual rollback, no transactions needed)
    await releasePlanSlot(plan._id);
    throw error;
  }

  return plan;
};

const cancelActivePlan = async (user) => {
  await expireUserPlans(user);

  const active = user.purchasedPlans.find((p) => p.status === 'active');
  if (!active) throw new AppError('Member has no active plan', 400);

  active.status = 'cancelled';
  user.membershipStatus = 'inactive';
  user.assignedPlan = undefined;
  await user.save();
  await releasePlanSlot(active.plan);
};

const enrollInClass = async (user, classId) => {
  const gymClass = await Class.findOneAndUpdate(
    {
      _id: classId,
      status: 'active',
      enrolledMembers: { $ne: user._id },
      $expr: { $lt: [{ $size: '$enrolledMembers' }, '$capacity'] }
    },
    { $addToSet: { enrolledMembers: user._id } },
    { new: true }
  );

  if (!gymClass) {
    const existing = await Class.findById(classId).select('status enrolledMembers');
    if (!existing) throw new AppError('Class not found', 404);
    if (existing.status !== 'active') throw new AppError('This class is not available', 400);
    if (existing.enrolledMembers.some((id) => sameId(id, user._id))) {
      throw new AppError('Member is already enrolled in this class', 409);
    }
    throw new AppError('This class is full', 409);
  }

  try {
    user.assignedClasses.addToSet(gymClass._id);
    if (!user.purchasedClasses.some((c) => sameId(c.class, gymClass._id))) {
      user.purchasedClasses.push({
        class: gymClass._id,
        purchaseDate: new Date(),
        pricePaid: gymClass.price
      });
    }
    await user.save();
  } catch (error) {
    await Class.updateOne({ _id: gymClass._id }, { $pull: { enrolledMembers: user._id } });
    throw error;
  }

  return gymClass;
};

const unenrollFromClass = async (user, classId) => {
  const enrolled =
    user.assignedClasses.some((id) => sameId(id, classId)) ||
    (await Class.exists({ _id: classId, enrolledMembers: user._id }));
  if (!enrolled) throw new AppError('Member is not enrolled in this class', 404);

  await Class.updateOne({ _id: classId }, { $pull: { enrolledMembers: user._id } });
  user.assignedClasses.pull(classId);
  user.purchasedClasses = user.purchasedClasses.filter((c) => !sameId(c.class, classId));
  await user.save();
};

module.exports = {
  expireUserPlans,
  expireAllMemberships,
  purchasePlan,
  cancelActivePlan,
  enrollInClass,
  unenrollFromClass,
  releasePlanSlot
};
