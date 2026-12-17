const mongoose = require('mongoose');

// Messages sent from the public "Contact us" form.
const contactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Please provide your name'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Please provide your email'],
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    phone: { type: String, trim: true, maxlength: 20 },
    subject: { type: String, required: [true, 'Please provide a subject'], trim: true, maxlength: 120 },
    message: { type: String, required: [true, 'Please write a message'], trim: true, maxlength: 2000 },
    isRead: { type: Boolean, default: false }
  },
  { timestamps: true }
);

contactMessageSchema.index({ isRead: 1, createdAt: -1 });

module.exports = mongoose.model('ContactMessage', contactMessageSchema);
