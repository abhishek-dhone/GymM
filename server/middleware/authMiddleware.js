const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const getBearerToken = (req) => {
  const header = req.headers.authorization;
  return header && header.startsWith('Bearer ') ? header.split(' ')[1] : null;
};

// protect: user MUST be logged in. Reads the access token, loads the user into req.user.
const protect = asyncHandler(async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) throw new AppError('Not authorized, no token', 401, 'NO_TOKEN');

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    // the frontend looks at `code` to decide whether to try the refresh token
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Access token expired', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Not authorized, invalid token', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.id);
  if (!user) throw new AppError('The user for this token no longer exists', 401, 'USER_NOT_FOUND');

  req.user = user;
  next();
});

// optionalAuth: never fails. If a valid token is present req.user is set,
// otherwise the request continues as a guest. Used on public endpoints that
// show more detail to admins (e.g. GET /classes).
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.id);
    if (user) req.user = user;
  } catch (error) {
    // invalid/expired token on a public route: treat as guest
  }
  next();
});

// authorize('admin') -> middleware that allows only these roles
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(`Access denied. ${roles.join('/')} only.`, 403, 'FORBIDDEN'));
  }
  next();
};

module.exports = {
  protect,
  optionalAuth,
  authorize,
  admin: authorize('admin'),
  member: authorize('member') // strict: admins no longer slip through member routes
};
