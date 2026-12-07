const Notification = require('../models/Notification');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { assertValidId } = require('../utils/sanitize');
const { runAlertScan } = require('../utils/alerts');

const PREF_KEYS = ['inAppAlerts', 'approvalAlerts', 'lowStockAlerts', 'taskReminders', 'deadlineAlerts', 'maintenanceAlerts', 'payrollAlerts'];

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const q = { recipient: req.user._id };
  if (req.query.unreadOnly === 'true') q.readAt = null;
  const [data, total, unread] = await Promise.all([
    Notification.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(q),
    Notification.countDocuments({ recipient: req.user._id, readAt: null }),
  ]);
  res.json({ data, total, page, limit, unread });
});

exports.markRead = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'notification ID');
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

exports.getPreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('notificationPreferences');
  res.json({ data: user?.notificationPreferences || {} });
});

exports.updatePreferences = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('notificationPreferences');
  if (!user) throw httpError(404, 'User not found');
  const next = { ...(user.notificationPreferences?.toObject?.() || user.notificationPreferences || {}) };
  PREF_KEYS.forEach((k) => {
    if (req.body[k] !== undefined) next[k] = Boolean(req.body[k]);
  });
  user.notificationPreferences = next;
  await user.save();
  res.json({ data: user.notificationPreferences, message: 'Notification preferences saved' });
});

exports.scanAlerts = asyncHandler(async (req, res) => {
  if (!['super_admin', 'owner', 'general_manager', 'project_manager'].includes(req.user.role)) {
    throw httpError(403, 'Only managers or admins can trigger system alert scans');
  }
  const result = await runAlertScan();
  res.json({ data: result, message: `Alert scan completed (${result.generated} new alert(s) dispatched)` });
});
