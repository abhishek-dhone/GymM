// const express = require('express');
// const dotenv = require('dotenv');
// const cors = require('cors');
// const connectDB = require('./config/db');

// // Load environment variables
// dotenv.config();

// // Connect to MongoDB
// connectDB();

// const app = express();

// // Middleware
// app.use(cors());
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // Import routes
// const authRoutes = require('./routes/authRoutes');
// const userRoutes = require('./routes/userRoutes');
// const trainerRoutes = require('./routes/trainerRoutes');
// const classRoutes = require('./routes/classRoutes');
// const planRoutes = require('./routes/planRoutes');
// const attendanceRoutes = require('./routes/attendanceRoutes');
// const memberRoutes = require('./routes/userRoutes');

// // Mount routes
// app.use('/api/auth', authRoutes);
// app.use('/api/users', userRoutes);
// app.use('/api/trainers', trainerRoutes);
// app.use('/api/classes', classRoutes);
// app.use('/api/plans', planRoutes);
// app.use('/api/attendance', attendanceRoutes);
// app.use('/api/member', memberRoutes);

// // Basic route
// app.get('/', (req, res) => {
//   res.json({ message: 'Gym Management System API is running...' });
// });

// // Error handling middleware
// app.use((err, req, res, next) => {
//   console.error(err.stack);
//   res.status(500).json({ 
//     message: 'Something went wrong!', 
//     error: process.env.NODE_ENV === 'development' ? err.message : {} 
//   });
// });

// const PORT = process.env.PORT || 5000;

// app.listen(PORT, () => {
//   console.log(`Server is running on port ${PORT}`);
//   console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
// });

const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const trainerRoutes = require('./routes/trainerRoutes');
const classRoutes = require('./routes/classRoutes');
const planRoutes = require('./routes/planRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const memberRoutes = require('./routes/memberRoutes'); // ✅ FIXED: Import correct file

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/trainers', trainerRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/member', memberRoutes); // ✅ Now using correct memberRoutes

// Basic route
app.get('/', (req, res) => {
  res.json({ message: 'Gym Management System API is running...' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    message: 'Something went wrong!', 
    error: process.env.NODE_ENV === 'development' ? err.message : {} 
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`✅ Server is running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`\n📋 Available Routes:`);
  console.log(`   - POST   /api/auth/register`);
  console.log(`   - POST   /api/auth/login`);
  console.log(`   - GET    /api/member/dashboard`);
  console.log(`   - GET    /api/users (Admin)`);
  console.log(`   - GET    /api/trainers`);
  console.log(`   - GET    /api/classes`);
  console.log(`   - GET    /api/plans`);
  console.log(`   - POST   /api/member/purchase-plan`);
  console.log(`   - POST   /api/member/purchase-class\n`);
});