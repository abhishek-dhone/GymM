const express = require('express');
const router = express.Router();
const Class = require('../models/Class');
const { protect, admin } = require('../middleware/authMiddleware');

// @desc    Get all classes (Public for member view)
// @route   GET /api/classes
// @access  Public
router.get('/', async (req, res) => {
  try {
    const classes = await Class.find()
      .populate('trainer')
      .populate('enrolledMembers')
      .sort({ 'schedule.day': 1, 'schedule.startTime': 1 });
    
    res.json(classes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get single class by ID
// @route   GET /api/classes/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const gymClass = await Class.findById(req.params.id)
      .populate('trainer')
      .populate('enrolledMembers');
    
    if (!gymClass) {
      return res.status(404).json({ message: 'Class not found' });
    }

    res.json(gymClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Protected routes (Admin only)
router.use(protect, admin);

// @desc    Create new class
// @route   POST /api/classes
// @access  Private/Admin
router.post('/', async (req, res) => {
  try {
    const { 
      name, 
      description, 
      trainer, 
      schedule, 
      capacity, 
      duration, 
      difficulty, 
      price,
      category 
    } = req.body;

    const gymClass = await Class.create({
      name,
      description,
      trainer,
      schedule,
      capacity,
      duration,
      difficulty,
      price,
      category
    });

    const populatedClass = await Class.findById(gymClass._id)
      .populate('trainer');

    res.status(201).json(populatedClass);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Update class
// @route   PUT /api/classes/:id
// @access  Private/Admin
router.put('/:id', async (req, res) => {
  try {
    const gymClass = await Class.findById(req.params.id);
    
    if (!gymClass) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Update fields
    gymClass.name = req.body.name || gymClass.name;
    gymClass.description = req.body.description || gymClass.description;
    gymClass.trainer = req.body.trainer || gymClass.trainer;
    gymClass.schedule = req.body.schedule || gymClass.schedule;
    gymClass.capacity = req.body.capacity !== undefined ? req.body.capacity : gymClass.capacity;
    gymClass.duration = req.body.duration !== undefined ? req.body.duration : gymClass.duration;
    gymClass.difficulty = req.body.difficulty || gymClass.difficulty;
    gymClass.price = req.body.price !== undefined ? req.body.price : gymClass.price;
    gymClass.status = req.body.status || gymClass.status;
    gymClass.category = req.body.category || gymClass.category;

    const updatedClass = await gymClass.save();
    
    const populatedClass = await Class.findById(updatedClass._id)
      .populate('trainer');
    
    res.json(populatedClass);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Delete class
// @route   DELETE /api/classes/:id
// @access  Private/Admin
router.delete('/:id', async (req, res) => {
  try {
    const gymClass = await Class.findById(req.params.id);
    
    if (!gymClass) {
      return res.status(404).json({ message: 'Class not found' });
    }

    await gymClass.deleteOne();
    res.json({ message: 'Class removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Enroll member in class
// @route   POST /api/classes/:id/enroll
// @access  Private/Admin
router.post('/:id/enroll', async (req, res) => {
  try {
    const { memberId } = req.body;
    const gymClass = await Class.findById(req.params.id);
    
    if (!gymClass) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check if class is full
    if (gymClass.enrolledMembers.length >= gymClass.capacity) {
      return res.status(400).json({ message: 'Class is full' });
    }

    // Check if member is already enrolled
    if (gymClass.enrolledMembers.includes(memberId)) {
      return res.status(400).json({ message: 'Member already enrolled in this class' });
    }

    gymClass.enrolledMembers.push(memberId);
    await gymClass.save();
    
    const updatedClass = await Class.findById(gymClass._id)
      .populate('enrolledMembers');
    
    res.json(updatedClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Remove member from class
// @route   DELETE /api/classes/:id/unenroll/:memberId
// @access  Private/Admin
router.delete('/:id/unenroll/:memberId', async (req, res) => {
  try {
    const gymClass = await Class.findById(req.params.id);
    
    if (!gymClass) {
      return res.status(404).json({ message: 'Class not found' });
    }

    gymClass.enrolledMembers = gymClass.enrolledMembers.filter(
      member => member.toString() !== req.params.memberId
    );
    
    await gymClass.save();
    
    const updatedClass = await Class.findById(gymClass._id)
      .populate('enrolledMembers');
    
    res.json(updatedClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get class statistics
// @route   GET /api/classes/stats/overview
// @access  Private/Admin
router.get('/stats/overview', async (req, res) => {
  try {
    const totalClasses = await Class.countDocuments();
    const activeClasses = await Class.countDocuments({ status: 'active' });
    
    // Calculate total enrolled members across all classes
    const classes = await Class.find();
    const totalEnrolled = classes.reduce((sum, cls) => sum + cls.enrolledMembers.length, 0);
    
    res.json({
      totalClasses,
      activeClasses,
      totalEnrolled
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;