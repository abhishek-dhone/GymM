// Loads .env ONCE and exports validated, typed settings.
// Every other file imports from here instead of touching process.env directly.
require('dotenv').config();

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`❌ Missing required environment variables: ${missing.join(', ')}`);
  console.error('   Copy .env.example to .env and fill the values.');
  process.exit(1);
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

if (isProd && process.env.JWT_SECRET.length < 32) {
  console.error('❌ JWT_SECRET must be at least 32 characters in production.');
  process.exit(1);
}

// 'lax' is right when the site and the API share one origin (our single-service deploy).
// Only use COOKIE_SAMESITE=none if the frontend is hosted on a DIFFERENT site than the API.
const cookieSameSite = (process.env.COOKIE_SAMESITE || 'lax').toLowerCase();

module.exports = {
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  accessTokenExpires: process.env.ACCESS_TOKEN_EXPIRES || '15m',
  refreshTokenDays: parseInt(process.env.REFRESH_TOKEN_DAYS, 10) || 7,
  // Serve the built React app from this server (single-service deployment, e.g. one Render service)
  serveClient: process.env.SERVE_CLIENT === 'true',
  // Extra frontend origins allowed by CORS. Not needed when the API serves the frontend itself:
  // requests from the same origin are always allowed (see app.js).
  clientUrls: (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000')
    .split(',')
    .map((url) => url.trim().replace(/\/$/, ''))
    .filter(Boolean),
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  cookieSameSite,
  rateLimitDisabled: process.env.DISABLE_RATE_LIMIT === 'true',
  dnsServers: process.env.DNS_SERVERS
    ? process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean)
    : null
};
