const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
// per-report permission is checked inside the controller (finance reports need finance access, etc.)
router.get('/:type', protect, authorize('reports', 'r'), require('../controllers/reportController').get);
module.exports = router;
