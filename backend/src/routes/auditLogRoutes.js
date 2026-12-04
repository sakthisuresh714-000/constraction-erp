const router = require('express').Router();
const { protect, superAdminOnly } = require('../middleware/auth');
const c = require('../controllers/auditLogController');
router.use(protect, superAdminOnly);
router.get('/', c.list);
module.exports = router;
