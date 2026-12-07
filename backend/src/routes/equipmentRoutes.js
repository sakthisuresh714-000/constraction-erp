const c = require('../controllers/equipmentController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('equipment', c);

router.post('/:id/maintenance', authorize('equipment', 'u'), c.logMaintenance);

module.exports = router;
