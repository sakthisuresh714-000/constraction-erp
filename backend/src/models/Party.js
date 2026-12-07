const mongoose = require('mongoose');
// One collection for both clients and vendors (type decides which)
module.exports = mongoose.model('Party', new mongoose.Schema({
  type: { type: String, enum: ['client', 'vendor', 'contractor'], required: true },
  name: { type: String, required: [true, 'Name is required'], trim: true },
  contactPerson: String,
  phone: String,
  email: String,
  address: String,
  gstin: String,
  notes: String,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
