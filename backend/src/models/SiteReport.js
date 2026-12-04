const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('SiteReport', new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  date: { type: Date, default: Date.now },
  workCompleted: { type: String, required: [true, 'Work completed is required'] },
  workersPresent: { type: Number, default: 0, min: 0 },
  material: { type: Schema.Types.ObjectId, ref: 'Material' },
  materialUsed: { type: Number, default: 0, min: 0 },
  issues: String,
  progressPercent: { type: Number, min: 0, max: 100 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
