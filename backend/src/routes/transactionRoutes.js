const c = require('../controllers/transactionController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('transactions', c);

router.post('/:id/pay', authorize('transactions', 'u'), c.recordPayment);

module.exports = router;
