const express = require('express');
const router = express.Router();
const Trainer = require('../models/Trainer');
const { protect, admin } = require('../middleware/authMiddleware');

// All routes are protected and admin only
router.use(protect, admin);

// @desc    Get all trainers
// @route   GET /api/trainers
// @access  Private/Admin
router.get('/', async (req, res) => {
  try {
    const trainers = await Trainer.find()
      .populate('assignedMembers')
      .populate('assignedClasses')
      .sort({ createdAt: -1 });
    
    res.json(trainers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get single trainer by ID
// @route   GET /api/trainers/:id
// @access  Private/Admin
router.get('/:id', async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.params.id)
      .populate('assignedMembers')
      .populate('assignedClasses');
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    res.json(trainer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Create new trainer
// @route   POST /api/trainers
// @access  Private/Admin
router.post('/', async (req, res) => {
  try {
    const { 
      name, 
      email, 
      phone, 
      specialization, 
      experience, 
      certifications, 
      bio, 
      availability, 
      salary 
    } = req.body;
    
    // Check if trainer already exists
    const trainerExists = await Trainer.findOne({ email });
    if (trainerExists) {
      return res.status(400).json({ message: 'Trainer already exists with this email' });
    }

    const trainer = await Trainer.create({
      name,
      email,
      phone,
      specialization,
      experience,
      certifications: certifications || [],
      bio,
      availability,
      salary
    });

    res.status(201).json(trainer);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Update trainer
// @route   PUT /api/trainers/:id
// @access  Private/Admin
router.put('/:id', async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.params.id);
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    // Update fields
    trainer.name = req.body.name || trainer.name;
    trainer.email = req.body.email || trainer.email;
    trainer.phone = req.body.phone || trainer.phone;
    trainer.specialization = req.body.specialization || trainer.specialization;
    trainer.experience = req.body.experience !== undefined ? req.body.experience : trainer.experience;
    trainer.certifications = req.body.certifications || trainer.certifications;
    trainer.bio = req.body.bio || trainer.bio;
    trainer.availability = req.body.availability || trainer.availability;
    trainer.salary = req.body.salary !== undefined ? req.body.salary : trainer.salary;
    trainer.status = req.body.status || trainer.status;

    const updatedTrainer = await trainer.save();
    res.json(updatedTrainer);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Delete trainer
// @route   DELETE /api/trainers/:id
// @access  Private/Admin
router.delete('/:id', async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.params.id);
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    await trainer.deleteOne();
    res.json({ message: 'Trainer removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Assign member to trainer
// @route   POST /api/trainers/:id/assign-member
// @access  Private/Admin
router.post('/:id/assign-member', async (req, res) => {
  try {
    const { memberId } = req.body;
    const trainer = await Trainer.findById(req.params.id);
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    // Check if member is already assigned
    if (trainer.assignedMembers.includes(memberId)) {
      return res.status(400).json({ message: 'Member already assigned to this trainer' });
    }

    trainer.assignedMembers.push(memberId);
    await trainer.save();
    
    const updatedTrainer = await Trainer.findById(trainer._id)
      .populate('assignedMembers');
    
    res.json(updatedTrainer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Remove member from trainer
// @route   DELETE /api/trainers/:id/remove-member/:memberId
// @access  Private/Admin
router.delete('/:id/remove-member/:memberId', async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.params.id);
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    trainer.assignedMembers = trainer.assignedMembers.filter(
      member => member.toString() !== req.params.memberId
    );
    
    await trainer.save();
    
    const updatedTrainer = await Trainer.findById(trainer._id)
      .populate('assignedMembers');
    
    res.json(updatedTrainer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Assign class to trainer
// @route   POST /api/trainers/:id/assign-class
// @access  Private/Admin
router.post('/:id/assign-class', async (req, res) => {
  try {
    const { classId } = req.body;
    const trainer = await Trainer.findById(req.params.id);
    
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found' });
    }

    // Check if class is already assigned
    if (trainer.assignedClasses.includes(classId)) {
      return res.status(400).json({ message: 'Class already assigned to this trainer' });
    }

    trainer.assignedClasses.push(classId);
    await trainer.save();
    
    const updatedTrainer = await Trainer.findById(trainer._id)
      .populate('assignedClasses');
    
    res.json(updatedTrainer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get trainer statistics
// @route   GET /api/trainers/stats/overview
// @access  Private/Admin
router.get('/stats/overview', async (req, res) => {
  try {
    const totalTrainers = await Trainer.countDocuments();
    const activeTrainers = await Trainer.countDocuments({ status: 'active' });
    const inactiveTrainers = await Trainer.countDocuments({ status: 'inactive' });
    
    res.json({
      totalTrainers,
      activeTrainers,
      inactiveTrainers
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;