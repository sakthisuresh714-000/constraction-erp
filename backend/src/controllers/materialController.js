const Material = require('../models/Material');
const crud = require('../utils/crudFactory');
const { moveStock } = require('../utils/inventory');
const StockMovement = require('../models/StockMovement');
const httpError = require('../utils/httpError');
const PurchaseRequest = require('../models/PurchaseRequest');
const PurchaseOrder = require('../models/PurchaseOrder');

module.exports = crud(Material, {
  searchFields: ['name', 'category'],
  filterFields: ['category', 'isActive'],
  sort: { name: 1 },
  beforeCreate: async (req, body) => {
    const openingStock = Number(body.stock || 0);
    if (!Number.isFinite(openingStock) || openingStock < 0) throw httpError(400, 'Opening stock must be zero or greater');
    req._openingStock = openingStock;
    // Stock is changed only through inventory.moveStock so the ledger and balance agree.
    body.stock = 0;
  },
  beforeUpdate: async (req, body) => { delete body.stock; },
  beforeDelete: async (req, doc) => {
    if (doc.stock !== 0 || await StockMovement.exists({ material: doc._id }) || await PurchaseRequest.exists({ material: doc._id }) || await PurchaseOrder.exists({ material: doc._id })) throw httpError(400, 'This material has stock, procurement or ledger history. Deactivate it instead of deleting it.');
  },
  afterCreate: async (doc, req) => {
    if (req._openingStock > 0) {
      try {
        await moveStock({ material: doc._id, type: 'IN', quantity: req._openingStock, reference: `Opening stock · ${doc.name}`, note: 'Opening balance at material setup', userId: req.user._id });
      } catch (err) {
        await doc.deleteOne();
        throw err;
      }
    }
  },
});
