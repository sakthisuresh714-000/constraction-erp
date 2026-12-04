const router = require('express').Router();
const c = require('../controllers/roleController');
const { protect, superAdminOnly } = require('../middleware/auth');
router.use(protect, superAdminOnly); // only Super Admin can grant / revoke access
router.get('/', c.list);
router.put('/:role', c.update);
router.post('/:role/reset', c.reset);
module.exports = router;
