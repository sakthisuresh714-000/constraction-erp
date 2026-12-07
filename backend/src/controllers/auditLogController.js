const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');
const { safeString } = require('../utils/sanitize');

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const q = {};
  const mod = safeString(req.query.module);
  const act = safeString(req.query.action);
  if (mod) q.module = mod;
  if (act) q.action = act;
  const [data, total] = await Promise.all([
    AuditLog.find(q).populate('actor', 'name email role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    AuditLog.countDocuments(q),
  ]);
  res.json({ data, total, page, limit });
});
