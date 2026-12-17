// npm run seed          -> creates the ADMIN account (from ADMIN_* in .env)
// npm run seed:demo     -> admin + sample trainers, classes, plans and a demo member
// Safe to run many times: it never creates duplicates.
const env = require('../config/env');
if (env.dnsServers) require('dns').setServers(env.dnsServers);

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Trainer = require('../models/Trainer');
const Class = require('../models/Class');
const Plan = require('../models/Plan');
const { syncClassTrainer } = require('../services/assignmentService');

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || 'admin@gym.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Gym Admin';

  if (!password || password.length < 8) {
    throw new Error('Set ADMIN_PASSWORD (min 8 characters) in your .env first');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`ℹ️  Admin already exists: ${email}`);
    return;
  }

  // User.create runs the pre-save hook, so the password is hashed properly
  await User.create({ name, email, password, role: 'admin' });
  console.log(`✅ Admin created: ${email}`);
};

const seedDemo = async () => {
  const trainerData = [
    { name: 'Rahul Sharma', email: 'rahul.trainer@gym.com', phone: '9876500001', specialization: 'Yoga & Pilates', experience: 6, certifications: ['RYT-200'], bio: 'Certified yoga instructor.', salary: 30000 },
    { name: 'Priya Singh', email: 'priya.trainer@gym.com', phone: '9876500002', specialization: 'HIIT & Boxing', experience: 4, certifications: ['ACE-CPT'], bio: 'High-energy conditioning coach.', salary: 28000 }
  ];
  const trainers = [];
  for (const data of trainerData) {
    trainers.push((await Trainer.findOne({ email: data.email })) || (await Trainer.create(data)));
  }

  const classData = [
    { name: 'Morning Yoga', description: 'Gentle flow to start your day.', trainer: trainers[0]._id, schedule: { day: 'Monday', startTime: '06:00', endTime: '07:00' }, capacity: 20, duration: 60, price: 200, category: 'yoga', difficulty: 'beginner' },
    { name: 'HIIT Blast', description: '45 minutes of high-intensity intervals.', trainer: trainers[1]._id, schedule: { day: 'Wednesday', startTime: '18:00', endTime: '19:00' }, capacity: 15, duration: 60, price: 300, category: 'cardio', difficulty: 'intermediate' },
    { name: 'Boxing Basics', description: 'Learn stance, jab, cross and footwork.', trainer: trainers[1]._id, schedule: { day: 'Friday', startTime: '19:00', endTime: '20:00' }, capacity: 12, duration: 60, price: 350, category: 'boxing', difficulty: 'beginner' }
  ];
  for (const data of classData) {
    if (!(await Class.findOne({ name: data.name }))) {
      const gymClass = await Class.create(data);
      await syncClassTrainer(gymClass._id, null, gymClass.trainer);
    }
  }

  const planData = [
    { name: 'Basic', description: 'Gym floor access.', duration: 1, price: 999, membershipType: 'basic', features: ['Gym floor access', 'Locker'], benefits: ['Free fitness assessment'], maxMembers: 200 },
    { name: 'Standard', description: 'Gym plus group classes.', duration: 3, price: 2499, discount: 10, membershipType: 'standard', features: ['Gym floor access', 'Group classes'], benefits: ['1 trainer session'], maxMembers: 150 },
    { name: 'Premium', description: 'Everything, for a full year.', duration: 12, price: 8999, discount: 15, membershipType: 'premium', features: ['Gym floor access', 'All classes', 'Personal trainer'], benefits: ['Diet consultation'], maxMembers: 50 }
  ];
  for (const data of planData) {
    if (!(await Plan.findOne({ name: data.name }))) await Plan.create(data);
  }

  if (!(await User.findOne({ email: 'member@gym.com' }))) {
    await User.create({ name: 'Demo Member', email: 'member@gym.com', password: 'Member@123', role: 'member', phone: '9876500099' });
  }

  console.log('✅ Demo data ready (2 trainers, 3 classes, 3 plans)');
  console.log('   Demo member login:  member@gym.com / Member@123');
};

(async () => {
  try {
    await connectDB();
    await seedAdmin();
    if (process.argv.includes('--demo')) await seedDemo();
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
