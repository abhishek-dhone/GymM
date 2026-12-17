// Entry point: connect to the database, then start listening.
const env = require('./config/env'); // loads .env first

// Some networks block the DNS SRV lookup that "mongodb+srv://" needs
// ("querySrv ECONNREFUSED"). Setting DNS_SERVERS=8.8.8.8,1.1.1.1 in .env fixes it.
if (env.dnsServers) require('dns').setServers(env.dnsServers);

const mongoose = require('mongoose');
const connectDB = require('./config/db');
const app = require('./app');
const { startJobs } = require('./jobs/expireMemberships');

const start = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`🚀 Server running on port ${env.port} (${env.nodeEnv})`);
    console.log(`📍 API base: /api/v1   |   Health: /health`);
    console.log(`🌐 Allowed frontend origin(s): ${env.clientUrls.join(', ')}`);
  });

  startJobs();

  // Graceful shutdown: finish in-flight requests, close the DB, then exit
  const shutdown = (signal) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref(); // force-exit if something hangs
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

process.on('unhandledRejection', (reason) => {
  console.error('💥 Unhandled promise rejection:', reason);
  process.exit(1);
});

start();
