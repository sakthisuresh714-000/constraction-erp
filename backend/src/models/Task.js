const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  title: { type: String, required: [true, 'Task title is required'], trim: true },
  description: String,
  assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
  startDate: Date,
  dueDate: Date,
  status: { type: String, enum: ['todo', 'in_progress', 'completed', 'delayed'], default: 'todo' },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  progress: { type: Number, default: 0, min: 0, max: 100 },
  dependencies: [{ type: Schema.Types.ObjectId, ref: 'Task' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ project: 1, status: 1, dueDate: 1 });
module.exports = mongoose.model('Task', schema);
