const router = require('express').Router();
const { protect } = require('../middleware/auth');
const c = require('../controllers/notificationController');

router.use(protect);
router.get('/', c.list);
router.get('/preferences', c.getPreferences);
router.put('/preferences', c.updatePreferences);
router.post('/scan', c.scanAlerts);
router.patch('/read-all', c.markAllRead);
router.patch('/:id/read', c.markRead);

module.exports = router;
