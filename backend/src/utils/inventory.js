const Material = require('../models/Material');
const StockMovement = require('../models/StockMovement');
const httpError = require('./httpError');
const { notifyUsers } = require('./notifications');

/**
 * The only supported stock mutation path. The balance is updated atomically and
 * the immutable movement row is written immediately afterwards. If the ledger
 * insert fails, the balance change is compensated before the error is returned.
 */
async function moveStock({ material, project, type, quantity, reference, note, userId }) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || !(qty > 0)) throw httpError(400, 'Quantity must be greater than 0');
  if (!['IN', 'OUT'].includes(type)) throw httpError(400, 'Type must be IN or OUT');

  const filter = { _id: material, isActive: { $ne: false } };
  if (type === 'OUT') filter.stock = { $gte: qty };
  const delta = type === 'IN' ? qty : -qty;
  const m = await Material.findOneAndUpdate(filter, { $inc: { stock: delta } }, { new: true });
  if (!m) {
    const exists = await Material.findById(material);
    throw httpError(400, exists ? `Insufficient stock. Available: ${exists.stock} ${exists.unit}` : 'Material not found');
  }

  try {
    const movement = await StockMovement.create({
      material, project, type, quantity: qty, reference, note, createdBy: userId,
    });
    if (type === 'OUT' && m.stock <= m.minStock) {
      try {
        await notifyUsers({ roles: ['store_manager', 'purchase_manager'], title: 'Low stock alert', message: `${m.name} is low: ${m.stock} ${m.unit} remaining.`, type: 'warning', href: '/materials', metadata: { materialId: String(m._id), stock: m.stock } });
      } catch (notificationError) {
        console.error('Low-stock notification failed:', notificationError.message);
      }
    }
    return movement;
  } catch (err) {
    // Best-effort compensation: do not leave a changed balance without a ledger row.
    await Material.updateOne({ _id: material }, { $inc: { stock: -delta } });
    throw err;
  }
}

module.exports = { moveStock };
