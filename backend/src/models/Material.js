const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  name: { type: String, required: [true, 'Material name is required'], trim: true, unique: true },
  category: { type: String, default: 'General' },
  unit: { type: String, default: 'nos' },
  stock: { type: Number, default: 0, min: 0 },
  minStock: { type: Number, default: 0, min: 0 },
  rate: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.virtual('lowStock').get(function () { return this.stock <= this.minStock; });
module.exports = mongoose.model('Material', schema);
