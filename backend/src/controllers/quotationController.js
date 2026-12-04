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

const populate = [
  { path: 'vendor', select: 'name' },
  { path: 'purchaseRequest', select: 'code quantity project material', populate: { path: 'material', select: 'name unit' } },
];

const total = async (prId, rate) => {
  if (!Number.isFinite(Number(rate)) || Number(rate) <= 0) throw httpError(400, 'Quotation rate must be greater than zero');
  const pr = await PurchaseRequest.findById(prId);
  if (!pr) throw httpError(400, 'Purchase request not found');
  if (pr.status !== 'approved') throw httpError(400, 'Quotations can only be entered for approved purchase requests');
  return pr.quantity * Number(rate || 0);
};

const base = crud(Quotation, {
  populate,
  filterFields: ['purchaseRequest', 'vendor', 'status'],
  scope: scopes.quotations,
  beforeCreate: async (req, body) => {
    const vendor = await Party.findOne({ _id: body.vendor, type: 'vendor' });
    if (!vendor) throw httpError(400, 'Select a valid Vendor record');
    body.totalAmount = await total(body.purchaseRequest, body.rate);
  },
  beforeUpdate: async (req, body, doc) => {
    if (doc.status !== 'received') throw httpError(400, 'Selected or rejected quotations cannot be edited.');
    delete body.status;
    if (body.vendor) { const vendor = await Party.findOne({ _id: body.vendor, type: 'vendor' }); if (!vendor) throw httpError(400, 'Select a valid Vendor record'); }
    body.totalAmount = await total(body.purchaseRequest || doc.purchaseRequest, body.rate ?? doc.rate);
  },
});
Object.assign(exports, base);

// Pick this quotation -> create a draft Purchase Order, reject the competing quotes, mark the request as ordered
exports.createPO = asyncHandler(async (req, res) => {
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
      quantity: pr.quantity, rate: q.rate, status: 'draft', createdBy: req.user._id,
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
