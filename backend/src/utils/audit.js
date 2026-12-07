const AuditLog = require('../models/AuditLog');

function safeSnapshot(doc) {
  if (!doc) return {};
  const raw = typeof doc.toObject === 'function' ? doc.toObject({ depopulate: true }) : { ...doc };
  for (const key of ['password', 'tokenVersion', '__v']) delete raw[key];
  return raw;
}

async function writeAudit(req, action, Model, doc, before = null) {
  try {
    const after = action === 'delete' ? null : safeSnapshot(doc);
    const old = before ? safeSnapshot(before) : null;
    const keys = new Set([...Object.keys(old || {}), ...Object.keys(after || {})]);
    const changes = {};
    for (const key of keys) {
      if (['_id', 'createdAt', 'updatedAt'].includes(key)) continue;
      const a = old ? old[key] : undefined;
      const b = after ? after[key] : undefined;
      if (JSON.stringify(a) !== JSON.stringify(b)) changes[key] = { from: a ?? null, to: b ?? null };
    }
    await AuditLog.create({
      actor: req.user?._id, action, module: Model.modelName.toLowerCase(),
      recordId: String(doc._id), recordLabel: doc.name || doc.title || doc.code || doc.email || String(doc._id),
      changes, ip: req.ip,
    });
  } catch (err) {
    // Audit storage must not make the underlying business operation fail.
    console.error('Audit log write failed:', err.message);
  }
}

module.exports = { writeAudit };
