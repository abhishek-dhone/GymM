const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick } = require('../utils/helpers');
const tokens = require('../services/tokenService');
const { expireUserPlans } = require('../services/membershipService');

// Compared against when the email doesn't exist, so "unknown email" takes as
// long as "wrong password" and attackers can't tell the two apart by timing.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const userPayload = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  membershipStatus: user.membershipStatus
});

// Creates a session: refresh token in an httpOnly cookie + access token in the body.
const startSession = async (req, res, user, status = 200) => {
  const refreshToken = await tokens.issueRefreshToken(user._id, req);
  tokens.setRefreshCookie(res, refreshToken);
  res.status(status).json({ ...userPayload(user), token: tokens.signAccessToken(user._id) });
};

// POST /auth/register
exports.register = asyncHandler(async (req, res) => {
  const data = pick(req.body, ['name', 'email', 'password', 'phone', 'address', 'dateOfBirth', 'gender']);

  if (await User.exists({ email: data.email })) {
    throw new AppError('User already exists with this email', 409);
  }

  // role is forced to 'member': nobody can register themselves as admin
  const user = await User.create({ ...data, role: 'member' });
  await startSession(req, res, user, 201);
});

// POST /auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;

  const user = await User.findOne({ email }).select('+password');
  const passwordOk = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH).then(() => false);

  // same message for "no such email" and "wrong password"
  if (!user || !passwordOk) throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');

  // role is checked only AFTER the password is correct (no account enumeration)
  if (role && user.role !== role) {
    throw new AppError(`Access denied. This is a ${user.role} account, not ${role}`, 403);
  }

  await startSession(req, res, user);
});

// POST /auth/refresh   (uses the httpOnly cookie, no body)
exports.refresh = asyncHandler(async (req, res) => {
  const raw = req.cookies && req.cookies[tokens.COOKIE_NAME];
  if (!raw) throw new AppError('No refresh token. Please log in.', 401, 'NO_REFRESH');

  let result;
  try {
    result = await tokens.rotateRefreshToken(raw, req);
  } catch (error) {
    tokens.clearRefreshCookie(res); // stop the browser re-sending a dead token
    throw error;
  }

  const user = await User.findById(result.userId);
  if (!user) {
    tokens.clearRefreshCookie(res);
    throw new AppError('User no longer exists', 401, 'USER_NOT_FOUND');
  }

  tokens.setRefreshCookie(res, result.refreshToken);
  res.json({ ...userPayload(user), token: tokens.signAccessToken(user._id) });
});

// POST /auth/logout   (works even if the access token already expired)
exports.logout = asyncHandler(async (req, res) => {
  const raw = req.cookies && req.cookies[tokens.COOKIE_NAME];
  if (raw) await tokens.revokeRefreshToken(raw);
  tokens.clearRefreshCookie(res);
  res.json({ message: 'Logged out successfully' });
});

// POST /auth/logout-all   (logs out every device)
exports.logoutAll = asyncHandler(async (req, res) => {
  await tokens.revokeAllForUser(req.user._id);
  tokens.clearRefreshCookie(res);
  res.json({ message: 'Logged out from all devices' });
});

// GET /auth/me
exports.me = asyncHandler(async (req, res) => {
  res.json(userPayload(req.user));
});

// GET /auth/profile
exports.getProfile = asyncHandler(async (req, res) => {
  await expireUserPlans(req.user);

  const user = await User.findById(req.user._id)
    .populate('assignedPlan')
    .populate('assignedClasses')
    .populate('assignedTrainer')
    .populate('purchasedPlans.plan')
    .populate('purchasedClasses.class');

  res.json(user);
});

// PUT /auth/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const data = pick(req.body, ['name', 'phone', 'address', 'dateOfBirth', 'gender']);
  const user = req.user;

  Object.assign(user, data);
  await user.save();

  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender
  });
});

// PUT /auth/change-password
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    // 400 (not 401) on purpose: the user IS logged in, they just typed the wrong value
    throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD');
  }

  user.password = newPassword; // hashed by the pre-save hook
  await user.save();

  // log out every other device, then start a fresh session for this one
  await tokens.revokeAllForUser(user._id);
  await startSession(req, res, user);
});
