const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('ProjectDocument', new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  title: { type: String, required: [true, 'Title is required'] },
  category: { type: String, default: 'Other' },
  file: { type: String, required: true },        // stored file name inside backend/uploads
  originalName: String,
  fileSize: Number,
  visibleToClient: { type: Boolean, default: false },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
