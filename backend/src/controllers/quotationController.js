const Quotation = require('../models/Quotation');
const PurchaseRequest = require('../models/PurchaseRequest');
const PurchaseOrder = require('../models/PurchaseOrder');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const nextCode = require('../utils/nextCode');
const scopes = require('../utils/scopes');
const Party = require('../models/Party');
const { writeAudit } = require('../utils/audit');
const { notifyModuleAction } = require('../utils/notifications');
const { assertValidId } = require('../utils/sanitize');
const { assertNonNegative } = require('../utils/validators');

const populate = [
  { path: 'vendor', select: 'name phone email gstin' },
  { path: 'purchaseRequest', select: 'code quantity project material items', populate: [{ path: 'material', select: 'name unit' }, { path: 'project', select: 'name code' }] },
];

const total = async (prId, rate, { gstPercent = 0, discountPercent = 0, freightCharges = 0, items } = {}) => {
  assertValidId(prId, 'purchase request ID');
  if (!Number.isFinite(Number(rate)) || Number(rate) <= 0) throw httpError(400, 'Quotation rate must be greater than zero');
  assertNonNegative(gstPercent, 'GST %');
  assertNonNegative(discountPercent, 'Discount %');
  assertNonNegative(freightCharges, 'Freight charges');
  const pr = await PurchaseRequest.findById(prId);
  if (!pr) throw httpError(400, 'Purchase request not found');
  if (pr.status !== 'approved') throw httpError(400, 'Quotations can only be entered for approved purchase requests');

  if (Array.isArray(items) && items.length > 0) {
    let sum = 0;
    items.forEach((it) => {
      const baseAmt = Number(it.quantity || 0) * Number(it.rate || 0);
      const taxable = Math.max(0, baseAmt * (1 - Number(it.discountPercent || 0) / 100));
      const amt = taxable * (1 + Number(it.gstPercent || 0) / 100);
      it.amount = Math.round(amt * 100) / 100;
      sum += it.amount;
    });
    return Math.round((sum + Number(freightCharges || 0)) * 100) / 100;
  }
  const baseAmt = pr.quantity * Number(rate || 0);
  const taxable = Math.max(0, baseAmt * (1 - Number(discountPercent || 0) / 100));
  const withGst = taxable * (1 + Number(gstPercent || 0) / 100);
  return Math.round((withGst + Number(freightCharges || 0)) * 100) / 100;
};

const base = crud(Quotation, {
  populate,
  filterFields: ['purchaseRequest', 'vendor', 'status'],
  scope: scopes.quotations,
  beforeCreate: async (req, body) => {
    delete body.status; // Quotations always start as 'received'
    assertNonNegative(body.deliveryDays, 'Delivery days');
    assertValidId(body.vendor, 'vendor ID');
    const vendor = await Party.findOne({ _id: body.vendor, type: 'vendor' });
    if (!vendor) throw httpError(400, 'Select a valid Vendor record');
    body.totalAmount = await total(body.purchaseRequest, body.rate, body);
  },
  beforeUpdate: async (req, body, doc) => {
    if (doc.status !== 'received') throw httpError(400, 'Selected or rejected quotations cannot be edited.');
    delete body.status;
    assertNonNegative(body.deliveryDays, 'Delivery days');
    if (body.vendor) {
      assertValidId(body.vendor, 'vendor ID');
      const vendor = await Party.findOne({ _id: body.vendor, type: 'vendor' });
      if (!vendor) throw httpError(400, 'Select a valid Vendor record');
    }
    body.totalAmount = await total(
      body.purchaseRequest || doc.purchaseRequest,
      body.rate ?? doc.rate,
      {
        gstPercent: body.gstPercent ?? doc.gstPercent,
        discountPercent: body.discountPercent ?? doc.discountPercent,
        freightCharges: body.freightCharges ?? doc.freightCharges,
        items: body.items ?? doc.items,
      }
    );
  },
});
Object.assign(exports, base);

// Side-by-side vendor quotation comparison for a Purchase Request
exports.compare = asyncHandler(async (req, res) => {
  const prId = req.query.purchaseRequest;
  assertValidId(prId, 'purchase request ID');
  const prScope = await scopes.projectRecords(req);
  const pr = await PurchaseRequest.findOne({ ...prScope, _id: prId })
    .populate('project', 'name code')
    .populate('material', 'name unit');
  if (!pr) throw httpError(404, 'Purchase request not found');
  const quotes = await Quotation.find({ purchaseRequest: pr._id })
    .populate('vendor', 'name phone email gstin')
    .sort({ totalAmount: 1, deliveryDays: 1 });
  res.json({ data: { purchaseRequest: pr, quotations: quotes } });
});

// Pick this quotation -> create a draft Purchase Order, reject the competing quotes, mark the request as ordered
exports.createPO = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'quotation ID');
  const q = await Quotation.findOne({ ...(await scopes.quotations(req)), _id: req.params.id });
  if (!q) throw httpError(404, 'Quotation not found');
  if (q.status === 'rejected') throw httpError(400, 'A rejected quotation cannot be selected');
  if (!(Number(q.rate) > 0)) throw httpError(400, 'Quotation rate must be greater than zero');
  const pr = await PurchaseRequest.findById(q.purchaseRequest);
  if (!pr) throw httpError(400, 'Purchase request not found');
  if (pr.status !== 'approved') throw httpError(400, 'Purchase request must be approved and not already ordered');

  // Reserve the request atomically to prevent two quotations creating two POs.
  const reserved = await PurchaseRequest.findOneAndUpdate(
    { _id: pr._id, status: 'approved' },
    { $set: { status: 'ordered', approvedBy: req.user._id } },
    { new: true }
  );
  if (!reserved) throw httpError(409, 'Another user has already processed this purchase request. Refresh the page.');

  let po;
  try {
    po = await PurchaseOrder.create({
      code: await nextCode('PurchaseOrder', 'PO'),
      purchaseRequest: pr._id, project: pr.project, vendor: q.vendor, material: pr.material,
      quantity: pr.quantity, rate: q.rate,
      gstPercent: q.gstPercent || 0,
      discountPercent: q.discountPercent || 0,
      freightCharges: q.freightCharges || 0,
      items: Array.isArray(q.items) && q.items.length ? q.items : undefined,
      expectedDate: q.deliveryDays ? new Date(Date.now() + q.deliveryDays * 864e5) : pr.requiredBy,
      note: q.note || pr.note,
      status: 'draft', createdBy: req.user._id,
    });
    q.status = 'selected';
    await q.save();
    await Quotation.updateMany({ purchaseRequest: pr._id, _id: { $ne: q._id } }, { status: 'rejected' });
  } catch (err) {
    if (po) await PurchaseOrder.deleteOne({ _id: po._id });
    await PurchaseRequest.updateOne({ _id: pr._id, status: 'ordered' }, { $set: { status: 'approved' } });
    throw err;
  }
  await writeAudit(req, 'create', PurchaseOrder, po);
  await notifyModuleAction({ module: 'purchaseOrders', action: 'create', doc: po, actorId: req.user._id });
  res.status(201).json({ data: po, message: `Purchase order ${po.code} created` });
});
