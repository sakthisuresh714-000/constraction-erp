const Transaction = require('../models/Transaction');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const httpError = require('../utils/httpError');

module.exports = crud(Transaction, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'party', select: 'name type' }],
  searchFields: ['category', 'reference', 'description'],
  filterFields: ['project', 'type', 'paymentStatus', 'category'],
  scope: scopes.transactions,
  sort: { date: -1, createdAt: -1 },
  beforeCreate: async (req, body) => {
    if (body.reference) {
      const generated = await Transaction.findOne({ reference: String(body.reference).trim(), sourceType: { $in: ['purchase_order', 'payroll'] } });
      if (generated) throw httpError(409, 'This reference is already linked to an automatic purchase or payroll transaction');
    }
    delete body.sourceType;
    delete body.sourceId;
  },
  beforeUpdate: async (req, body, doc) => {
    if (doc.sourceType) {
      if (doc.sourceType === 'payroll') throw httpError(400, 'Payroll transactions must be settled from the Payroll module.');
      if (doc.paymentStatus === 'paid') throw httpError(400, 'A paid system transaction cannot be reopened.');
      const paymentStatus = body.paymentStatus;
      Object.keys(body).forEach((key) => delete body[key]);
      if (!['paid', 'pending'].includes(paymentStatus)) throw httpError(400, 'This transaction is system-generated. Only its payment status can be updated here.');
      body.paymentStatus = paymentStatus;
      return;
    }
    delete body.sourceType;
    delete body.sourceId;
  },
  beforeDelete: async (req, doc) => {
    if (doc.sourceType) throw httpError(400, 'This transaction is system-generated and cannot be deleted here. Update the linked Purchase Order or Payroll record.');
  },
});
