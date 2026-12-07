const c = require('../controllers/quotationController');
const { protect, authorize } = require('../middleware/auth');
const express = require('express');

const router = express.Router();
router.get('/compare', protect, authorize('quotations', 'r'), c.compare);
router.use(require('../utils/makeRouter')('quotations', c));
// choose a quotation -> creates the PO (needs read on quotations and create on purchase orders)
router.post('/:id/create-po', protect, authorize('quotations', 'r'), authorize('purchaseOrders', 'c'), c.createPO);
module.exports = router;
