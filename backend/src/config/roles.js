/**
 * Role based access control matrix.
 * Permission letters: r = read, c = create, u = update, d = delete
 * super_admin always has everything.
 */
const MODULES = [
  'dashboard', 'projects', 'tasks', 'siteReports', 'employees', 'attendance',
  'materials', 'stock', 'purchaseRequests', 'quotations', 'purchaseOrders',
  'parties', 'transactions', 'quality', 'safety', 'equipment', 'documents',
  'boq', 'contractorBills',
  'reports', 'users', 'payroll', 'auditLogs',
];

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  owner: 'Owner',
  general_manager: 'General Manager',
  project_manager: 'Project Manager',
  site_engineer: 'Site Engineer',
  supervisor: 'Supervisor',
  store_manager: 'Store Manager',
  purchase_manager: 'Purchase Manager',
  hr_manager: 'HR Manager',
  accountant: 'Accountant',
  finance_manager: 'Finance Manager',
  contractor: 'Contractor',
  client: 'Client',
  auditor: 'Auditor',
  safety_officer: 'Safety Officer',
  quality_officer: 'Quality Officer',
  equipment_manager: 'Equipment Manager',
};
const ROLES = Object.keys(ROLE_LABELS);

const readAll = Object.fromEntries(MODULES.filter((m) => !['users', 'auditLogs'].includes(m)).map((m) => [m, 'r']));

const PERMISSIONS = {
  owner: { ...readAll, payroll: 'r' },
  auditor: { ...readAll, payroll: 'r' },
  general_manager: {
    projects: 'rcu', tasks: 'rcu', siteReports: 'r', employees: 'r', attendance: 'r', materials: 'r',
    stock: 'r', purchaseRequests: 'ru', quotations: 'r', purchaseOrders: 'ru', parties: 'rcu',
    transactions: 'r', quality: 'r', safety: 'r', equipment: 'r', documents: 'rc', boq: 'rcu', contractorBills: 'ru', reports: 'r',
  },
  project_manager: {
    projects: 'rcu', tasks: 'rcud', siteReports: 'r', employees: 'r', attendance: 'r', materials: 'r',
    stock: 'r', purchaseRequests: 'rcu', quotations: 'r', purchaseOrders: 'r', parties: 'r',
    quality: 'r', safety: 'r', equipment: 'r', documents: 'rcud', boq: 'rcu', contractorBills: 'rcu', reports: 'r',
  },
  site_engineer: {
    projects: 'r', tasks: 'ru', siteReports: 'rcu', materials: 'r', stock: 'r', purchaseRequests: 'rc',
    quality: 'rcu', safety: 'rc', equipment: 'r', documents: 'rc', boq: 'r',
  },
  supervisor: {
    projects: 'r', tasks: 'r', siteReports: 'rc', employees: 'r', attendance: 'rcu', materials: 'r',
    safety: 'rc',
  },
  store_manager: {
    projects: 'r', materials: 'rcu', stock: 'rc', purchaseOrders: 'ru', purchaseRequests: 'r', parties: 'r',
  },
  purchase_manager: {
    projects: 'r', materials: 'r', stock: 'r', purchaseRequests: 'rcu', quotations: 'rcud',
    purchaseOrders: 'rcud', parties: 'rcu', documents: 'rc', reports: 'r',
  },
  hr_manager: {
    projects: 'r', employees: 'rcud', attendance: 'rcud', reports: 'r', payroll: 'rc',
  },
  accountant: {
    projects: 'r', transactions: 'rcud', purchaseOrders: 'r', parties: 'r', employees: 'r', reports: 'r', payroll: 'ru', contractorBills: 'ru', boq: 'r',
  },
  finance_manager: {
    projects: 'r', transactions: 'rcud', purchaseOrders: 'ru', purchaseRequests: 'ru', parties: 'rcu',
    employees: 'r', reports: 'r', payroll: 'ru', contractorBills: 'rcud', boq: 'ru',
  },
  contractor: { projects: 'r', tasks: 'r', siteReports: 'r', documents: 'r', contractorBills: 'rc' },
  client: { projects: 'r', transactions: 'r', documents: 'r' }, // scoped to own projects in controllers
  safety_officer: {
    projects: 'r', safety: 'rcud', quality: 'r', siteReports: 'r', documents: 'r', equipment: 'r',
  },
  quality_officer: {
    projects: 'r', quality: 'rcud', safety: 'r', siteReports: 'r', documents: 'r',
  },
  equipment_manager: {
    projects: 'r', equipment: 'rcud', materials: 'r', stock: 'r',
  },
};

// Live permissions (loaded from MongoDB at startup, edited by Super Admin). PERMISSIONS above = factory defaults.
let runtime = {};
const setRuntime = (map) => { runtime = map; };
const updateRuntime = (role, perms) => { runtime = { ...runtime, [role]: perms }; };
const getRolePerms = (role) => runtime[role] || PERMISSIONS[role] || {};

const can = (role, module, action = 'r') => {
  if (role === 'super_admin') return true;
  if (module === 'dashboard') return true;
  if (module === 'auditLogs') return false;
  const p = getRolePerms(role)[module];
  return !!p && p.includes(action);
};

const permissionsFor = (role) =>
  Object.fromEntries(
    MODULES.map((m) => [
      m,
      role === 'super_admin'
        ? 'rcud'
        : m === 'dashboard'
          ? 'r'
          : m === 'auditLogs'
            ? ''
            : getRolePerms(role)[m] || '',
    ])
  );

// Modules the Super Admin can grant to other roles. "users" stays Super Admin only (prevents privilege escalation).
const EDITABLE_MODULES = MODULES.filter((m) => !['dashboard', 'users', 'auditLogs'].includes(m));

module.exports = {
  MODULES, EDITABLE_MODULES, ROLES, ROLE_LABELS, PERMISSIONS, can, permissionsFor,
  setRuntime, updateRuntime, getRolePerms,
};
