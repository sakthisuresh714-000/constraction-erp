const c = require('../controllers/purchaseOrderController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('purchaseOrders', c);
// goods received -> stock IN + pending vendor payment
router.post('/:id/receive', authorize('purchaseOrders', 'u'), c.receive);
module.exports = router;
