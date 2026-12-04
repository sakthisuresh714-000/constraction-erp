const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');
exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const q = {};
  if (req.query.module) q.module = req.query.module;
  if (req.query.action) q.action = req.query.action;
  const [data, total] = await Promise.all([
    AuditLog.find(q).populate('actor', 'name email role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    AuditLog.countDocuments(q),
  ]);
  res.json({ data, total, page, limit });
});
