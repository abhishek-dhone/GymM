// Background job: every hour, mark finished plans as expired and free their slots.
// (The same logic also runs lazily when a member opens their dashboard, so the
// data is correct even if the server was asleep, e.g. on a free hosting tier.)
const cron = require('node-cron');
const env = require('../config/env');
const { expireAllMemberships } = require('../services/membershipService');

const run = async () => {
  try {
    const count = await expireAllMemberships();
    if (count) console.log(`⏰ Expired memberships for ${count} member(s)`);
  } catch (error) {
    console.error('Membership expiry job failed:', error.message);
  }
};

const startJobs = () => {
  run(); // catch up straight away after a restart
  cron.schedule('5 * * * *', run, { timezone: env.timezone }); // minute 5 of every hour
};

module.exports = { startJobs, run };
