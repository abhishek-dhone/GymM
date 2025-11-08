const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, admin } = require('../middleware/authMiddleware');

// All routes are protected and admin only
router.use(protect, admin);

// @desc    Get all members
// @route   GET /api/users
// @access  Private/Admin
router.get('/', async (req, res) => {
  try {
    const users = await User.find({ role: 'member' })
      .populate('assignedPlan')
      .populate('assignedClasses')
      .populate('assignedTrainer')
      .sort({ createdAt: -1 });
    
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get single member by ID
// @route   GET /api/users/:id
// @access  Private/Admin
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('assignedPlan')
      .populate('assignedClasses')
      .populate('assignedTrainer')
      .populate('purchasedPlans.plan')
      .populate('purchasedClasses.class');
    
    if (!user) {
      return res.status(404).json({ message: 'Member not found' });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Create new member
// @route   POST /api/users
// @access  Private/Admin
router.post('/', async (req, res) => {
  try {
    const { name, email, password, phone, address, dateOfBirth, gender, membershipStatus } = req.body;
    
    // Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'Member already exists with this email' });
    }

    const user = await User.create({
      name,
      email,
      password,
      phone,
      address,
      dateOfBirth,
      gender,
      membershipStatus: membershipStatus || 'inactive',
      role: 'member'
    });

    res.status(201).json(user);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Update member
// @route   PUT /api/users/:id
// @access  Private/Admin
router.put('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'Member not found' });
    }

    // Update fields
    user.name = req.body.name || user.name;
    user.email = req.body.email || user.email;
    user.phone = req.body.phone || user.phone;
    user.address = req.body.address || user.address;
    user.dateOfBirth = req.body.dateOfBirth || user.dateOfBirth;
    user.gender = req.body.gender || user.gender;
    user.membershipStatus = req.body.membershipStatus || user.membershipStatus;

    if (req.body.password) {
      user.password = req.body.password;
    }

    const updatedUser = await user.save();
    res.json(updatedUser);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Delete member
// @route   DELETE /api/users/:id
// @access  Private/Admin
router.delete('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'Member not found' });
    }

    await user.deleteOne();
    res.json({ message: 'Member removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Assign plan to member
// @route   POST /api/users/:id/assign-plan
// @access  Private/Admin
router.post('/:id/assign-plan', async (req, res) => {
  try {
    const { planId, duration } = req.body;
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'Member not found' });
    }

    user.assignedPlan = planId;
    user.membershipStatus = 'active';

    // Add to purchased plans
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + (duration || 1));

    user.purchasedPlans.push({
      plan: planId,
      expiryDate,
      status: 'active'
    });

    await user.save();
    
    const updatedUser = await User.findById(user._id)
      .populate('assignedPlan')
      .populate('purchasedPlans.plan');
    
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Assign class to member
// @route   POST /api/users/:id/assign-class
// @access  Private/Admin
router.post('/:id/assign-class', async (req, res) => {
  try {
    const { classId } = req.body;
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'Member not found' });
    }

    // Check if class is already assigned
    if (user.assignedClasses.includes(classId)) {
      return res.status(400).json({ message: 'Class already assigned to this member' });
    }

    user.assignedClasses.push(classId);
    user.purchasedClasses.push({ class: classId });
    await user.save();
    
    const updatedUser = await User.findById(user._id)
      .populate('assignedClasses')
      .populate('purchasedClasses.class');
    
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Assign trainer to member
// @route   POST /api/users/:id/assign-trainer
// @access  Private/Admin
router.post('/:id/assign-trainer', async (req, res) => {
  try {
    const { trainerId } = req.body;
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'Member not found' });
    }

    user.assignedTrainer = trainerId;
    await user.save();
    
    const updatedUser = await User.findById(user._id)
      .populate('assignedTrainer');
    
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get member statistics
// @route   GET /api/users/stats/overview
// @access  Private/Admin
router.get('/stats/overview', async (req, res) => {
  try {
    const totalMembers = await User.countDocuments({ role: 'member' });
    const activeMembers = await User.countDocuments({ role: 'member', membershipStatus: 'active' });
    const inactiveMembers = await User.countDocuments({ role: 'member', membershipStatus: 'inactive' });
    
    res.json({
      totalMembers,
      activeMembers,
      inactiveMembers
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;