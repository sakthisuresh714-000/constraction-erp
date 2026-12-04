const c = require('../controllers/quotationController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('quotations', c);
// choose a quotation -> creates the PO (needs create permission on purchase orders)
router.post('/:id/create-po', authorize('purchaseOrders', 'c'), c.createPO);
module.exports = router;
