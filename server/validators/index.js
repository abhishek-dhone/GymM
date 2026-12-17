// All request validation rules in one place (express-validator).
// Each export is an array of checks followed by `validate`, so a route
// just does:  router.post('/', rules.createTrainer, controller.create)
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');

const rules = (...checks) => [...checks, validate];

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE = /^[0-9+\-\s()]{7,20}$/;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CATEGORIES = ['yoga', 'cardio', 'strength', 'crossfit', 'pilates', 'zumba', 'boxing', 'other'];

// `optional({ values: 'falsy' })` = the field may be missing OR an empty string
// (HTML forms send '' for blank inputs)
const opt = (chain) => chain.optional({ values: 'falsy' });

const id = (name = 'id') => param(name).isMongoId().withMessage(`Invalid ${name}`);
const bodyId = (field, label) => body(field).isMongoId().withMessage(`${label} must be a valid id`);

const listQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or more'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100')
];

/* ---------- reusable field groups ---------- */
const personFields = () => [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 60 }).withMessage('Name is too long'),
  body('email').trim().isEmail().withMessage('Please provide a valid email').toLowerCase(),
  opt(body('phone')).trim().matches(PHONE).withMessage('Please provide a valid phone number'),
  opt(body('address')).trim().isLength({ max: 200 }).withMessage('Address is too long'),
  opt(body('dateOfBirth')).isISO8601().withMessage('Date of birth must be a valid date')
    .custom((v) => new Date(v) < new Date()).withMessage('Date of birth must be in the past'),
  opt(body('gender')).isIn(['male', 'female', 'other']).withMessage('Gender must be male, female or other')
];

const newPassword = (field) =>
  body(field)
    .isString().withMessage('Password is required')
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters');

/* ---------- auth ---------- */
const register = rules(...personFields(), newPassword('password'));

const login = rules(
  body('email').trim().isEmail().withMessage('Please provide a valid email').toLowerCase(),
  body('password').isString().notEmpty().withMessage('Please provide a password'),
  opt(body('role')).isIn(['admin', 'member']).withMessage('Role must be admin or member')
);

const updateProfile = rules(
  opt(body('name')).trim().isLength({ min: 1, max: 60 }).withMessage('Name must be 1-60 characters'),
  opt(body('phone')).trim().matches(PHONE).withMessage('Please provide a valid phone number'),
  opt(body('address')).trim().isLength({ max: 200 }).withMessage('Address is too long'),
  opt(body('dateOfBirth')).isISO8601().withMessage('Date of birth must be a valid date'),
  opt(body('gender')).isIn(['male', 'female', 'other']).withMessage('Gender must be male, female or other')
  // password is NOT changed here, use PUT /auth/change-password
);

const changePassword = rules(
  body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  newPassword('newPassword')
    .custom((value, { req }) => value !== req.body.currentPassword)
    .withMessage('New password must be different from the current password')
);

/* ---------- members (admin) ---------- */
const createMember = rules(
  ...personFields(),
  newPassword('password'),
  opt(body('membershipStatus')).isIn(['active', 'inactive', 'expired']).withMessage('Invalid membership status')
);

const updateMember = rules(
  id(),
  opt(body('name')).trim().isLength({ min: 1, max: 60 }).withMessage('Name must be 1-60 characters'),
  opt(body('email')).trim().isEmail().withMessage('Please provide a valid email').toLowerCase(),
  opt(body('phone')).trim().matches(PHONE).withMessage('Please provide a valid phone number'),
  opt(body('address')).trim().isLength({ max: 200 }).withMessage('Address is too long'),
  opt(body('dateOfBirth')).isISO8601().withMessage('Date of birth must be a valid date'),
  opt(body('gender')).isIn(['male', 'female', 'other']).withMessage('Gender must be male, female or other'),
  opt(body('membershipStatus')).isIn(['active', 'inactive', 'expired']).withMessage('Invalid membership status'),
  opt(body('password')).isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters')
);

const listMembers = rules(
  ...listQuery,
  opt(query('status')).isIn(['active', 'inactive', 'expired']).withMessage('Invalid status filter')
);

const assignPlan = rules(
  id(),
  bodyId('planId', 'planId'),
  opt(body('duration')).isInt({ min: 1, max: 60 }).withMessage('Duration must be 1-60 months').toInt()
);
const assignClass = rules(id(), bodyId('classId', 'classId'));
const assignTrainer = rules(id(), bodyId('trainerId', 'trainerId'));
const memberClassParams = rules(id(), id('classId'));

/* ---------- trainers ---------- */
const trainerFields = (required) => {
  const wrap = (chain) => (required ? chain : chain.optional({ values: 'falsy' }));
  return [
    wrap(body('name')).trim().notEmpty().withMessage('Name is required'),
    wrap(body('email')).trim().isEmail().withMessage('Please provide a valid email').toLowerCase(),
    wrap(body('phone')).trim().matches(PHONE).withMessage('Please provide a valid phone number'),
    wrap(body('specialization')).trim().notEmpty().withMessage('Specialization is required'),
    body('experience')
      .if((v) => required || (v !== undefined && v !== ''))
      .isFloat({ min: 0 }).withMessage('Experience must be 0 or more').toFloat(),
    opt(body('certifications')).isArray().withMessage('Certifications must be a list'),
    opt(body('bio')).trim().isLength({ max: 1000 }).withMessage('Bio is too long'),
    opt(body('availability')).isIn(['morning', 'evening', 'full-time', 'part-time']).withMessage('Invalid availability'),
    body('salary')
      .if((v) => v !== undefined && v !== '' && v !== null)
      .isFloat({ min: 0 }).withMessage('Salary must be 0 or more').toFloat()
  ];
};
const createTrainer = rules(...trainerFields(true));
const updateTrainer = rules(
  id(),
  ...trainerFields(false),
  opt(body('status')).isIn(['active', 'inactive']).withMessage('Status must be active or inactive')
);
const listTrainers = rules(
  ...listQuery,
  opt(query('status')).isIn(['active', 'inactive']).withMessage('Invalid status filter')
);
const trainerAssignMember = rules(id(), bodyId('memberId', 'memberId'));
const trainerRemoveMember = rules(id(), id('memberId'));
const trainerAssignClass = rules(id(), bodyId('classId', 'classId'));

/* ---------- classes ---------- */
const classFields = (required) => {
  const wrap = (chain) => (required ? chain : chain.optional({ values: 'falsy' }));
  return [
    wrap(body('name')).trim().notEmpty().withMessage('Class name is required'),
    wrap(body('description')).trim().notEmpty().withMessage('Class description is required'),
    wrap(body('trainer')).isMongoId().withMessage('Trainer must be a valid id'),
    wrap(body('schedule.day')).isIn(DAYS).withMessage('Day must be Monday to Sunday'),
    wrap(body('schedule.startTime')).matches(TIME).withMessage('Start time must be HH:MM (24h)'),
    wrap(body('schedule.endTime')).matches(TIME).withMessage('End time must be HH:MM (24h)'),
    wrap(body('capacity')).isInt({ min: 1, max: 500 }).withMessage('Capacity must be 1-500').toInt(),
    wrap(body('duration')).isInt({ min: 15, max: 480 }).withMessage('Duration must be 15-480 minutes').toInt(),
    body('price')
      .if((v) => required || (v !== undefined && v !== ''))
      .isFloat({ min: 0 }).withMessage('Price must be 0 or more').toFloat(),
    opt(body('difficulty')).isIn(['beginner', 'intermediate', 'advanced']).withMessage('Invalid difficulty'),
    opt(body('category')).isIn(CATEGORIES).withMessage('Invalid category')
  ];
};
const createClass = rules(...classFields(true));
const updateClass = rules(
  id(),
  ...classFields(false),
  opt(body('status')).isIn(['active', 'inactive', 'cancelled']).withMessage('Invalid status')
);
const listClasses = rules(
  ...listQuery,
  opt(query('status')).isIn(['active', 'inactive', 'cancelled']).withMessage('Invalid status filter'),
  opt(query('category')).isIn(CATEGORIES).withMessage('Invalid category filter'),
  opt(query('day')).isIn(DAYS).withMessage('Invalid day filter')
);
const classEnroll = rules(id(), bodyId('memberId', 'memberId'));
const classUnenroll = rules(id(), id('memberId'));

/* ---------- plans ---------- */
const planFields = (required) => {
  const wrap = (chain) => (required ? chain : chain.optional({ values: 'falsy' }));
  return [
    wrap(body('name')).trim().notEmpty().withMessage('Plan name is required'),
    wrap(body('description')).trim().notEmpty().withMessage('Plan description is required'),
    wrap(body('duration')).isInt({ min: 1, max: 60 }).withMessage('Duration must be 1-60 months').toInt(),
    body('price')
      .if((v) => required || (v !== undefined && v !== ''))
      .isFloat({ min: 0 }).withMessage('Price must be 0 or more').toFloat(),
    body('discount')
      .if((v) => v !== undefined && v !== '')
      .isFloat({ min: 0, max: 100 }).withMessage('Discount must be 0-100').toFloat(),
    opt(body('maxMembers')).isInt({ min: 1 }).withMessage('Max members must be 1 or more').toInt(),
    opt(body('membershipType')).isIn(['basic', 'standard', 'premium', 'vip']).withMessage('Invalid membership type'),
    opt(body('features')).isArray().withMessage('Features must be a list'),
    opt(body('benefits')).isArray().withMessage('Benefits must be a list'),
    opt(body('restrictions')).isArray().withMessage('Restrictions must be a list'),
    opt(body('classesIncluded')).isArray().withMessage('classesIncluded must be a list'),
    body('classesIncluded.*').optional().isMongoId().withMessage('classesIncluded must contain valid ids')
  ];
};
const createPlan = rules(...planFields(true));
const updatePlan = rules(
  id(),
  ...planFields(false),
  opt(body('status')).isIn(['active', 'inactive']).withMessage('Status must be active or inactive')
);
const planAddClass = rules(id(), bodyId('classId', 'classId'));
const planRemoveClass = rules(id(), id('classId'));

/* ---------- attendance ---------- */
const attendanceFields = (required) => {
  const wrap = (chain) => (required ? chain : chain.optional({ values: 'falsy' }));
  return [
    wrap(body('checkInTime')).matches(TIME).withMessage('Check-in time must be HH:MM (24h)'),
    opt(body('checkOutTime')).matches(TIME).withMessage('Check-out time must be HH:MM (24h)'),
    opt(body('status')).isIn(['present', 'absent', 'late']).withMessage('Status must be present, absent or late'),
    opt(body('class')).isMongoId().withMessage('class must be a valid id'),
    opt(body('notes')).trim().isLength({ max: 500 }).withMessage('Notes are too long')
  ];
};
const createAttendance = rules(
  bodyId('user', 'user'),
  body('userType').isIn(['member', 'trainer']).withMessage('userType must be member or trainer'),
  opt(body('date')).isISO8601().withMessage('Date must be a valid date (YYYY-MM-DD)'),
  ...attendanceFields(true)
);
const updateAttendance = rules(id(), ...attendanceFields(false));
const listAttendance = rules(
  ...listQuery,
  opt(query('date')).isISO8601().withMessage('date must be YYYY-MM-DD'),
  opt(query('userType')).isIn(['member', 'trainer']).withMessage('userType must be member or trainer'),
  opt(query('userId')).isMongoId().withMessage('userId must be a valid id')
);
const userAttendance = rules(
  id('userId'),
  opt(query('startDate')).isISO8601().withMessage('startDate must be YYYY-MM-DD'),
  opt(query('endDate')).isISO8601().withMessage('endDate must be YYYY-MM-DD')
);
const attendanceReport = rules(
  query('startDate').isISO8601().withMessage('Please provide startDate (YYYY-MM-DD)'),
  query('endDate').isISO8601().withMessage('Please provide endDate (YYYY-MM-DD)'),
  opt(query('userType')).isIn(['member', 'trainer']).withMessage('userType must be member or trainer')
);

/* ---------- contact form ---------- */
const createContact = rules(
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }).withMessage('Name is too long'),
  body('email').trim().isEmail().withMessage('Please provide a valid email').toLowerCase(),
  opt(body('phone')).trim().matches(PHONE).withMessage('Please provide a valid phone number'),
  body('subject').trim().isLength({ min: 3, max: 120 }).withMessage('Subject must be 3-120 characters'),
  body('message').trim().isLength({ min: 10, max: 2000 }).withMessage('Message must be 10-2000 characters')
);
const listMessages = rules(
  ...listQuery,
  opt(query('status')).isIn(['unread', 'read']).withMessage('status must be unread or read')
);

/* ---------- member self-service ---------- */
const purchasePlan = rules(bodyId('planId', 'planId'));
const purchaseClass = rules(bodyId('classId', 'classId'));
const cancelClass = rules(id('classId'));

module.exports = {
  rules,
  idParam: rules(id()),
  register, login, updateProfile, changePassword,
  createMember, updateMember, listMembers, assignPlan, assignClass, assignTrainer, memberClassParams,
  createTrainer, updateTrainer, listTrainers, trainerAssignMember, trainerRemoveMember, trainerAssignClass,
  createClass, updateClass, listClasses, classEnroll, classUnenroll,
  createPlan, updatePlan, planAddClass, planRemoveClass,
  createAttendance, updateAttendance, listAttendance, userAttendance, attendanceReport,
  purchasePlan, purchaseClass, cancelClass,
  createContact, listMessages
};
