const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('Project', new Schema({
  code: { type: String, unique: true },
  name: { type: String, required: [true, 'Project name is required'], trim: true },
  location: String,
  client: { type: Schema.Types.ObjectId, ref: 'Party' },
  clientUser: { type: Schema.Types.ObjectId, ref: 'User' }, // portal login of the client
  projectManager: { type: Schema.Types.ObjectId, ref: 'User' },
  budget: { type: Number, default: 0, min: 0 },
  startDate: Date,
  endDate: Date,
  status: { type: String, enum: ['planning', 'ongoing', 'on_hold', 'completed', 'cancelled'], default: 'planning' },
  progress: { type: Number, default: 0, min: 0, max: 100 },
  description: String,
  teamMembers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  milestones: [{
    title: { type: String, required: true, trim: true },
    dueDate: Date,
    status: { type: String, enum: ['pending', 'in_progress', 'completed', 'delayed'], default: 'pending' },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    notes: String,
  }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
