const mongoose = require('mongoose');
// One document per role: { role: 'store_manager', permissions: { materials: 'rcu', stock: 'rc', ... } }
module.exports = mongoose.model('RolePermission', new mongoose.Schema({
  role: { type: String, unique: true, required: true },
  permissions: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true, minimize: false }));
