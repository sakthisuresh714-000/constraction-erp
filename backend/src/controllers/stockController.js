const StockMovement = require('../models/StockMovement');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { moveStock } = require('../utils/inventory');
const scopes = require('../utils/scopes');
const { writeAudit } = require('../utils/audit');
const { notifyModuleAction } = require('../utils/notifications');

const populate = [{ path: 'material', select: 'name unit' }, { path: 'project', select: 'name code' }, { path: 'createdBy', select: 'name' }];
const base = crud(StockMovement, { populate, searchFields: ['reference', 'note'], filterFields: ['material', 'project', 'type'], sort: { date: -1, createdAt: -1 }, scope: scopes.projectRecords });

exports.list = base.list;
exports.getOne = base.getOne;

// Manual inward / outward entry. Stock is changed atomically in moveStock().
exports.create = asyncHandler(async (req, res) => {
  const { material, project, type, quantity, reference, note } = req.body;
  if (!material) throw httpError(400, 'Material is required');
  const allowed = await scopes.projectRecords(req);
  if (allowed.project?.$in) {
    if (!project || !allowed.project.$in.some((id) => String(id) === String(project))) throw httpError(403, 'Select one of your assigned projects for this stock movement');
  }
  const mv = await moveStock({ material, project: project || undefined, type, quantity, reference, note, userId: req.user._id });
  await mv.populate(populate);
  await writeAudit(req, 'create', StockMovement, mv);
  await notifyModuleAction({ module: 'stock', action: 'create', doc: mv, actorId: req.user._id });
  res.status(201).json({ data: mv });
});
