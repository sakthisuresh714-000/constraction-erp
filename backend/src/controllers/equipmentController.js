const Equipment = require('../models/Equipment');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const { notifyUsers } = require('../utils/notifications');
module.exports = crud(Equipment, {
  codePrefix: 'EQP',
  populate: [{ path: 'project', select: 'name code' }],
  searchFields: ['name', 'code', 'type'],
  filterFields: ['status', 'project'],
  scope: scopes.projectRecords,
  afterCreate: async (doc) => {
    if (doc.nextMaintenance) await notifyUsers({ roles: ['equipment_manager', 'general_manager'], title: 'Equipment maintenance scheduled', message: `${doc.name} maintenance date: ${new Date(doc.nextMaintenance).toLocaleDateString()}.`, type: 'info', href: '/equipment', metadata: { equipmentId: String(doc._id) } });
  },
  afterUpdate: async (doc) => {
    if (doc.nextMaintenance) await notifyUsers({ roles: ['equipment_manager', 'general_manager'], title: 'Equipment maintenance updated', message: `${doc.name} maintenance date: ${new Date(doc.nextMaintenance).toLocaleDateString()}.`, type: 'info', href: '/equipment', metadata: { equipmentId: String(doc._id) } });
  },
});
