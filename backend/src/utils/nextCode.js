const Counter = require('../models/Counter');

// Atomic auto-increment codes: PRJ-0001, PO-0007 ...
module.exports = async (key, prefix, pad = 4) => {
  const c = await Counter.findOneAndUpdate({ key }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `${prefix}-${String(c.seq).padStart(pad, '0')}`;
};
