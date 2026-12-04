const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const c = require('../controllers/attendanceController');

const router = express.Router();
// Extra attendance endpoints must be registered BEFORE the generic /:id routes.
router.get('/summary', protect, authorize('attendance', 'r'), c.summary);
router.get('/roster', protect, authorize('attendance', 'r'), c.roster);
router.post('/bulk', protect, authorize('attendance', 'c'), c.bulk);
router.post('/approve', protect, authorize('attendance', 'u'), c.approve);

router.use(require('../utils/makeRouter')('attendance', c));
module.exports = router;
