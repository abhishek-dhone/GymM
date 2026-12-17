const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

// Throws on failure. server.js decides what to do (log + exit),
// which also makes this function easy to reuse in scripts and tests.
const connectDB = async () => {
  const conn = await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000
  });
  console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;
