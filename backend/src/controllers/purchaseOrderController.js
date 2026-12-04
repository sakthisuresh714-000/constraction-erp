const PurchaseOrder = require('../models/PurchaseOrder');
const Transaction = require('../models/Transaction');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { moveStock } = require('../utils/inventory');
const scopes = require('../utils/scopes');
const PurchaseRequest = require('../models/PurchaseRequest');
const { notifyUsers } = require('../utils/notifications');
const Party = require('../models/Party');
const Material = require('../models/Material');
const { writeAudit } = require('../utils/audit');

const populate = [
  { path: 'project', select: 'name code' }, { path: 'vendor', select: 'name' }, { path: 'material', select: 'name unit' },
];

const base = crud(PurchaseOrder, {
  codePrefix: 'PO',
  populate,
  searchFields: ['code', 'note'],
  filterFields: ['project', 'vendor', 'status'],
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    delete body.status; delete body.receivedQty; delete body.amount;
    if (!(Number(body.rate) > 0)) throw httpError(400, 'Purchase rate must be greater than zero');
    if (!await Party.exists({ _id: body.vendor, type: 'vendor' })) throw httpError(400, 'Select a valid Vendor record');
    if (!await Material.exists({ _id: body.material, isActive: { $ne: false } })) throw httpError(400, 'Select an active material');
  },
  beforeUpdate: async (req, body, doc) => {
    if (body.rate !== undefined && !(Number(body.rate) > 0)) throw httpError(400, 'Purchase rate must be greater than zero');
    if (body.vendor && !await Party.exists({ _id: body.vendor, type: 'vendor' })) throw httpError(400, 'Select a valid Vendor record');
    if (body.material && !await Material.exists({ _id: body.material, isActive: { $ne: false } })) throw httpError(400, 'Select an active material');
    // Once any quantity is received, commercial terms are immutable.
    if (doc.receivedQty > 0) {
      delete body.quantity; delete body.rate; delete body.material; delete body.vendor; delete body.project;
    }
    if (body.status !== undefined) {
      const allowed = doc.status === 'draft' ? ['approved', 'cancelled'] : doc.status === 'approved' ? ['cancelled'] : [];
      if (!allowed.includes(body.status)) throw httpError(400, 'Purchase order status can only be changed through the approval or goods-received workflow.');
      if (body.status === 'cancelled' && doc.receivedQty > 0) throw httpError(400, 'A partially received purchase order cannot be cancelled.');
    }
    if (body.receivedQty !== undefined) delete body.receivedQty;
    if (body.amount !== undefined) delete body.amount;
  },
  beforeDelete: async (req, doc) => {
    if (doc.receivedQty > 0) throw httpError(400, 'Cannot delete a purchase order after goods were received');
  },
});
Object.assign(exports, base);

/**
 * GRN with reservation + compensation. A compare-and-set update reserves the
 * quantity first so two concurrent requests cannot receive the same balance.
 */
exports.receive = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findOne({ ...(await scopes.projectRecords(req)), _id: req.params.id });
  if (!po) throw httpError(404, 'Purchase order not found');
  if (!['approved', 'partially_received'].includes(po.status)) {
    throw httpError(400, 'Purchase order must be approved before receiving goods');
  }

  const oldReceived = Number(po.receivedQty || 0);
  const remaining = Number(po.quantity) - oldReceived;
  const qty = Number(req.body.quantity ?? remaining);
  if (!Number.isFinite(qty) || !(qty > 0) || qty > remaining) {
    throw httpError(400, `Quantity must be greater than 0 and no more than ${remaining}`);
  }

  const nextReceived = oldReceived + qty;
  const nextStatus = nextReceived >= Number(po.quantity) ? 'received' : 'partially_received';
  const reserved = await PurchaseOrder.findOneAndUpdate(
    { _id: po._id, receivedQty: oldReceived, status: { $in: ['approved', 'partially_received'] } },
    { $set: { receivedQty: nextReceived, status: nextStatus } },
    { new: true }
  );
  if (!reserved) throw httpError(409, 'This purchase order was updated by another user. Refresh and try again.');

  let movement = null;
  let transaction = null;
  try {
    // Create the payable first. If inventory posting fails, this is removed.
    transaction = await Transaction.create({
      project: po.project, type: 'expense', category: 'Material Purchase', amount: qty * po.rate,
      party: po.vendor, paymentStatus: 'pending', reference: `${po.code}-GRN-${nextReceived}`, sourceType: 'purchase_order', sourceId: po._id,
      description: `Goods received against ${po.code}`, createdBy: req.user._id,
    });
    movement = await moveStock({
      material: po.material, project: po.project, type: 'IN', quantity: qty,
      reference: po.code, note: `Goods received (${qty} of ${po.quantity})`, userId: req.user._id,
    });
  } catch (err) {
    // The stock helper compensates its balance if the ledger write fails.
    await PurchaseOrder.updateOne({ _id: po._id, receivedQty: nextReceived }, {
      $set: { receivedQty: oldReceived, status: po.status },
    });
    if (transaction) await Transaction.deleteOne({ _id: transaction._id });
    throw err;
  }

  const updatedPurchaseOrder = await PurchaseOrder.findById(po._id);
  await writeAudit(req, 'update', PurchaseOrder, updatedPurchaseOrder, po);
  if (po.purchaseRequest) {
    const request = await PurchaseRequest.findById(po.purchaseRequest).select('createdBy code');
    if (request?.createdBy) await notifyUsers({ userIds: [request.createdBy], title: 'Purchase goods received', message: `${po.code}: ${qty} units received.`, type: 'success', href: '/purchase-orders', metadata: { purchaseOrderId: String(po._id) } });
  }
  res.json({ data: await PurchaseOrder.findById(po._id).populate(populate), message: 'Goods received, stock and finance updated' });
});
