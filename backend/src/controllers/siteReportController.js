const SiteReport = require('../models/SiteReport');
const Project = require('../models/Project');
const Material = require('../models/Material');
const crud = require('../utils/crudFactory');
const httpError = require('../utils/httpError');
const { moveStock } = require('../utils/inventory');
const scopes = require('../utils/scopes');
const { assertExists, assertNonNegative } = require('../utils/validators');

async function syncProjectProgress(projectId) {
  const latest = await SiteReport.findOne({ project: projectId, progressPercent: { $ne: null } }).sort({ date: -1, createdAt: -1 });
  const project = await Project.findById(projectId);
  if (!project) return;
  project.progress = latest ? latest.progressPercent : 0;
  if (latest && latest.progressPercent >= 100) project.status = 'completed';
  else if (project.status === 'planning' || project.status === 'completed') project.status = 'ongoing';
  await project.save();
}

module.exports = crud(SiteReport, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'material', select: 'name unit' }, { path: 'createdBy', select: 'name' }],
  searchFields: ['workCompleted', 'issues'],
  filterFields: ['project'],
  sort: { date: -1, createdAt: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    await assertExists(Project, body.project, 'project');
    assertNonNegative(body.workersPresent, 'Workers present');
    if (body.progressPercent !== undefined && body.progressPercent !== null && (Number(body.progressPercent) < 0 || Number(body.progressPercent) > 100)) {
      throw httpError(400, 'Progress percent must be between 0 and 100');
    }
    if (!body.material) { delete body.material; body.materialUsed = 0; return; }
    const m = await Material.findOne({ _id: body.material, isActive: { $ne: false } });
    if (!m) throw httpError(400, 'Select an active material');
    if (Number(body.materialUsed) > m.stock) throw httpError(400, `Only ${m.stock} ${m.unit} of ${m.name} available in stock`);
  },
  beforeUpdate: async (req, body) => {
    if (body.project) await assertExists(Project, body.project, 'project');
    assertNonNegative(body.workersPresent, 'Workers present');
    if (body.progressPercent !== undefined && body.progressPercent !== null && (Number(body.progressPercent) < 0 || Number(body.progressPercent) > 100)) {
      throw httpError(400, 'Progress percent must be between 0 and 100');
    }
    if (body.material !== undefined || body.materialUsed !== undefined) {
      throw httpError(400, 'Material consumption cannot be edited after a site report is created. Use a corrective Stock Movement to preserve the inventory ledger.');
    }
  },
  beforeDelete: async (req, doc) => {
    if (doc.material && doc.materialUsed > 0) {
      throw httpError(400, 'Cannot delete a site report after material was consumed. Create a corrective Stock Movement and retain the report for audit history.');
    }
  },
  afterCreate: async (doc, req) => {
    // material consumed on site -> stock goes down automatically
    if (doc.material && doc.materialUsed > 0) {
      try {
        await moveStock({ material: doc.material, project: doc.project, type: 'OUT', quantity: doc.materialUsed, reference: 'Site report', note: 'Consumed at site', userId: req.user._id });
      } catch (e) { await doc.deleteOne(); throw e; }
    }
    // keep project progress in sync with the latest site report
    if (doc.progressPercent != null) {
      try { await syncProjectProgress(doc.project); }
      catch (err) { console.error('Project progress sync failed:', err.message); }
    }
  },
  afterUpdate: async (doc) => { try { await syncProjectProgress(doc.project); } catch (err) { console.error('Project progress sync failed:', err.message); } },
  afterDelete: async (doc) => { try { await syncProjectProgress(doc.project); } catch (err) { console.error('Project progress sync failed:', err.message); } },
});
