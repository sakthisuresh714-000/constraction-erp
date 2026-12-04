const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('Equipment', new Schema({
  code: { type: String, unique: true },
  name: { type: String, required: [true, 'Equipment name is required'] },
  type: String,
  ownership: { type: String, enum: ['owned', 'rented'], default: 'owned' },
  status: { type: String, enum: ['available', 'in_use', 'maintenance', 'retired'], default: 'available' },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  lastMaintenance: Date,
  nextMaintenance: Date,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
