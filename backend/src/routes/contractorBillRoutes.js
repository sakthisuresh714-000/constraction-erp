const c = require('../controllers/contractorBillController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('contractorBills', c);

router.post('/:id/pay', authorize('contractorBills', 'u'), c.markPaid);

module.exports = router;
