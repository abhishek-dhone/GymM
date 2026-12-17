# Gym Management System: Backend (API v1)

Node.js, Express, MongoDB (Mongoose). JWT access tokens + rotating refresh tokens in httpOnly cookies.

## Quick start
```bash
npm install
cp .env.example .env        # then fill MONGO_URI and JWT_SECRET
npm run seed:demo           # creates the admin + sample trainers/classes/plans/member
npm run dev                 # http://localhost:5000
npm run smoke               # (2nd terminal) ~125 automated end-to-end checks
```

| Script | What it does |
|---|---|
| `npm run dev` | Start with auto-restart (nodemon) |
| `npm start` | Start for production |
| `npm run seed` | Create the admin from `ADMIN_*` in `.env` |
| `npm run seed:demo` | Admin + sample data (safe to re-run) |
| `npm run smoke` | End-to-end test against a running dev server |

## Environment variables
See `.env.example`. Required: `MONGO_URI`, `JWT_SECRET`. In production the secret must be 32+ chars and
`CLIENT_URL` must be your deployed frontend URL.

## Folder structure
```
server.js          boots: DB connect -> listen -> background job
app.js             Express app: security middleware, routes, error handler
config/            env validation, DB connection
models/            Mongoose schemas (User, Trainer, Plan, Class, Attendance, RefreshToken)
routes/            URL -> controller mapping (+ validators + auth middleware)
controllers/       request/response handling
services/          business rules (membership, assignments, tokens)
middleware/        auth, validation, errors, rate limits
validators/        express-validator rules
jobs/              hourly membership-expiry job
scripts/           seed + smoke test
```

## Endpoints (all under `/api/v1`)
**Auth**: `POST /auth/register` `POST /auth/login` `POST /auth/refresh` `POST /auth/logout` `POST /auth/logout-all`
`GET /auth/me` `GET|PUT /auth/profile` `PUT /auth/change-password`

**Public**: `GET /plans` `GET /plans/:id` `GET /classes` `GET /classes/:id` `POST /contact`

**Member** (role member): `GET /member/dashboard|plans|classes|trainer`, `POST /member/purchase-plan|purchase-class`,
`DELETE /member/classes/:classId`

**Admin**: `/users` (members: CRUD, `assign-plan`, `cancel-plan`, `assign-class`, `assign-trainer`),
`/trainers` (CRUD, assign member/class), `/classes` (CRUD, enroll/unenroll, `/:id/members`),
`/plans` (CRUD, `admin/all`, add/remove class), `/attendance` (CRUD, history, stats, date-range report),
`/contact` (list/mark read/delete messages),
and `stats/overview` on users, trainers, classes, plans, attendance, contact.

List endpoints accept `?page=&limit=` (totals come back in `X-Total-Count` / `X-Total-Pages` headers)
and filters such as `?search=`, `?status=`.

Health check: `GET /health` (outside `/api`).
