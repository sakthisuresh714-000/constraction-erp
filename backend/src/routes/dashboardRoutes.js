const router = require('express').Router();
const { protect, superAdminOnly } = require('../middleware/auth');
const c = require('../controllers/dashboardController');
router.get('/', protect, c.get);
router.get('/approvals', protect, c.approvals);
router.get('/backup', protect, superAdminOnly, c.backup);
module.exports = router;
