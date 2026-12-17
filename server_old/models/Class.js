const mongoose = require('mongoose');

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide class name'],
    trim: true
  },
  description: {
    type: String,
    required: [true, 'Please provide class description'],
    trim: true
  },
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trainer',
    required: [true, 'Please assign a trainer']
  },
  schedule: {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      required: true
    },
    startTime: {
      type: String,
      required: [true, 'Please provide start time']
    },
    endTime: {
      type: String,
      required: [true, 'Please provide end time']
    }
  },
  capacity: {
    type: Number,
    required: [true, 'Please provide class capacity'],
    min: 1,
    default: 20
  },
  enrolledMembers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  duration: {
    type: Number,
    required: [true, 'Please provide duration in minutes'],
    min: 15
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner'
  },
  price: {
    type: Number,
    required: [true, 'Please provide class price'],
    min: 0
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'cancelled'],
    default: 'active'
  },
  category: {
    type: String,
    enum: ['yoga', 'cardio', 'strength', 'crossfit', 'pilates', 'zumba', 'boxing', 'other'],
    default: 'other'
  }
}, {
  timestamps: true
});

// Virtual for available slots
classSchema.virtual('availableSlots').get(function() {
  return this.capacity - this.enrolledMembers.length;
});

module.exports = mongoose.model('Class', classSchema);