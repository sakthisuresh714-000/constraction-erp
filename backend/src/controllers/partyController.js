const Party = require('../models/Party');
const crud = require('../utils/crudFactory');
const PurchaseOrder = require('../models/PurchaseOrder');
const Transaction = require('../models/Transaction');
const httpError = require('../utils/httpError');
const Quotation = require('../models/Quotation');

module.exports = crud(Party, {
  searchFields: ['name', 'contactPerson', 'phone', 'email', 'gstin'],
  filterFields: ['type'],
  sort: { name: 1 },
  beforeDelete: async (req, doc) => {
    if (await PurchaseOrder.exists({ vendor: doc._id }) || await Quotation.exists({ vendor: doc._id }) || await Transaction.exists({ party: doc._id })) throw httpError(400, 'This party is referenced by purchase or finance records. Keep the record for audit history.');
  },
});
