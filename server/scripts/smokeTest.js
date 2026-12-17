// End-to-end smoke test. Run it while the server is running:
//
//   terminal 1:  npm run dev
//   terminal 2:  npm run smoke
//
// It creates temporary data (names start with "Smoke"), checks the API rules, and
// deletes everything it created. Use a DEV database only (never production).
// Tip: set DISABLE_RATE_LIMIT=true in .env if you run it many times in a row.
const env = require('../config/env');
if (env.dnsServers) require('dns').setServers(env.dnsServers);

if (env.isProd) {
  console.error('Refusing to run the smoke test with NODE_ENV=production');
  process.exit(1);
}

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { toDateKey } = require('../utils/helpers');
const { expireAllMemberships } = require('../services/membershipService');

const BASE = process.env.BASE_URL || `http://localhost:${env.port}`;
const API = `${BASE}/api/v1`;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@gym.com').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

/* ---------------- tiny test framework ---------------- */
let passed = 0;
let failed = 0;
const failures = [];

const section = (title) => console.log(`\n▶ ${title}`);
const check = (name, condition, details) => {
  if (condition) {
    passed += 1;
    console.log(`  ✅ ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  ❌ ${name}${details !== undefined ? `\n       got: ${JSON.stringify(details).slice(0, 300)}` : ''}`);
  }
};

/* ---------------- tiny HTTP client = one "browser/device" ---------------- */
const makeClient = () => {
  let refreshCookie = '';

  const call = async (method, path, { body, token, rawBody, headers = {} } = {}) => {
    const url = path.startsWith('http') ? path : API + path;
    const h = { ...headers };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (token) h.Authorization = `Bearer ${token}`;
    // the real cookie is only sent to /auth/* (cookie Path), so we do the same
    if (refreshCookie && path.startsWith('/auth')) h.Cookie = `refreshToken=${refreshCookie}`;

    const res = await fetch(url, {
      method,
      headers: h,
      body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined
    });

    res.headers.getSetCookie().forEach((cookie) => {
      const match = cookie.match(/^refreshToken=([^;]*)/);
      if (match) refreshCookie = match[1];
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      data = text;
    }
    return { status: res.status, data, headers: res.headers };
  };

  call.cookie = () => refreshCookie;
  call.setCookie = (value) => {
    refreshCookie = value;
  };
  return call;
};

const PASSWORD = 'Passw0rd!';
const stamp = Date.now();
const today = toDateKey();

const run = async () => {
  await mongoose.connect(env.mongoUri);
  const created = { members: [], plans: [], classes: [], trainers: [] };

  const admin = makeClient();
  let adminToken;

  try {
    /* ============================================================ */
    section('1. Health, 404, public data');
    let r = await admin('GET', `${BASE}/health`);
    check('GET /health is 200 and ok', r.status === 200 && r.data.status === 'ok', r.data);

    r = await admin('GET', '/does-not-exist');
    check('Unknown route gives JSON 404', r.status === 404 && r.data.success === false, r.data);

    r = await admin('GET', '/plans');
    check('Public GET /plans works without a token', r.status === 200 && Array.isArray(r.data), r.status);

    /* ============================================================ */
    section('2. Authentication basics');
    r = await admin('POST', '/auth/login', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    check('Admin can log in', r.status === 200 && r.data.role === 'admin' && r.data.token, r.data);
    adminToken = r.data && r.data.token;
    const adminId = r.data && r.data._id;
    check('Login sets the refresh cookie', admin.cookie().length > 20);
    check('Login response has no password', r.data && r.data.password === undefined);

    r = await admin('POST', '/auth/login', { body: { email: ADMIN_EMAIL, password: 'WrongPass1!' } });
    check('Wrong password -> 401', r.status === 401, r.data);
    const wrongPasswordMessage = r.data && r.data.message;

    r = await admin('POST', '/auth/login', { body: { email: 'nobody@nowhere.com', password: 'WrongPass1!' } });
    check('Unknown email -> same 401 + same message (no account enumeration)',
      r.status === 401 && r.data.message === wrongPasswordMessage, r.data);

    r = await admin('POST', '/auth/login', { body: { email: { $gt: '' }, password: 'x' } });
    check('NoSQL injection in login -> 400', r.status === 400, r.data);

    r = await admin('POST', '/auth/login', { rawBody: '{bad json', headers: { 'Content-Type': 'application/json' } });
    check('Malformed JSON -> 400 (not a crash)', r.status === 400, r.data);

    r = await admin('GET', '/users');
    check('Protected route without token -> 401 NO_TOKEN', r.status === 401 && r.data.code === 'NO_TOKEN', r.data);

    const expired = jwt.sign({ id: '000000000000000000000000' }, env.jwtSecret, { expiresIn: -10 });
    r = await admin('GET', '/auth/me', { token: expired });
    check('Expired access token -> 401 TOKEN_EXPIRED', r.status === 401 && r.data.code === 'TOKEN_EXPIRED', r.data);

    r = await admin('GET', '/auth/me', { token: 'garbage.token.value' });
    check('Garbage token -> 401 INVALID_TOKEN', r.status === 401 && r.data.code === 'INVALID_TOKEN', r.data);

    /* ============================================================ */
    section('3. Registration, validation, mass-assignment');
    const m1 = makeClient();
    const m1Email = `smoke.m1.${stamp}@test.com`;
    r = await m1('POST', '/auth/register', {
      body: { name: 'Smoke One', email: m1Email, password: PASSWORD, role: 'admin', membershipStatus: 'active' }
    });
    check('Register -> 201', r.status === 201, r.data);
    check('Registering with role:"admin" still creates a MEMBER', r.data && r.data.role === 'member', r.data);
    check('Client cannot set membershipStatus on register', r.data && r.data.membershipStatus === 'inactive', r.data);
    check('Register response has no password', r.data && r.data.password === undefined);
    const m1Id = r.data && r.data._id;
    created.members.push(m1Id);
    let m1Token = r.data && r.data.token;

    r = await makeClient()('POST', '/auth/register', { body: { name: 'Dup', email: m1Email, password: PASSWORD } });
    check('Duplicate email -> 409', r.status === 409, r.data);

    r = await makeClient()('POST', '/auth/register', { body: { name: 'X', email: 'not-an-email', password: '123' } });
    check('Invalid email + short password -> 400 with readable message',
      r.status === 400 && /email/i.test(r.data.message) && /password/i.test(r.data.message), r.data);

    r = await m1('GET', '/users', { token: m1Token });
    check('Member calling an admin route -> 403', r.status === 403, r.data);

    r = await m1('GET', '/auth/me', { token: m1Token });
    check('GET /auth/me returns the right user', r.status === 200 && r.data.email === m1Email, r.data);

    r = await m1('POST', '/auth/login', { body: { email: m1Email, password: PASSWORD, role: 'admin' } });
    check('Login with the wrong role (correct password) -> 403', r.status === 403, r.data);

    r = await m1('POST', '/auth/login', { body: { email: m1Email, password: 'Wrong1234!', role: 'admin' } });
    check('Wrong password + wrong role -> 401 (role not revealed)', r.status === 401, r.data);

    /* ============================================================ */
    section('4. Refresh tokens: rotation, reuse detection, logout');
    r = await m1('POST', '/auth/login', { body: { email: m1Email, password: PASSWORD } });
    check('Member login', r.status === 200, r.data);
    m1Token = r.data.token;
    const cookie1 = m1.cookie();

    r = await m1('POST', '/auth/refresh');
    check('Refresh with cookie -> 200 + new access token', r.status === 200 && r.data.token, r.data);
    const cookie2 = m1.cookie();
    check('Refresh ROTATES the cookie (new value)', cookie2 && cookie2 !== cookie1);

    m1.setCookie(cookie1); // attacker replays the OLD token
    r = await m1('POST', '/auth/refresh');
    check('Re-using an old refresh token -> 401 REFRESH_REUSED', r.status === 401 && r.data.code === 'REFRESH_REUSED', r.data);

    m1.setCookie(cookie2); // even the legit newest token is now dead (all sessions revoked)
    r = await m1('POST', '/auth/refresh');
    check('...and ALL sessions of that user are revoked', r.status === 401, r.data);

    r = await m1('POST', '/auth/refresh');
    check('Refresh after cookie was cleared -> 401 NO_REFRESH', r.status === 401 && r.data.code === 'NO_REFRESH', r.data);

    r = await m1('POST', '/auth/login', { body: { email: m1Email, password: PASSWORD } });
    m1Token = r.data.token;
    r = await m1('POST', '/auth/logout');
    check('Logout -> 200 and cookie cleared', r.status === 200 && m1.cookie() === '', r.data);

    r = await m1('POST', '/auth/login', { body: { email: m1Email, password: PASSWORD } });
    m1Token = r.data.token;
    const otherDevice = makeClient();
    r = await otherDevice('POST', '/auth/login', { body: { email: m1Email, password: PASSWORD } });
    const otherDeviceCookie = otherDevice.cookie();
    r = await m1('POST', '/auth/logout-all', { token: m1Token });
    check('logout-all -> 200', r.status === 200, r.data);
    otherDevice.setCookie(otherDeviceCookie);
    r = await otherDevice('POST', '/auth/refresh');
    check('logout-all also kills the OTHER device', r.status === 401, r.data);

    r = await m1('POST', '/auth/login', { body: { email: m1Email, password: PASSWORD } });
    m1Token = r.data.token;

    /* ============================================================ */
    section('5. Admin creates trainer, plans, class (validation + mass assignment)');
    r = await admin('POST', '/trainers', {
      token: adminToken,
      body: { name: 'Smoke Trainer', email: `smoke.t1.${stamp}@test.com`, phone: '9876543210', specialization: 'Strength', experience: 3, salary: 25000, certifications: ['CPT'] }
    });
    check('Create trainer -> 201', r.status === 201, r.data);
    const t1 = r.data && r.data._id;
    created.trainers.push(t1);
    const t1Email = r.data && r.data.email;

    r = await admin('POST', '/trainers', {
      token: adminToken,
      body: { name: 'Dup', email: t1Email, phone: '9876543210', specialization: 'x', experience: 1 }
    });
    check('Duplicate trainer email -> 409', r.status === 409, r.data);

    r = await admin('POST', '/trainers', { token: adminToken, body: { name: 'No email' } });
    check('Trainer with missing fields -> 400', r.status === 400, r.data);

    r = await admin('POST', '/plans', {
      token: adminToken,
      body: { name: `Smoke Plan A ${stamp}`, description: 'Limited plan', duration: 1, price: 1000, discount: 10, maxMembers: 1, currentMembers: 99 }
    });
    check('Create plan -> 201', r.status === 201, r.data);
    check('Client cannot set currentMembers (mass assignment blocked)', r.data && r.data.currentMembers === 0, r.data);
    check('discountedPrice virtual is included in JSON', r.data && r.data.discountedPrice === 900, r.data);
    const planA = r.data && r.data._id;
    created.plans.push(planA);

    r = await admin('POST', '/plans', {
      token: adminToken,
      body: { name: `Smoke Plan B ${stamp}`, description: 'Roomy plan', duration: 1, price: 500, maxMembers: 50 }
    });
    const planB = r.data && r.data._id;
    created.plans.push(planB);

    r = await admin('POST', '/plans', { token: adminToken, body: { name: 'Bad', description: 'x', duration: 0, price: -5 } });
    check('Plan with duration 0 and negative price -> 400', r.status === 400, r.data);

    r = await admin('POST', '/classes', {
      token: adminToken,
      body: { name: `Smoke Class ${stamp}`, description: 'One seat only', trainer: t1, schedule: { day: 'Monday', startTime: '10:00', endTime: '11:00' }, capacity: 1, duration: 60, price: 250, category: 'yoga' }
    });
    check('Create class -> 201', r.status === 201, r.data);
    const classId = r.data && r.data._id;
    created.classes.push(classId);

    r = await admin('POST', '/classes', {
      token: adminToken,
      body: { name: 'Bad times', description: 'x', trainer: t1, schedule: { day: 'Monday', startTime: '11:00', endTime: '10:00' }, capacity: 5, duration: 60, price: 1 }
    });
    check('Class ending before it starts -> 400', r.status === 400, r.data);

    r = await admin('POST', '/classes', {
      token: adminToken,
      body: { name: 'Bad trainer', description: 'x', trainer: 'not-an-id', schedule: { day: 'Monday', startTime: '10:00', endTime: '11:00' }, capacity: 5, duration: 60, price: 1 }
    });
    check('Class with invalid trainer id -> 400', r.status === 400, r.data);

    r = await admin('GET', `/trainers/${t1}`, { token: adminToken });
    check('Creating a class also updates trainer.assignedClasses (two-sided)',
      r.data && r.data.assignedClasses.some((c) => c._id === classId), r.data);

    r = await admin('GET', '/trainers/not-an-id', { token: adminToken });
    check('Invalid id in URL -> 400 (not 500)', r.status === 400, r.data);

    /* ============================================================ */
    section('6. Privacy: what the PUBLIC can and cannot see');
    r = await makeClient()('GET', '/classes');
    const publicClass = Array.isArray(r.data) && r.data.find((c) => c._id === classId);
    check('Public GET /classes lists the class', Boolean(publicClass), r.status);
    check('Public view shows trainer name', publicClass && publicClass.trainer && publicClass.trainer.name === 'Smoke Trainer');
    check('Public view HIDES trainer salary', publicClass && publicClass.trainer.salary === undefined, publicClass && publicClass.trainer);
    check('Public view HIDES trainer email/phone', publicClass && publicClass.trainer.email === undefined && publicClass.trainer.phone === undefined);
    check('availableSlots virtual is included', publicClass && publicClass.availableSlots === 1, publicClass);

    r = await admin('GET', '/classes', { token: adminToken });
    const adminClass = Array.isArray(r.data) && r.data.find((c) => c._id === classId);
    check('Admin view shows the full trainer (salary)', adminClass && adminClass.trainer.salary === 25000, adminClass && adminClass.trainer);

    r = await admin('GET', '/users', { token: adminToken });
    check('GET /users never contains password hashes', Array.isArray(r.data) && r.data.every((u) => u.password === undefined));

    /* ============================================================ */
    section('7. Admin creates a member (response must not leak the hash)');
    r = await admin('POST', '/users', {
      token: adminToken,
      body: { name: 'Smoke Two', email: `smoke.m2.${stamp}@test.com`, password: PASSWORD, phone: '9876501234', gender: '', dateOfBirth: '' }
    });
    check('Admin create member -> 201 (blank gender/date from a form are OK)', r.status === 201, r.data);
    check('Create-member response has NO password hash', r.data && r.data.password === undefined, r.data);
    const m2Id = r.data && r.data._id;
    const m2Email = r.data && r.data.email;
    created.members.push(m2Id);

    r = await admin('PUT', `/users/${m2Id}`, { token: adminToken, body: { name: 'Smoke Two Renamed' } });
    check('Update member -> 200, name changed, NO password hash',
      r.status === 200 && r.data.name === 'Smoke Two Renamed' && r.data.password === undefined, r.data);

    r = await admin('GET', `/users/${adminId}`, { token: adminToken });
    check('Admin accounts are NOT reachable through /users/:id (404)', r.status === 404, r.status);
    r = await admin('DELETE', `/users/${adminId}`, { token: adminToken });
    check('An admin cannot delete an admin account via /users/:id (404)', r.status === 404, r.status);

    /* ============================================================ */
    section('8. Buying a plan: rules, capacity, concurrency');
    r = await m1('POST', '/member/purchase-plan', { token: m1Token, body: { planId: planA } });
    check('Member buys plan A -> 201', r.status === 201, r.data);
    check('Membership becomes active', r.data && r.data.user && r.data.user.membershipStatus === 'active', r.data && r.data.user);

    r = await m1('POST', '/member/purchase-plan', { token: m1Token, body: { planId: planA } });
    check('Buying a second plan while one is active -> 409', r.status === 409, r.data);

    r = await admin('GET', '/plans/admin/all', { token: adminToken });
    let planAdoc = r.data.find((p) => p._id === planA);
    check('Plan A currentMembers === 1', planAdoc && planAdoc.currentMembers === 1, planAdoc && planAdoc.currentMembers);

    const m2 = makeClient();
    r = await m2('POST', '/auth/login', { body: { email: m2Email, password: PASSWORD } });
    let m2Token = r.data.token;
    r = await m2('POST', '/member/purchase-plan', { token: m2Token, body: { planId: planA } });
    check('Plan at max capacity -> 409', r.status === 409 && /capacity/i.test(r.data.message), r.data);

    r = await m1('GET', '/member/dashboard', { token: m1Token });
    check('Dashboard: 1 active plan, daysRemaining > 25',
      r.status === 200 && r.data.stats.activePlans === 1 && r.data.stats.daysRemaining > 25, r.data.stats);

    r = await admin('GET', '/member/dashboard', { token: adminToken });
    check('Admin is NOT allowed on member routes (strict) -> 403', r.status === 403, r.data);

    r = await admin('POST', `/users/${m1Id}/assign-plan`, { token: adminToken, body: { planId: planB } });
    check('Admin assigning a 2nd plan while one is active -> 409', r.status === 409, r.data);

    r = await admin('POST', `/users/${m1Id}/cancel-plan`, { token: adminToken });
    check('Admin cancels the plan -> 200, status inactive', r.status === 200 && r.data.membershipStatus === 'inactive', r.data);

    r = await admin('GET', '/plans/admin/all', { token: adminToken });
    planAdoc = r.data.find((p) => p._id === planA);
    check('Cancelling releases the slot (currentMembers back to 0)', planAdoc.currentMembers === 0, planAdoc.currentMembers);

    // ---- race: two people buy the LAST slot at the same instant ----
    const m3 = makeClient();
    const m4 = makeClient();
    let r3 = await m3('POST', '/auth/register', { body: { name: 'Smoke Three', email: `smoke.m3.${stamp}@test.com`, password: PASSWORD } });
    let r4 = await m4('POST', '/auth/register', { body: { name: 'Smoke Four', email: `smoke.m4.${stamp}@test.com`, password: PASSWORD } });
    const m3Id = r3.data._id;
    const m4Id = r4.data._id;
    const m3Token = r3.data.token;
    const m4Token = r4.data.token;
    created.members.push(m3Id, m4Id);

    const race = await Promise.all([
      m3('POST', '/member/purchase-plan', { token: m3Token, body: { planId: planA } }),
      m4('POST', '/member/purchase-plan', { token: m4Token, body: { planId: planA } })
    ]);
    const raceStatuses = race.map((x) => x.status).sort();
    check('RACE: two buyers, one slot -> exactly one 201 and one 409', raceStatuses[0] === 201 && raceStatuses[1] === 409, raceStatuses);

    r = await admin('GET', '/plans/admin/all', { token: adminToken });
    planAdoc = r.data.find((p) => p._id === planA);
    check('RACE: currentMembers is exactly 1 (never over-sold)', planAdoc.currentMembers === 1, planAdoc.currentMembers);

    /* ============================================================ */
    section('9. Plan expiry (the old "can never buy again" bug)');
    r = await m1('POST', '/member/purchase-plan', { token: m1Token, body: { planId: planB } });
    check('Member buys plan B -> 201', r.status === 201, r.data);

    await User.updateOne(
      { _id: m1Id, 'purchasedPlans.status': 'active' },
      { $set: { 'purchasedPlans.$.expiryDate': new Date(Date.now() - 1000) } }
    );

    r = await m1('GET', '/member/dashboard', { token: m1Token });
    check('Expired plan is detected on dashboard (0 active, status expired)',
      r.status === 200 && r.data.stats.activePlans === 0 && r.data.stats.membershipStatus === 'expired', r.data.stats);

    r = await admin('GET', '/plans/admin/all', { token: adminToken });
    check('Expiry released the slot (plan B currentMembers 0)', r.data.find((p) => p._id === planB).currentMembers === 0);

    r = await m1('POST', '/member/purchase-plan', { token: m1Token, body: { planId: planB } });
    check('Member can buy AGAIN after expiry -> 201', r.status === 201, r.data);

    await User.updateOne(
      { _id: m1Id, 'purchasedPlans.status': 'active' },
      { $set: { 'purchasedPlans.$.expiryDate': new Date(Date.now() - 1000) } }
    );
    const expiredCount = await expireAllMemberships();
    check('Hourly job function (expireAllMemberships) expires it', expiredCount >= 1, expiredCount);
    r = await admin('GET', `/users/${m1Id}`, { token: adminToken });
    check('...membershipStatus is now "expired"', r.data.membershipStatus === 'expired', r.data.membershipStatus);

    /* ============================================================ */
    section('10. Class enrolment: capacity, concurrency, two-sided sync');
    const raceClass = await Promise.all([
      m3('POST', '/member/purchase-class', { token: m3Token, body: { classId } }),
      m4('POST', '/member/purchase-class', { token: m4Token, body: { classId } })
    ]);
    const classStatuses = raceClass.map((x) => x.status).sort();
    check('RACE: two people, one class seat -> one 201, one 409', classStatuses[0] === 201 && classStatuses[1] === 409, classStatuses);

    const m3Won = raceClass[0].status === 201;
    const winner = { client: m3Won ? m3 : m4, token: m3Won ? m3Token : m4Token, id: m3Won ? m3Id : m4Id };
    const loser = { client: m3Won ? m4 : m3, token: m3Won ? m4Token : m3Token, id: m3Won ? m4Id : m3Id };

    r = await makeClient()('GET', `/classes/${classId}`);
    check('Public class: 1 enrolled, 0 slots left', r.data.enrolledMembers.length === 1 && r.data.availableSlots === 0, r.data);

    r = await admin('GET', `/classes/${classId}/members`, { token: adminToken });
    check('Admin can see WHO is enrolled (name + email)', r.status === 200 && r.data.length === 1 && r.data[0].email, r.data);

    r = await winner.client('GET', `/classes/${classId}/members`, { token: winner.token });
    check('Members cannot list class members -> 403', r.status === 403, r.data);

    r = await winner.client('POST', '/member/purchase-class', { token: winner.token, body: { classId } });
    check('Enrolling twice in the same class -> 409', r.status === 409, r.data);

    r = await admin('POST', `/classes/${classId}/enroll`, { token: adminToken, body: { memberId: loser.id } });
    check('Admin enrolling into a FULL class -> 409', r.status === 409, r.data);

    r = await winner.client('DELETE', `/member/classes/${classId}`, { token: winner.token });
    check('Member cancels enrolment -> 200', r.status === 200, r.data);

    r = await admin('POST', `/users/${loser.id}/assign-class`, { token: adminToken, body: { classId } });
    check('Admin assigns the freed seat via /users/:id/assign-class -> 200', r.status === 200, r.data);

    r = await admin('GET', `/classes/${classId}/members`, { token: adminToken });
    check('Admin assign updates the CLASS side too (old bug: it did not)', r.data.length === 1 && r.data[0]._id === loser.id, r.data);

    r = await admin('POST', `/users/${loser.id}/assign-class`, { token: adminToken, body: { classId } });
    check('Assigning the same class again -> 409', r.status === 409, r.data);

    /* ============================================================ */
    section('11. Trainer <-> member assignment stays in sync');
    r = await admin('POST', '/trainers', {
      token: adminToken,
      body: { name: 'Smoke Trainer 2', email: `smoke.t2.${stamp}@test.com`, phone: '9876543211', specialization: 'Cardio', experience: 2 }
    });
    const t2 = r.data._id;
    created.trainers.push(t2);

    r = await admin('POST', `/users/${m1Id}/assign-trainer`, { token: adminToken, body: { trainerId: t1 } });
    check('Admin assigns trainer 1 to member -> 200', r.status === 200, r.data);
    r = await admin('GET', `/trainers/${t1}`, { token: adminToken });
    check('Trainer 1 lists the member (two-sided)', r.data.assignedMembers.some((m) => m._id === m1Id), r.data.assignedMembers);

    r = await admin('POST', `/users/${m1Id}/assign-trainer`, { token: adminToken, body: { trainerId: t2 } });
    r = await admin('GET', `/trainers/${t1}`, { token: adminToken });
    const stillOnT1 = r.data.assignedMembers.some((m) => m._id === m1Id);
    r = await admin('GET', `/trainers/${t2}`, { token: adminToken });
    check('Re-assigning MOVES the member (removed from T1, added to T2)',
      !stillOnT1 && r.data.assignedMembers.some((m) => m._id === m1Id));

    r = await admin('DELETE', `/trainers/${t2}/remove-member/${m1Id}`, { token: adminToken });
    check('Remove member from trainer -> 200', r.status === 200, r.data);
    r = await admin('GET', `/users/${m1Id}`, { token: adminToken });
    check('...and the member no longer has a trainer', !r.data.assignedTrainer, r.data.assignedTrainer);

    /* ============================================================ */
    section('12. Attendance: per-day uniqueness, trainer attendance, filters');
    r = await admin('POST', '/attendance', {
      token: adminToken,
      body: { user: m1Id, userType: 'member', date: today, checkInTime: '09:30' }
    });
    check('Mark member attendance -> 201 with member name populated', r.status === 201 && r.data.user && r.data.user.name, r.data);
    const attendanceId = r.data && r.data._id;

    r = await admin('POST', '/attendance', {
      token: adminToken,
      body: { user: m1Id, userType: 'member', date: today, checkInTime: '18:45' }
    });
    check('Same person, same day, different time -> 409 (old index missed this)', r.status === 409, r.data);

    r = await admin('POST', '/attendance', {
      token: adminToken,
      body: { user: t1, userType: 'trainer', date: today, checkInTime: '08:00' }
    });
    check('Trainer attendance -> 201 and trainer NAME is populated (old bug)',
      r.status === 201 && r.data.user && r.data.user.name === 'Smoke Trainer', r.data);

    r = await admin('POST', '/attendance', { token: adminToken, body: { user: m1Id, userType: 'alien', checkInTime: '09:00' } });
    check('Invalid userType -> 400', r.status === 400, r.data);

    r = await admin('POST', '/attendance', { token: adminToken, body: { user: '64b0f0f0f0f0f0f0f0f0f0f0', userType: 'member', checkInTime: '09:00' } });
    check('Unknown member id -> 404', r.status === 404, r.data);

    r = await admin('POST', '/attendance', { token: adminToken, body: { user: m2Id, userType: 'member', checkInTime: '25:99' } });
    check('Invalid time 25:99 -> 400', r.status === 400, r.data);

    r = await admin('GET', `/attendance?date=${today}`, { token: adminToken });
    check('Filter by date returns today\'s records', r.status === 200 && r.data.length >= 2, r.data.length);

    r = await admin('GET', `/attendance?date=${today}&page=1&limit=1`, { token: adminToken });
    check('Pagination: 1 item + X-Total-Count header >= 2',
      r.data.length === 1 && Number(r.headers.get('x-total-count')) >= 2, r.headers.get('x-total-count'));

    r = await admin('PUT', `/attendance/${attendanceId}`, { token: adminToken, body: { status: 'late' } });
    check('Update attendance -> 200', r.status === 200 && r.data.status === 'late', r.data);

    r = await admin('GET', '/attendance/stats/overview', { token: adminToken });
    check('Attendance stats: todayTotal >= 1 (late is not "present")', r.status === 200 && r.data.todayTotal >= 1, r.data);

    r = await admin('GET', `/attendance/report/date-range?startDate=${today}&endDate=${today}`, { token: adminToken });
    check('Date-range report -> 200 with statistics', r.status === 200 && r.data.statistics.total >= 2, r.data.statistics);

    r = await admin('GET', '/attendance/report/date-range', { token: adminToken });
    check('Report without dates -> 400', r.status === 400, r.data);

    /* ============================================================ */
    section('13. Search, pagination, stats');
    r = await admin('GET', '/users?search=smoke&page=1&limit=2', { token: adminToken });
    check('Member search + pagination', r.status === 200 && r.data.length <= 2 && Number(r.headers.get('x-total-count')) >= 4, r.headers.get('x-total-count'));

    r = await admin('GET', '/users?search=.*', { token: adminToken });
    check('Regex characters in search are escaped (no regex injection)', r.status === 200 && r.data.length === 0, r.data.length);

    r = await admin('GET', '/users/stats/overview', { token: adminToken });
    check('Member stats include expiredMembers', r.status === 200 && typeof r.data.expiredMembers === 'number', r.data);

    r = await admin('GET', '/plans/stats/overview', { token: adminToken });
    check('Plan stats: revenue is built from price PAID at purchase time',
      r.status === 200 && Number(r.data.totalRevenue) >= 900, r.data);

    r = await admin('GET', '/classes/stats/overview', { token: adminToken });
    check('Class stats -> 200', r.status === 200 && typeof r.data.totalEnrolled === 'number', r.data);

    /* ============================================================ */
    section('14. Profile + password change');
    r = await m2('PUT', '/auth/profile', { token: m2Token, body: { name: 'Smoke Two Final', role: 'admin', membershipStatus: 'active', phone: '9999999999' } });
    check('Update own profile -> 200', r.status === 200 && r.data.name === 'Smoke Two Final', r.data);
    r = await m2('GET', '/auth/me', { token: m2Token });
    check('Profile update CANNOT change role', r.data.role === 'member' && r.data.membershipStatus !== 'active', r.data);

    r = await m2('PUT', '/auth/change-password', { token: m2Token, body: { currentPassword: 'WrongOld1!', newPassword: 'NewPassw0rd!' } });
    check('Change password with wrong current password -> 400', r.status === 400, r.data);

    r = await m2('PUT', '/auth/change-password', { token: m2Token, body: { currentPassword: PASSWORD, newPassword: PASSWORD } });
    check('New password same as old -> 400', r.status === 400, r.data);

    r = await m2('POST', '/auth/login', { body: { email: m2Email, password: PASSWORD } });
    const m2OldCookie = m2.cookie();
    m2Token = r.data.token;
    r = await m2('PUT', '/auth/change-password', { token: m2Token, body: { currentPassword: PASSWORD, newPassword: 'NewPassw0rd!' } });
    check('Change password -> 200 and a fresh session is issued', r.status === 200 && r.data.token, r.data);
    m2Token = r.data && r.data.token;

    const stale = makeClient();
    stale.setCookie(m2OldCookie);
    r = await stale('POST', '/auth/refresh');
    check('Sessions from before the password change are revoked', r.status === 401, r.data);

    r = await makeClient()('POST', '/auth/login', { body: { email: m2Email, password: PASSWORD } });
    check('Old password no longer works', r.status === 401, r.data);
    r = await makeClient()('POST', '/auth/login', { body: { email: m2Email, password: 'NewPassw0rd!' } });
    check('New password works', r.status === 200, r.data);

    /* ============================================================ */
    section('14b. Contact form + admin inbox');
    r = await makeClient()('POST', '/contact', { body: { name: 'Smoke Visitor', email: `smoke.contact.${stamp}@test.com`, phone: '', subject: 'Hello', message: 'I would like to know your timings.' } });
    check('Public contact form -> 201 (blank phone is fine)', r.status === 201, r.data);

    r = await makeClient()('POST', '/contact', { body: { name: 'X', email: 'bad', subject: 'x', message: 'short' } });
    check('Invalid contact form -> 400', r.status === 400, r.data);

    r = await makeClient()('GET', '/contact');
    check('Guests cannot read messages -> 401', r.status === 401, r.status);

    r = await m2('GET', '/contact', { token: m2Token });
    check('Members cannot read messages -> 403', r.status === 403, r.status);

    r = await admin('GET', '/contact?status=unread', { token: adminToken });
    const inboxMsg = Array.isArray(r.data) && r.data.find((m) => m.email === `smoke.contact.${stamp}@test.com`);
    check('Admin sees the unread message', Boolean(inboxMsg) && inboxMsg.isRead === false, r.data);

    r = await admin('PUT', `/contact/${inboxMsg && inboxMsg._id}/read`, { token: adminToken, body: {} });
    check('Admin marks it read', r.status === 200 && r.data.isRead === true, r.data);

    r = await admin('GET', '/contact/stats/overview', { token: adminToken });
    check('Contact stats -> total/unread numbers', r.status === 200 && typeof r.data.unread === 'number', r.data);

    r = await admin('DELETE', `/contact/${inboxMsg && inboxMsg._id}`, { token: adminToken });
    check('Admin deletes the message', r.status === 200, r.data);

    /* ============================================================ */
    section('15. CORS');
    r = await admin('GET', `${BASE}/health`, { headers: { Origin: 'http://evil.example.com' } });
    check('Unknown browser origin is blocked -> 403', r.status === 403, r.data);
    r = await admin('GET', `${BASE}/health`, { headers: { Origin: BASE } });
    check('Same-origin requests are always allowed (React app served by this server)', r.status === 200, r.status);
    r = await admin('GET', `${BASE}/health`, { headers: { Origin: env.clientUrls[0] } });
    check('Your frontend origin is allowed, with credentials',
      r.status === 200 && r.headers.get('access-control-allow-origin') === env.clientUrls[0] &&
      r.headers.get('access-control-allow-credentials') === 'true');

    /* ============================================================ */
    section('16. Delete guards and cascading cleanup');
    r = await admin('DELETE', `/classes/${classId}`, { token: adminToken });
    check('Cannot delete a class that has enrolled members -> 409', r.status === 409, r.data);

    r = await admin('DELETE', `/plans/${planA}`, { token: adminToken });
    check('Cannot delete a plan that has purchase history -> 409', r.status === 409, r.data);

    r = await admin('DELETE', `/trainers/${t1}`, { token: adminToken });
    check('Cannot delete a trainer who still teaches a class -> 409', r.status === 409, r.data);

    // m1 holds an expired plan B purchase and has attendance: delete must clean up
    r = await admin('DELETE', `/users/${m1Id}`, { token: adminToken });
    check('Delete member -> 200', r.status === 200, r.data);
    r = await admin('GET', `/attendance?userId=${m1Id}`, { token: adminToken });
    check("Member's attendance was deleted too", r.status === 200 && r.data.length === 0, r.data);
  } catch (error) {
    failed += 1;
    failures.push(`Test crashed: ${error.message}`);
    console.log(`\n  💥 Test script crashed: ${error.stack}`);
  } finally {
    /* ============================================================ */
    section('17. Cleanup (this also exercises the delete cascades)');
    if (adminToken) {
      for (const id of created.members) await admin('DELETE', `/users/${id}`, { token: adminToken });
      for (const id of created.classes) {
        const res = await admin('DELETE', `/classes/${id}`, { token: adminToken });
        check(`Class delete after members are gone -> 200`, res.status === 200, res.data);
      }
      for (const id of created.plans) {
        const res = await admin('DELETE', `/plans/${id}`, { token: adminToken });
        check(`Plan delete after members are gone -> 200`, res.status === 200, res.data);
      }
      for (const id of created.trainers) {
        const res = await admin('DELETE', `/trainers/${id}`, { token: adminToken });
        check(`Trainer delete after classes are gone -> 200`, res.status === 200, res.data);
      }
    }
    await mongoose.disconnect();
  }

  console.log('\n──────────────────────────────────────────');
  console.log(`  Passed: ${passed}   Failed: ${failed}`);
  if (failed) {
    console.log('\n  Failed checks:');
    failures.forEach((f) => console.log(`   - ${f}`));
  } else {
    console.log('  🎉 Everything works.');
  }
  process.exit(failed ? 1 : 0);
};

run();
