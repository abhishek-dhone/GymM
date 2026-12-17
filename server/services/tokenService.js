const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');
const RefreshToken = require('../models/RefreshToken');
const AppError = require('../utils/AppError');

const COOKIE_NAME = 'refreshToken';

const hashToken = (raw) => crypto.createHash('sha256').update(raw).digest('hex');

// ACCESS token: short-lived JWT (15 min). Sent in the Authorization header.
const signAccessToken = (userId) =>
  jwt.sign({ id: userId }, env.jwtSecret, { expiresIn: env.accessTokenExpires });

// REFRESH token: long random string (not a JWT). Lives in an httpOnly cookie,
// so JavaScript (and therefore XSS) can't read it. Only its hash is stored in the DB.
const issueRefreshToken = async (userId, req) => {
  const raw = crypto.randomBytes(48).toString('hex');
  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 24 * 60 * 60 * 1000),
    userAgent: (req.get('user-agent') || '').slice(0, 200),
    ip: req.ip
  });
  return raw;
};

const revokeAllForUser = (userId) =>
  RefreshToken.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() });

const revokeRefreshToken = (raw) =>
  RefreshToken.updateOne({ tokenHash: hashToken(raw), revokedAt: null }, { revokedAt: new Date() });

// ROTATION: every refresh call burns the old token and issues a new one.
// REUSE DETECTION: if an already-used token shows up again, someone probably
// stole it, so we revoke every session of that user.
const rotateRefreshToken = async (raw, req) => {
  const tokenHash = hashToken(raw);

  // atomic "claim": only one concurrent request can win
  const record = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date() }
  );

  if (!record) {
    const existing = await RefreshToken.findOne({ tokenHash });
    if (existing && existing.revokedAt) {
      await revokeAllForUser(existing.user);
      throw new AppError('Session is no longer valid. Please log in again.', 401, 'REFRESH_REUSED');
    }
    throw new AppError('Invalid or expired session. Please log in again.', 401, 'INVALID_REFRESH');
  }

  const newRaw = await issueRefreshToken(record.user, req);
  return { userId: record.user, refreshToken: newRaw };
};

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProd || env.cookieSameSite === 'none', // browsers require Secure with SameSite=None
  sameSite: env.cookieSameSite,
  path: '/api/v1/auth', // cookie is only sent to the auth endpoints
  maxAge: env.refreshTokenDays * 24 * 60 * 60 * 1000
});

const setRefreshCookie = (res, raw) => res.cookie(COOKIE_NAME, raw, cookieOptions());

const clearRefreshCookie = (res) => {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie(COOKIE_NAME, options);
};

module.exports = {
  COOKIE_NAME,
  signAccessToken,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllForUser,
  setRefreshCookie,
  clearRefreshCookie
};
