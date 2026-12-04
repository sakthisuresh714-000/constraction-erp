const mongoose = require('mongoose');
module.exports = mongoose.model('Counter', new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  seq: { type: Number, default: 0 },
}));
