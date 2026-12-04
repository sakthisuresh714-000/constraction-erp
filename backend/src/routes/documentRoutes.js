const express = require('express');
const c = require('../controllers/documentController');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const router = express.Router();
router.use(protect, (req, res, next) => { req.notificationModule = 'documents'; next(); });
router.route('/').get(authorize('documents', 'r'), c.list).post(authorize('documents', 'c'), upload.single('file'), c.create);
router.get('/:id/download', authorize('documents', 'r'), c.download);
router.route('/:id')
  .get(authorize('documents', 'r'), c.getOne)
  .put(authorize('documents', 'u'), upload.single('file'), c.update)
  .delete(authorize('documents', 'd'), c.remove);
module.exports = router;
