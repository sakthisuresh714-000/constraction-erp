const mongoose = require('mongoose');

// Applies to every schema created after this file is loaded
mongoose.set('toJSON', { virtuals: true, versionKey: false });
mongoose.set('toObject', { virtuals: true });

module.exports = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/construction_erp');
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }
};
