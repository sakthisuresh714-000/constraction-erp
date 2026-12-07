const express = require('express');
const c = require('../controllers/stockController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.get('/site-inventory', protect, authorize('stock', 'r'), c.siteInventory);
router.use(require('../utils/makeRouter')('stock', c, { skip: ['update', 'remove'] }));

module.exports = router;
