const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const base = {
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest || env.rateLimitDisabled
};

// Whole API: 300 requests / 15 min / IP
const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: { success: false, message: 'Too many requests, please try again later', code: 'RATE_LIMITED' }
});

// Login: 10 FAILED attempts / 15 min / IP (successful logins don't count).
// Slows down password guessing.
const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many failed login attempts. Try again in 15 minutes.',
    code: 'RATE_LIMITED'
  }
});

// Registration: 20 / hour / IP (stops bulk fake-account creation)
const registerLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: { success: false, message: 'Too many accounts created. Try again later.', code: 'RATE_LIMITED' }
});

// Contact form: 5 messages / hour / IP (stops spam)
const contactLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: { success: false, message: 'Too many messages sent. Please try again later.', code: 'RATE_LIMITED' }
});

module.exports = { apiLimiter, loginLimiter, registerLimiter, contactLimiter };
