# 💪 GymFit: Gym Management System

A full-stack **MERN** application for running a gym: members buy plans and book classes, admins manage
members, trainers, classes, plans, attendance and incoming messages.

**🔗 Live demo:** `https://YOUR-APP.onrender.com`  *(free hosting: the first load after idle can take ~1 minute)*
**Demo logins:** `member@gym.com` / `Member@123`   |   admin account on request

<!-- Add 2-3 screenshots here: ![Admin dashboard](docs/admin-dashboard.png) -->

## Features
**Members:** register and log in, browse plans and classes, buy a plan, enrol in or cancel classes, see days left on their membership.
**Admins:** dashboard with statistics and revenue, CRUD for members, trainers, classes and plans, assign plans/classes/trainers, mark attendance, read messages from the contact form.
**System:** automatic membership expiry, one-seat-one-person guarantees, search and pagination.

## Tech stack
| Layer | Tools |
|---|---|
| Frontend | React 18, React Router 6, Axios, react-hot-toast |
| Backend | Node.js, Express 4, Mongoose 7 |
| Database | MongoDB Atlas |
| Auth | JWT access token (15 min, in memory) + rotating refresh token (7 days, httpOnly cookie, stored hashed) |
| Security | bcrypt, helmet (CSP), CORS allow-list, rate limiting, input validation, NoSQL-injection sanitising |
| Quality | 134-check API smoke test, 97-request Postman suite, 30 frontend unit tests |
| Hosting | Render (one service serves the API and the React build), MongoDB Atlas free cluster |

## Architecture
```
Browser ── HTTPS ──► Render web service (Express)
                       ├─ /api/v1/*   REST API ──► MongoDB Atlas
                       └─ everything else: the built React app (single-page app)
```
Because the website and the API share one origin there is no cross-site cookie or CORS problem.

## Interesting engineering decisions
- **Refresh-token rotation with reuse detection:** a replayed refresh token logs the user out everywhere.
- **No overselling:** plan slots and class seats are reserved with a single atomic MongoDB update, verified by concurrent-request tests.
- **Two-sided relationships kept in sync** (member/trainer/class/plan) in one service layer.
- **Layered backend:** routes → validators → controllers → services → models, with one central error handler.
- **Membership expiry** runs hourly (cron) *and* lazily on access, so it stays correct even when a free host sleeps.

## Run locally
Requirements: Node 20+, a MongoDB connection string (Atlas free tier works).
```bash
# 1. API
cd server
cp .env.example .env          # fill MONGO_URI and JWT_SECRET
npm install
npm run seed:demo             # creates the admin + sample data
npm run dev                   # http://localhost:5000

# 2. Website (second terminal)
cd client
cp .env.example .env
npm install
npm start                     # http://localhost:3000
```
Tests: `cd server && npm run smoke` (API running) · `cd client && npm test`.
Postman collection: `postman/GymM.postman_collection.json`.

## Deploy (Render + Atlas, both free)
See `DEPLOY.md` for the step-by-step guide. In short: build command `npm run build`, start command `npm start`,
environment variables `NODE_ENV=production`, `SERVE_CLIENT=true`, `MONGO_URI`, `JWT_SECRET`.

## Environment variables (server)
| Name | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string (required) |
| `JWT_SECRET` | Long random string, 32+ characters in production (required) |
| `NODE_ENV` | `production` on the host |
| `SERVE_CLIENT` | `true` to serve the React build from this server |
| `CLIENT_URL` | Only if the website is hosted on a different origin |
| `APP_TIMEZONE` | Defaults to `Asia/Kolkata` (used for "today" in attendance and for the expiry job) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Used by `npm run seed` to create the admin |

## Roadmap
Online payments (Razorpay), membership renewal reminders, community chat (Socket.IO), CI pipeline.
