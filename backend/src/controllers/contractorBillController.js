const ContractorBill = require('../models/ContractorBill');
const Project = require('../models/Project');
const Party = require('../models/Party');
const Transaction = require('../models/Transaction');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const scopes = require('../utils/scopes');
const { writeAudit } = require('../utils/audit');
const { notifyUsers } = require('../utils/notifications');
const { assertExists, assertPositive, assertNonNegative } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

const populate = [
  { path: 'project', select: 'name code' },
  { path: 'contractor', select: 'name phone gstin' },
  { path: 'approvedBy', select: 'name' },
  { path: 'createdBy', select: 'name' },
];

const base = crud(ContractorBill, {
  codePrefix: 'CB',
  populate,
  searchFields: ['code', 'billNumber', 'workDescription'],
  filterFields: ['project', 'contractor', 'status'],
  sort: { billDate: -1, createdAt: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    delete body.status;
    delete body.approvedBy;
    delete body.transaction;
    delete body.paidAt;
    await assertExists(Project, body.project, 'project');
    await assertExists(Party, body.contractor, 'contractor');
    assertPositive(body.grossAmount, 'Gross amount');
    assertNonNegative(body.retentionPercent, 'Retention %');
    assertNonNegative(body.gstPercent, 'GST %');
    assertNonNegative(body.tdsPercent, 'TDS %');
  },
  afterCreate: async (doc) => {
    await notifyUsers({
      roles: ['project_manager', 'finance_manager'],
      title: 'Contractor bill submitted',
      message: `${doc.code} submitted for approval (Net ₹${Number(doc.netPayable || 0).toFixed(2)}).`,
      type: 'warning',
      href: '/contractor-bills',
      metadata: { contractorBillId: String(doc._id) },
    });
  },
  beforeUpdate: async (req, body, doc) => {
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.contractor) await assertExists(Party, body.contractor, 'contractor');
    if (body.grossAmount !== undefined) assertPositive(body.grossAmount, 'Gross amount');
    assertNonNegative(body.retentionPercent, 'Retention %');
    assertNonNegative(body.gstPercent, 'GST %');
    assertNonNegative(body.tdsPercent, 'TDS %');

    if (doc.status !== 'submitted' && body.status === undefined) {
      throw httpError(400, 'Only submitted contractor bills can be edited');
    }
    delete body.transaction;
    delete body.paidAt;
    req._prevStatus = doc.status;

    if (body.status !== undefined && body.status !== doc.status) {
      if (doc.status !== 'submitted' || !['approved', 'rejected'].includes(body.status)) {
        throw httpError(400, 'Bill status can only move from Submitted to Approved or Rejected');
      }
      if (body.status === 'approved') {
        body.approvedBy = req.user._id;
      }
    }
  },
  afterUpdate: async (doc, req) => {
    if (req._prevStatus === 'submitted' && doc.status === 'approved' && !doc.transaction) {
      const tx = await Transaction.create({
        project: doc.project,
        type: 'expense',
        category: 'Contractor Bill',
        amount: doc.netPayable,
        date: doc.billDate || new Date(),
        party: doc.contractor,
        paymentStatus: 'pending',
        reference: doc.code,
        sourceType: 'contractor_bill',
        sourceId: doc._id,
        description: `Contractor bill ${doc.code}: ${doc.workDescription}`,
        createdBy: req.user._id,
      });
      doc.transaction = tx._id;
      await doc.save();
      await notifyUsers({
        roles: ['accountant', 'finance_manager'],
        title: 'Contractor bill approved for payment',
        message: `${doc.code} approved (Net ₹${Number(doc.netPayable).toFixed(2)}).`,
        type: 'info',
        href: '/contractor-bills',
      });
    }
  },
  beforeDelete: async (req, doc) => {
    if (doc.status !== 'submitted') throw httpError(400, 'Approved or paid contractor bills cannot be deleted');
  },
});

Object.assign(exports, base);

exports.markPaid = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'contractor bill ID');
  const scopeFilter = await scopes.projectRecords(req);
  const bill = await ContractorBill.findOne({ ...scopeFilter, _id: req.params.id });
  if (!bill) throw httpError(404, 'Contractor bill not found');
  if (bill.status !== 'approved') throw httpError(400, 'Contractor bill must be approved before marking paid');

  const mode = String(req.body.mode || 'neft').toLowerCase();
  const tx = bill.transaction ? await Transaction.findById(bill.transaction) : null;
  if (tx) {
    tx.paymentStatus = 'paid';
    tx.paidAmount = tx.amount;
    tx.paymentMode = mode;
    tx.paymentDate = new Date();
    tx.payments.push({
      amount: tx.amount,
      mode,
      date: new Date(),
      reference: req.body.reference || bill.code,
      recordedBy: req.user._id,
    });
    await tx.save();
  }

  const before = bill.toObject({ depopulate: true });
  bill.status = 'paid';
  bill.paidAt = new Date();
  await bill.save();
  await writeAudit(req, 'update', ContractorBill, bill, before);
  await notifyUsers({
    roles: ['accountant', 'finance_manager'],
    userIds: bill.createdBy ? [bill.createdBy] : [],
    title: 'Contractor bill paid',
    message: `${bill.code} settled (₹${Number(bill.netPayable).toFixed(2)}).`,
    type: 'success',
    href: '/contractor-bills',
  });
  res.json({ data: await ContractorBill.findById(bill._id).populate(populate), message: 'Contractor bill marked as paid' });
});
