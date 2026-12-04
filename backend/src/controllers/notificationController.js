const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

exports.list = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const [data, unread] = await Promise.all([
    Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ recipient: req.user._id, readAt: null }),
  ]);
  res.json({ data, unread });
});

exports.markRead = asyncHandler(async (req, res) => {
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id, readAt: null },
    { $set: { readAt: new Date() } }, { new: true }
  );
  if (!item) {
    const exists = await Notification.exists({ _id: req.params.id, recipient: req.user._id });
    if (!exists) throw httpError(404, 'Notification not found');
  }
  res.json({ message: 'Notification marked as read' });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ recipient: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ message: 'All notifications marked as read', updated: result.modifiedCount });
});
