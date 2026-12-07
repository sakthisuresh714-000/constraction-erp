const Transaction = require('../models/Transaction');
const Project = require('../models/Project');
const Party = require('../models/Party');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const httpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { writeAudit } = require('../utils/audit');
const { assertExists, assertPositive, assertNonNegative } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

const PAYMENT_MODES = ['cash', 'upi', 'neft', 'rtgs', 'cheque', 'bank_transfer'];

const base = crud(Transaction, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'party', select: 'name type' }],
  searchFields: ['category', 'reference', 'description'],
  filterFields: ['project', 'type', 'paymentStatus', 'category'],
  scope: scopes.transactions,
  sort: { date: -1, createdAt: -1 },
  beforeCreate: async (req, body) => {
    assertPositive(body.amount, 'Amount');
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.party) await assertExists(Party, body.party, 'party');
    if (body.reference) {
      const generated = await Transaction.findOne({ reference: String(body.reference).trim(), sourceType: { $in: ['purchase_order', 'payroll'] } });
      if (generated) throw httpError(409, 'This reference is already linked to an automatic purchase or payroll transaction');
    }
    delete body.sourceType;
    delete body.sourceId;
    delete body.payments;

    const totalAmt = Number(body.amount);
    if (body.paymentStatus === 'paid') {
      body.paidAmount = totalAmt;
      body.paymentDate = body.paymentDate || body.date || new Date();
    } else if (body.paidAmount !== undefined && Number(body.paidAmount) > 0) {
      assertNonNegative(body.paidAmount, 'Paid amount');
      if (Number(body.paidAmount) >= totalAmt) {
        body.paidAmount = totalAmt;
        body.paymentStatus = 'paid';
      } else {
        body.paymentStatus = 'partial';
      }
      body.paymentDate = body.paymentDate || new Date();
    } else {
      body.paidAmount = 0;
      body.paymentStatus = 'pending';
    }
  },
  beforeUpdate: async (req, body, doc) => {
    if (doc.sourceType) {
      if (doc.sourceType === 'payroll') throw httpError(400, 'Payroll transactions must be settled from the Payroll module.');
      if (doc.paymentStatus === 'paid') throw httpError(400, 'A paid system transaction cannot be reopened.');
      const paymentStatus = body.paymentStatus;
      Object.keys(body).forEach((key) => delete body[key]);
      if (!['paid', 'pending'].includes(paymentStatus)) throw httpError(400, 'This transaction is system-generated. Only its payment status can be updated here.');
      body.paymentStatus = paymentStatus;
      if (paymentStatus === 'paid') {
        body.paidAmount = doc.amount;
        body.paymentDate = new Date();
      }
      return;
    }
    if (body.amount !== undefined) assertPositive(body.amount, 'Amount');
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.party) await assertExists(Party, body.party, 'party');
    delete body.sourceType;
    delete body.sourceId;
    delete body.payments;
    const nextTotal = Number(body.amount ?? doc.amount);
    if (body.paymentStatus === 'paid') {
      body.paidAmount = nextTotal;
      body.paymentDate = body.paymentDate || doc.paymentDate || new Date();
    } else if (body.paymentStatus === 'pending' && body.paidAmount === undefined) {
      body.paidAmount = 0;
    }
  },
  beforeDelete: async (req, doc) => {
    if (doc.sourceType) throw httpError(400, 'This transaction is system-generated and cannot be deleted here. Update the linked Purchase Order or Payroll record.');
  },
});

Object.assign(exports, base);

// Record partial or full payment against an existing transaction
exports.recordPayment = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'transaction ID');
  const scopeFilter = await scopes.transactions(req);
  const doc = await Transaction.findOne({ ...scopeFilter, _id: req.params.id });
  if (!doc) throw httpError(404, 'Transaction not found');
  if (doc.sourceType === 'payroll') throw httpError(400, 'Payroll transactions must be settled from the Payroll module.');
  if (doc.paymentStatus === 'paid') throw httpError(409, 'This transaction is already fully paid');

  const alreadyPaid = Number(doc.paidAmount || 0);
  const remaining = Math.max(0, Number(doc.amount) - alreadyPaid);
  const payAmt = Number(req.body.amount ?? remaining);
  if (!Number.isFinite(payAmt) || !(payAmt > 0) || payAmt > remaining + 0.001) {
    throw httpError(400, `Payment amount must be greater than 0 and at most ${remaining.toFixed(2)}`);
  }
  const mode = String(req.body.mode || req.body.paymentMode || 'bank_transfer').toLowerCase();
  if (!PAYMENT_MODES.includes(mode)) {
    throw httpError(400, `Payment mode must be one of: ${PAYMENT_MODES.join(', ')}`);
  }
  const payDate = req.body.date ? new Date(req.body.date) : new Date();
  if (Number.isNaN(payDate.getTime())) throw httpError(400, 'Invalid payment date');

  const before = doc.toObject({ depopulate: true });
  const nextPaid = Math.min(Number(doc.amount), Math.round((alreadyPaid + payAmt) * 100) / 100);
  doc.paidAmount = nextPaid;
  doc.paymentMode = mode;
  doc.paymentDate = payDate;
  doc.paymentStatus = nextPaid >= Number(doc.amount) ? 'paid' : 'partial';
  doc.payments.push({
    amount: Math.round(payAmt * 100) / 100,
    mode,
    date: payDate,
    reference: req.body.reference ? String(req.body.reference).trim() : undefined,
    note: req.body.note ? String(req.body.note).trim() : undefined,
    recordedBy: req.user._id,
  });
  await doc.save();
  await writeAudit(req, 'update', Transaction, doc, before);
  res.json({
    data: await Transaction.findById(doc._id).populate([{ path: 'project', select: 'name code' }, { path: 'party', select: 'name type' }]),
    message: doc.paymentStatus === 'paid' ? 'Transaction settled in full' : 'Partial payment recorded',
  });
});
