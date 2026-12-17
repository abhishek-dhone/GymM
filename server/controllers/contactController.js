const ContactMessage = require('../models/ContactMessage');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { pick } = require('../utils/helpers');
const { paginate } = require('../utils/pagination');

// POST /contact   (public)
exports.createMessage = asyncHandler(async (req, res) => {
  const data = pick(req.body, ['name', 'email', 'phone', 'subject', 'message']);
  await ContactMessage.create(data);
  res.status(201).json({ message: 'Thank you! Your message has been received.' });
});

// GET /contact?status=unread|read&page=&limit=   (admin)
exports.listMessages = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status === 'unread') filter.isRead = false;
  if (req.query.status === 'read') filter.isRead = true;

  const query = ContactMessage.find(filter).sort({ createdAt: -1 });
  res.json(await paginate(req, res, ContactMessage, filter, query));
});

// GET /contact/stats/overview   (admin)
exports.stats = asyncHandler(async (req, res) => {
  const [total, unread] = await Promise.all([
    ContactMessage.countDocuments(),
    ContactMessage.countDocuments({ isRead: false })
  ]);
  res.json({ total, unread });
});

// PUT /contact/:id/read   { isRead?: boolean }   (admin)
exports.setRead = asyncHandler(async (req, res) => {
  const isRead = req.body.isRead === undefined ? true : Boolean(req.body.isRead);
  const message = await ContactMessage.findByIdAndUpdate(req.params.id, { isRead }, { new: true });
  if (!message) throw new AppError('Message not found', 404);
  res.json(message);
});

// DELETE /contact/:id   (admin)
exports.deleteMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findByIdAndDelete(req.params.id);
  if (!message) throw new AppError('Message not found', 404);
  res.json({ message: 'Message deleted' });
});
