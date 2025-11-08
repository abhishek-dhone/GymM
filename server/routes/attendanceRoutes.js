const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const { protect, admin } = require('../middleware/authMiddleware');

// All routes are protected and admin only
router.use(protect, admin);

// @desc    Get all attendance records
// @route   GET /api/attendance
// @access  Private/Admin
router.get('/', async (req, res) => {
  try {
    const { date, userType, userId } = req.query;
    
    let filter = {};
    
    if (date) {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      filter.date = { $gte: startDate, $lte: endDate };
    }
    
    if (userType) {
      filter.userType = userType;
    }
    
    if (userId) {
      filter.user = userId;
    }

    const attendance = await Attendance.find(filter)
      .populate('user')
      .populate('class')
      .sort({ date: -1, checkInTime: -1 });
    
    res.json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get attendance by ID
// @route   GET /api/attendance/:id
// @access  Private/Admin
router.get('/:id', async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id)
      .populate('user')
      .populate('class');
    
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    res.json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Mark attendance
// @route   POST /api/attendance
// @access  Private/Admin
router.post('/', async (req, res) => {
  try {
    const { user, userType, date, checkInTime, checkOutTime, status, class: classId, notes } = req.body;

    // Check if attendance already exists for this user on this date
    const startDate = new Date(date);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(date);
    endDate.setHours(23, 59, 59, 999);

    const existingAttendance = await Attendance.findOne({
      user,
      userType,
      date: { $gte: startDate, $lte: endDate }
    });

    if (existingAttendance) {
      return res.status(400).json({ 
        message: 'Attendance already marked for this user on this date' 
      });
    }

    const attendance = await Attendance.create({
      user,
      userType,
      date,
      checkInTime,
      checkOutTime,
      status: status || 'present',
      class: classId,
      notes
    });

    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('user')
      .populate('class');

    res.status(201).json(populatedAttendance);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Update attendance
// @route   PUT /api/attendance/:id
// @access  Private/Admin
router.put('/:id', async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id);
    
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    // Update fields
    attendance.checkInTime = req.body.checkInTime || attendance.checkInTime;
    attendance.checkOutTime = req.body.checkOutTime || attendance.checkOutTime;
    attendance.status = req.body.status || attendance.status;
    attendance.class = req.body.class || attendance.class;
    attendance.notes = req.body.notes !== undefined ? req.body.notes : attendance.notes;

    const updatedAttendance = await attendance.save();
    
    const populatedAttendance = await Attendance.findById(updatedAttendance._id)
      .populate('user')
      .populate('class');
    
    res.json(populatedAttendance);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Delete attendance
// @route   DELETE /api/attendance/:id
// @access  Private/Admin
router.delete('/:id', async (req, res) => {
  try {
    const attendance = await Attendance.findById(req.params.id);
    
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    await attendance.deleteOne();
    res.json({ message: 'Attendance record removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get attendance by user
// @route   GET /api/attendance/user/:userId
// @access  Private/Admin
router.get('/user/:userId', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let filter = { user: req.params.userId };
    
    if (startDate && endDate) {
      filter.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const attendance = await Attendance.find(filter)
      .populate('class')
      .sort({ date: -1 });
    
    res.json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get attendance statistics
// @route   GET /api/attendance/stats/overview
// @access  Private/Admin
router.get('/stats/overview', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const todayAttendance = await Attendance.countDocuments({
      date: { $gte: today, $lte: endOfDay },
      status: 'present'
    });

    const todayMembers = await Attendance.countDocuments({
      date: { $gte: today, $lte: endOfDay },
      userType: 'member',
      status: 'present'
    });

    const todayTrainers = await Attendance.countDocuments({
      date: { $gte: today, $lte: endOfDay },
      userType: 'trainer',
      status: 'present'
    });

    // Get this month's attendance
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthlyAttendance = await Attendance.countDocuments({
      date: { $gte: startOfMonth },
      status: 'present'
    });

    res.json({
      todayTotal: todayAttendance,
      todayMembers,
      todayTrainers,
      monthlyTotal: monthlyAttendance
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get attendance report by date range
// @route   GET /api/attendance/report/date-range
// @access  Private/Admin
router.get('/report/date-range', async (req, res) => {
  try {
    const { startDate, endDate, userType } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Please provide startDate and endDate' });
    }

    let filter = {
      date: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    };

    if (userType) {
      filter.userType = userType;
    }

    const attendance = await Attendance.find(filter)
      .populate('user')
      .populate('class')
      .sort({ date: -1 });

    // Calculate statistics
    const totalPresent = attendance.filter(a => a.status === 'present').length;
    const totalAbsent = attendance.filter(a => a.status === 'absent').length;
    const totalLate = attendance.filter(a => a.status === 'late').length;

    res.json({
      attendance,
      statistics: {
        total: attendance.length,
        present: totalPresent,
        absent: totalAbsent,
        late: totalLate,
        presentPercentage: attendance.length > 0 
          ? ((totalPresent / attendance.length) * 100).toFixed(2) 
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;