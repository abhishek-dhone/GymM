const env = require('../config/env');

// Copy only the allowed keys. Keys that are undefined or '' are skipped.
// This is our protection against "mass assignment" (a user sending
// { role: 'admin' } or { currentMembers: 0 } in the body).
const pick = (source, keys) => {
  const result = {};
  keys.forEach((key) => {
    if (source[key] !== undefined && source[key] !== '') {
      result[key] = source[key];
    }
  });
  return result;
};

// Make user text safe to use inside a RegExp (prevents regex injection / ReDoS).
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 'YYYY-MM-DD' string?
const isDateKey = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

// Convert a Date to 'YYYY-MM-DD' in the gym's timezone (not the server's).
// Render/Railway servers run in UTC, so a 2 AM IST check-in would otherwise
// land on the previous day.
const toDateKey = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: env.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(date));

const addMonths = (date, months) => {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
};

module.exports = { pick, escapeRegex, isDateKey, toDateKey, addMonths };
