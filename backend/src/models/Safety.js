const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('Safety', new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  title: { type: String, required: [true, 'Title is required'] },
  type: { type: String, enum: ['incident', 'checklist', 'equipment'], default: 'checklist' },
  severity: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  date: { type: Date, default: Date.now },
  checklistItems: [{
    item: { type: String, trim: true },
    passed: { type: Boolean, default: true },
    remarks: String,
  }],
  description: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
