const express = require('express');
const router = express.Router();
const Plan = require('../models/Plan');
const { protect, admin } = require('../middleware/authMiddleware');

// @desc    Get all plans (Public for member view)
// @route   GET /api/plans
// @access  Public
router.get('/', async (req, res) => {
  try {
    const plans = await Plan.find({ status: 'active' })
      .populate('classesIncluded')
      .sort({ price: 1 });
    
    res.json(plans);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get single plan by ID
// @route   GET /api/plans/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id)
      .populate('classesIncluded');
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    res.json(plan);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Protected routes (Admin only)
router.use(protect, admin);

// @desc    Get all plans including inactive (Admin)
// @route   GET /api/plans/admin/all
// @access  Private/Admin
router.get('/admin/all', async (req, res) => {
  try {
    const plans = await Plan.find()
      .populate('classesIncluded')
      .sort({ createdAt: -1 });
    
    res.json(plans);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Create new plan
// @route   POST /api/plans
// @access  Private/Admin
router.post('/', async (req, res) => {
  try {
    const { 
      name, 
      description, 
      duration, 
      price, 
      features, 
      classesIncluded, 
      membershipType, 
      discount, 
      benefits, 
      restrictions, 
      maxMembers 
    } = req.body;

    // Check if plan with same name exists
    const planExists = await Plan.findOne({ name });
    if (planExists) {
      return res.status(400).json({ message: 'Plan with this name already exists' });
    }

    const plan = await Plan.create({
      name,
      description,
      duration,
      price,
      features: features || [],
      classesIncluded: classesIncluded || [],
      membershipType,
      discount: discount || 0,
      benefits: benefits || [],
      restrictions: restrictions || [],
      maxMembers
    });

    const populatedPlan = await Plan.findById(plan._id)
      .populate('classesIncluded');

    res.status(201).json(populatedPlan);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Update plan
// @route   PUT /api/plans/:id
// @access  Private/Admin
router.put('/:id', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    // Update fields
    plan.name = req.body.name || plan.name;
    plan.description = req.body.description || plan.description;
    plan.duration = req.body.duration !== undefined ? req.body.duration : plan.duration;
    plan.price = req.body.price !== undefined ? req.body.price : plan.price;
    plan.features = req.body.features || plan.features;
    plan.classesIncluded = req.body.classesIncluded || plan.classesIncluded;
    plan.membershipType = req.body.membershipType || plan.membershipType;
    plan.discount = req.body.discount !== undefined ? req.body.discount : plan.discount;
    plan.status = req.body.status || plan.status;
    plan.benefits = req.body.benefits || plan.benefits;
    plan.restrictions = req.body.restrictions || plan.restrictions;
    plan.maxMembers = req.body.maxMembers !== undefined ? req.body.maxMembers : plan.maxMembers;

    const updatedPlan = await plan.save();
    
    const populatedPlan = await Plan.findById(updatedPlan._id)
      .populate('classesIncluded');
    
    res.json(populatedPlan);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @desc    Delete plan
// @route   DELETE /api/plans/:id
// @access  Private/Admin
router.delete('/:id', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    await plan.deleteOne();
    res.json({ message: 'Plan removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Add class to plan
// @route   POST /api/plans/:id/add-class
// @access  Private/Admin
router.post('/:id/add-class', async (req, res) => {
  try {
    const { classId } = req.body;
    const plan = await Plan.findById(req.params.id);
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    // Check if class is already included
    if (plan.classesIncluded.includes(classId)) {
      return res.status(400).json({ message: 'Class already included in this plan' });
    }

    plan.classesIncluded.push(classId);
    await plan.save();
    
    const updatedPlan = await Plan.findById(plan._id)
      .populate('classesIncluded');
    
    res.json(updatedPlan);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Remove class from plan
// @route   DELETE /api/plans/:id/remove-class/:classId
// @access  Private/Admin
router.delete('/:id/remove-class/:classId', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    plan.classesIncluded = plan.classesIncluded.filter(
      cls => cls.toString() !== req.params.classId
    );
    
    await plan.save();
    
    const updatedPlan = await Plan.findById(plan._id)
      .populate('classesIncluded');
    
    res.json(updatedPlan);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Increment current members count
// @route   POST /api/plans/:id/increment-members
// @access  Private/Admin
router.post('/:id/increment-members', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    if (plan.currentMembers >= plan.maxMembers) {
      return res.status(400).json({ message: 'Plan has reached maximum members capacity' });
    }

    plan.currentMembers += 1;
    await plan.save();
    
    res.json(plan);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get plan statistics
// @route   GET /api/plans/stats/overview
// @access  Private/Admin
router.get('/stats/overview', async (req, res) => {
  try {
    const totalPlans = await Plan.countDocuments();
    const activePlans = await Plan.countDocuments({ status: 'active' });
    
    // Calculate total revenue from all active plans
    const plans = await Plan.find({ status: 'active' });
    const totalRevenue = plans.reduce((sum, plan) => {
      const effectivePrice = plan.discount > 0 
        ? plan.price - (plan.price * plan.discount / 100)
        : plan.price;
      return sum + (effectivePrice * plan.currentMembers);
    }, 0);
    
    res.json({
      totalPlans,
      activePlans,
      totalRevenue: totalRevenue.toFixed(2)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;