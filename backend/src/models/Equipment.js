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
  maintenanceLogs: [{
    date: { type: Date, default: Date.now },
    type: { type: String, default: 'Scheduled Service' },
    cost: { type: Number, default: 0, min: 0 },
    remarks: String,
    nextMaintenance: Date,
    loggedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
