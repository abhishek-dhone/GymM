const mongoose = require('mongoose');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/; // 24h "HH:MM"

const classSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Please provide class name'], trim: true },
    description: { type: String, required: [true, 'Please provide class description'], trim: true },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trainer',
      required: [true, 'Please assign a trainer']
    },
    schedule: {
      day: {
        type: String,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        required: [true, 'Please provide the class day']
      },
      startTime: {
        type: String,
        required: [true, 'Please provide start time'],
        match: [TIME_REGEX, 'Start time must be in HH:MM format']
      },
      endTime: {
        type: String,
        required: [true, 'Please provide end time'],
        match: [TIME_REGEX, 'End time must be in HH:MM format']
      }
    },
    capacity: { type: Number, required: [true, 'Please provide class capacity'], min: 1, default: 20 },
    enrolledMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    duration: { type: Number, required: [true, 'Please provide duration in minutes'], min: 15 },
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    price: { type: Number, required: [true, 'Please provide class price'], min: 0 },
    status: { type: String, enum: ['active', 'inactive', 'cancelled'], default: 'active' },
    category: {
      type: String,
      enum: ['yoga', 'cardio', 'strength', 'crossfit', 'pilates', 'zumba', 'boxing', 'other'],
      default: 'other'
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    id: false
  }
);

// End time must be after start time ("HH:MM" strings compare correctly as text)
classSchema.pre('validate', function (next) {
  const { startTime, endTime } = this.schedule || {};
  if (startTime && endTime && endTime <= startTime) {
    this.invalidate('schedule.endTime', 'End time must be after start time');
  }
  next();
});

// Defensive: when a class is loaded with only a few selected fields (e.g. inside
// a populate), capacity / enrolledMembers may be missing. Don't crash, just skip.
classSchema.virtual('availableSlots').get(function () {
  if (this.capacity === undefined || !this.enrolledMembers) return undefined;
  return Math.max(this.capacity - this.enrolledMembers.length, 0);
});

classSchema.index({ 'schedule.day': 1, 'schedule.startTime': 1 });
classSchema.index({ trainer: 1 });

module.exports = mongoose.model('Class', classSchema);
