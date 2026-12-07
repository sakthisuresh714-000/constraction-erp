// Usage: npm run seed (only runs against an empty database; it never drops existing data)
require('dotenv').config();
const mongoose = require('mongoose');
require('./config/db');
const { ROLES, ROLE_LABELS } = require('./config/roles');
const User = require('./models/User');
const Party = require('./models/Party');
const Project = require('./models/Project');
const Task = require('./models/Task');
const Material = require('./models/Material');
const Employee = require('./models/Employee');
const Transaction = require('./models/Transaction');
const Counter = require('./models/Counter');
const RolePermission = require('./models/RolePermission');
const nextCode = require('./utils/nextCode');
const { moveStock } = require('./utils/inventory');

(async () => {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/construction_erp');
  const existingCounts = await Promise.all([
    User.countDocuments(), Project.countDocuments(), Party.countDocuments(), Task.countDocuments(),
    Material.countDocuments(), Employee.countDocuments(), Transaction.countDocuments(), Counter.countDocuments(),
    RolePermission.countDocuments(),
  ]);
  if (existingCounts.some((count) => count > 0)) {
    throw new Error('Seed aborted: database already contains application data. This seed script is non-destructive and will not wipe or overwrite existing records.');
  }
  console.log('Empty database confirmed; inserting demo data.');

  // One user per role. Super admin: admin@erp.com / Admin@123, others: <role>@erp.com / Pass@1234
  const users = {};
  for (const role of ROLES) {
    const isAdmin = role === 'super_admin';
    users[role] = await User.create({
      name: isAdmin ? 'Super Admin' : `${ROLE_LABELS[role]} User`,
      email: isAdmin ? 'admin@erp.com' : `${role}@erp.com`,
      password: isAdmin ? 'Admin@123' : 'Pass@1234',
      role,
    });
  }

  const client = await Party.create({ type: 'client', name: 'Sri Sai Developers', contactPerson: 'Ramesh', phone: '9876543210', email: 'ramesh@srisai.com', address: 'Madurai' });
  const vendors = await Party.insertMany([
    { type: 'vendor', name: 'Chola Cement Traders', phone: '9000000001', gstin: '33AAAAA0000A1Z5' },
    { type: 'vendor', name: 'Madurai Steel Corporation', phone: '9000000002' },
  ]);

  await Project.create({
    code: await nextCode('Project', 'PRJ'), name: 'Green Valley Apartments', location: 'Anna Nagar, Madurai',
    client: client._id, clientUser: users.client._id, projectManager: users.project_manager._id,
    budget: 10000000, startDate: new Date(), endDate: new Date(Date.now() + 365 * 864e5), status: 'ongoing', progress: 20,
    description: '4 floor apartment building', createdBy: users.super_admin._id,
  });
  const p = await Project.findOne();

  await Task.insertMany([
    { project: p._id, title: 'Foundation excavation', status: 'completed', progress: 100, priority: 'high', dueDate: new Date(Date.now() - 20 * 864e5), assignedTo: users.site_engineer._id },
    { project: p._id, title: 'Ground floor columns', status: 'in_progress', progress: 40, priority: 'high', dueDate: new Date(Date.now() + 10 * 864e5), assignedTo: users.site_engineer._id },
  ]);

  const materialSeeds = [
    { name: 'Cement', category: 'Civil', unit: 'bags', opening: 120, minStock: 200, rate: 420 },
    { name: 'Steel (TMT 12mm)', category: 'Civil', unit: 'kg', opening: 4000, minStock: 1000, rate: 68 },
    { name: 'River Sand', category: 'Civil', unit: 'tons', opening: 35, minStock: 10, rate: 1800 },
    { name: 'Bricks', category: 'Civil', unit: 'nos', opening: 9000, minStock: 3000, rate: 9 },
  ];
  for (const item of materialSeeds) {
    const material = await Material.create({ name: item.name, category: item.category, unit: item.unit, stock: 0, minStock: item.minStock, rate: item.rate });
    if (item.opening > 0) await moveStock({ material: material._id, type: 'IN', quantity: item.opening, reference: 'SEED-OPENING', note: 'Opening stock in demo seed', userId: users.super_admin._id });
  }

  const emp = [];
  for (const e of [
    { name: 'Karthik', designation: 'Site Engineer', department: 'Engineering', type: 'staff', monthlySalary: 35000 },
    { name: 'Murugan', designation: 'Mason', department: 'Civil', type: 'labour', dailyWage: 800 },
    { name: 'Selvi', designation: 'Helper', department: 'Civil', type: 'labour', dailyWage: 550 },
  ]) emp.push({ ...e, code: await nextCode('Employee', 'EMP'), project: p._id, status: 'active' });
  await Employee.insertMany(emp);

  const m = (back) => new Date(new Date().getFullYear(), new Date().getMonth() - back, 10);
  await Transaction.insertMany([
    { project: p._id, type: 'income', category: 'Client Payment', amount: 2500000, party: client._id, date: m(3), paymentStatus: 'paid' },
    { project: p._id, type: 'income', category: 'Client Payment', amount: 1500000, party: client._id, date: m(1), paymentStatus: 'paid' },
    { project: p._id, type: 'expense', category: 'Material Purchase', amount: 900000, party: vendors[0]._id, date: m(2), paymentStatus: 'paid' },
    { project: p._id, type: 'expense', category: 'Labour Wages', amount: 350000, date: m(1), paymentStatus: 'paid' },
    { project: p._id, type: 'expense', category: 'Material Purchase', amount: 420000, party: vendors[1]._id, date: m(0), paymentStatus: 'pending' },
  ]);

  console.log('\nSeed complete. Logins:');
  console.log('  Super Admin : admin@erp.com / Admin@123');
  console.log('  Other roles : <role>@erp.com / Pass@1234   e.g. project_manager@erp.com, accountant@erp.com, client@erp.com');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
