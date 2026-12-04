const router = require('express').Router();
const c = require('../controllers/payrollController');
const { protect, authorize } = require('../middleware/auth');
router.use(protect, (req, res, next) => { req.notificationModule = 'payroll'; next(); });
router.get('/', authorize('payroll', 'r'), c.list);
router.get('/:id', authorize('payroll', 'r'), c.getOne);
router.post('/', authorize('payroll', 'c'), c.create);
router.patch('/:id/pay', authorize('payroll', 'u'), c.markPaid);
module.exports = router;
