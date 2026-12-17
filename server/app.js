// Builds the Express app (no listening here, so tests can import it).
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');
const mongoose = require('mongoose');

const env = require('./config/env');
const AppError = require('./utils/AppError');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// Behind Render/Railway/Nginx the real client IP is in X-Forwarded-For.
// Needed so rate limiting counts per user, not per proxy.
if (env.isProd) app.set('trust proxy', 1);

// ---- security & parsing middleware (order matters: top runs first) ----
// Safe HTTP headers. We keep helmet's defaults (including a strict Content-Security-Policy:
// only our own scripts may run) and add the ONE external host the pages use for images.
// If you later add Razorpay or Socket.IO, their hosts must be added here too.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', 'https://images.unsplash.com'],
        // "upgrade-insecure-requests" would break the app when tested over plain http://localhost
        'upgrade-insecure-requests': env.isProd ? [] : null
      }
    }
  })
);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const ownOrigin = `${req.protocol}://${req.get('host')}`; // where THIS server lives

    // Allowed: no Origin header (Postman, curl, same-origin GET), our own origin
    // (the React app served by this server), or an origin listed in CLIENT_URL.
    const allowed = !origin || origin === ownOrigin || env.clientUrls.includes(origin);

    callback(allowed ? null : new AppError(`Origin ${origin} is not allowed by CORS`, 403, 'CORS_BLOCKED'), {
      origin: allowed,
      credentials: true, // lets the browser send/receive the refresh-token cookie
      exposedHeaders: ['X-Total-Count', 'X-Total-Pages', 'X-Page', 'X-Limit']
    });
  })
);

app.use(express.json({ limit: '10kb' })); // parse JSON bodies (and refuse huge ones)
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser()); // fills req.cookies (the refresh token)
app.use(mongoSanitize()); // strips $ and . keys, blocks NoSQL injection like {"$gt": ""}

if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev')); // request logging

// ---- basic routes ----
// (When we also serve the React app, "/" must show the website, not this JSON.)
if (!env.serveClient) {
  app.get('/', (req, res) => res.json({ message: 'Gym Management System API is running', version: 'v1' }));
}

// Health check for the hosting platform and uptime monitors
app.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'ok' : 'degraded',
    database: dbConnected ? 'connected' : 'disconnected',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// ---- API ----
app.use('/api', apiLimiter);
app.use('/api/v1', routes);

// ---- the React app (production, single-service deployment) ----
if (env.serveClient) {
  const clientBuild = path.join(__dirname, '..', 'client', 'build');

  if (!fs.existsSync(path.join(clientBuild, 'index.html'))) {
    console.warn(`⚠️  SERVE_CLIENT=true but ${clientBuild} has no build. Run "npm run build" first.`);
  } else {
    // hashed files in /static never change, so browsers may cache them for a year
    app.use('/static', express.static(path.join(clientBuild, 'static'), { maxAge: '1y', immutable: true }));
    app.use(express.static(clientBuild, { index: false, maxAge: '1h' }));

    // React Router handles URLs like /admin/members in the browser. If someone refreshes the page
    // or opens such a link, the server must answer with index.html, not a 404.
    // (/api/* and /health are excluded so unknown API paths still return JSON 404.)
    app.get(/^\/(?!api(\/|$)|health$).*/, (req, res) => {
      res.sendFile(path.join(clientBuild, 'index.html'));
    });
  }
}

// ---- errors (must be LAST) ----
app.use(notFound);
app.use(errorHandler);

module.exports = app;
