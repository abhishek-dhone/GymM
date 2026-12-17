const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Trainer = require('../models/Trainer');
const Class = require('../models/Class');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick, isDateKey, toDateKey } = require('../utils/helpers');
const { paginate } = require('../utils/pagination');

// Only these person fields are sent to the admin UI (no password, no purchase history)
const withRelations = (query) =>
  query.populate({ path: 'user', select: 'name email phone' }).populate('class', 'name');

// 'YYYY-MM-DD' or full ISO date -> 'YYYY-MM-DD' in the gym's timezone
const toKey = (value) => (isDateKey(value) ? value : toDateKey(new Date(value)));

const findRecord = async (id) => {
  const record = await Attendance.findById(id);
  if (!record) throw new AppError('Attendance record not found', 404);
  return record;
};

// GET /attendance?date=&userType=&userId=&page=&limit=
exports.listAttendance = asyncHandler(async (req, res) => {
  const { date, userType, userId } = req.query;
  const filter = {};

  if (date) filter.dateKey = toKey(date);
  if (userType) filter.userType = userType;
  if (userId) filter.user = userId;

  const query = withRelations(Attendance.find(filter)).sort({ date: -1, checkInTime: -1 });
  res.json(await paginate(req, res, Attendance, filter, query));
});

// GET /attendance/:id
exports.getAttendance = asyncHandler(async (req, res) => {
  const record = await withRelations(Attendance.findById(req.params.id));
  if (!record) throw new AppError('Attendance record not found', 404);
  res.json(record);
});

// POST /attendance
exports.createAttendance = asyncHandler(async (req, res) => {
  const { user, userType, date, class: classId } = req.body;
  const data = pick(req.body, ['checkInTime', 'checkOutTime', 'status', 'notes']);

  // the person must exist in the RIGHT collection (members -> User, trainers -> Trainer)
  const personExists =
    userType === 'trainer'
      ? await Trainer.exists({ _id: user })
      : await User.exists({ _id: user, role: 'member' });
  if (!personExists) throw new AppError(userType === 'trainer' ? 'Trainer not found' : 'Member not found', 404);

  if (classId && !(await Class.exists({ _id: classId }))) throw new AppError('Class not found', 404);

  let dateKey;
  let when;
  if (date && isDateKey(date)) {
    dateKey = date;
    when = new Date(`${date}T00:00:00.000Z`);
  } else {
    when = date ? new Date(date) : new Date();
    dateKey = toDateKey(when);
  }

  // friendly message; the unique index (user + userType + dateKey) is the real guard against races
  if (await Attendance.exists({ user, userType, dateKey })) {
    throw new AppError('Attendance already marked for this person on this date', 409);
  }

  const record = await Attendance.create({
    user,
    userType,
    date: when,
    dateKey,
    class: classId || undefined,
    ...data
  });

  res.status(201).json(await withRelations(Attendance.findById(record._id)));
});

// PUT /attendance/:id
exports.updateAttendance = asyncHandler(async (req, res) => {
  const record = await findRecord(req.params.id);
  const data = pick(req.body, ['checkInTime', 'checkOutTime', 'status', 'class']);

  Object.assign(record, data);
  if (req.body.notes !== undefined) record.notes = req.body.notes;

  await record.save();
  res.json(await withRelations(Attendance.findById(record._id)));
});

// DELETE /attendance/:id
exports.deleteAttendance = asyncHandler(async (req, res) => {
  const record = await findRecord(req.params.id);
  await record.deleteOne();
  res.json({ message: 'Attendance record removed successfully' });
});

// GET /attendance/user/:userId?startDate=&endDate=
exports.userHistory = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const filter = { user: req.params.userId };

  if (startDate || endDate) {
    filter.dateKey = {};
    if (startDate) filter.dateKey.$gte = toKey(startDate);
    if (endDate) filter.dateKey.$lte = toKey(endDate);
  }

  res.json(await Attendance.find(filter).populate('class', 'name').sort({ date: -1 }));
});

// GET /attendance/stats/overview
exports.stats = asyncHandler(async (req, res) => {
  const today = toDateKey();
  const monthStart = `${today.slice(0, 8)}01`; // 'YYYY-MM-01'

  const [todayTotal, todayMembers, todayTrainers, monthlyTotal] = await Promise.all([
    Attendance.countDocuments({ dateKey: today, status: 'present' }),
    Attendance.countDocuments({ dateKey: today, userType: 'member', status: 'present' }),
    Attendance.countDocuments({ dateKey: today, userType: 'trainer', status: 'present' }),
    Attendance.countDocuments({ dateKey: { $gte: monthStart, $lte: today }, status: 'present' })
  ]);

  res.json({ todayTotal, todayMembers, todayTrainers, monthlyTotal });
});

// GET /attendance/report/date-range?startDate=&endDate=&userType=
exports.report = asyncHandler(async (req, res) => {
  const { startDate, endDate, userType } = req.query;
  const filter = { dateKey: { $gte: toKey(startDate), $lte: toKey(endDate) } };
  if (userType) filter.userType = userType;

  const attendance = await withRelations(Attendance.find(filter)).sort({ date: -1 });

  const count = (status) => attendance.filter((a) => a.status === status).length;
  const present = count('present');

  res.json({
    attendance,
    statistics: {
      total: attendance.length,
      present,
      absent: count('absent'),
      late: count('late'),
      presentPercentage: attendance.length ? ((present / attendance.length) * 100).toFixed(2) : 0
    }
  });
});
