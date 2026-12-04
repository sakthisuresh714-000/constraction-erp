/**
 * One config object per module. The generic page (app/(app)/[module]/page.jsx) renders the table,
 * search, add/edit form, delete and row actions from this config -- so adding a new module is
 * just: backend model/controller/route + one entry here.
 *
 * field types: text | number | date | textarea | select | ref | checkbox | file | password | email
 * column types: text | money | date | badge | progress | bool | stock | number
 */
const status = (...o) => o;

export const ROLE_OPTIONS = [
  ['super_admin', 'Super Admin'], ['owner', 'Owner'], ['general_manager', 'General Manager'],
  ['project_manager', 'Project Manager'], ['site_engineer', 'Site Engineer'], ['supervisor', 'Supervisor'],
  ['store_manager', 'Store Manager'], ['purchase_manager', 'Purchase Manager'], ['hr_manager', 'HR Manager'],
  ['accountant', 'Accountant'], ['finance_manager', 'Finance Manager'], ['contractor', 'Contractor'],
  ['client', 'Client'], ['auditor', 'Auditor'], ['safety_officer', 'Safety Officer'],
  ['quality_officer', 'Quality Officer'], ['equipment_manager', 'Equipment Manager'],
].map(([value, label]) => ({ value, label }));

const projectRef = { name: 'project', label: 'Project', type: 'ref', ref: { endpoint: 'projects', label: 'name' } };

export const MODULES = {
  projects: {
    title: 'Projects', singular: 'Project', endpoint: 'projects', perm: 'projects',
    columns: [
      { key: 'code', label: 'Code' }, { key: 'name', label: 'Project' }, { key: 'location', label: 'Location' },
      { key: 'client.name', label: 'Client' }, { key: 'budget', label: 'Budget', type: 'money' },
      { key: 'spent', label: 'Spent', type: 'money' }, { key: 'progress', label: 'Progress', type: 'progress' },
      { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'name', label: 'Project name', required: true },
      { name: 'location', label: 'Location' },
      { name: 'client', label: 'Client', type: 'ref', ref: { endpoint: 'parties', query: { type: 'client' }, label: 'name', perm: 'parties' } },
      { name: 'projectManager', label: 'Project manager', type: 'ref', ref: { endpoint: 'users', query: { role: 'project_manager' }, label: 'name', perm: 'users' } },
      { name: 'clientUser', label: 'Client portal login', type: 'ref', ref: { endpoint: 'users', query: { role: 'client' }, label: 'name', perm: 'users' } },
      { name: 'budget', label: 'Budget (₹)', type: 'number' },
      { name: 'startDate', label: 'Start date', type: 'date' },
      { name: 'endDate', label: 'End date', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: status('planning', 'ongoing', 'on_hold', 'completed', 'cancelled'), default: 'planning' },
      { name: 'progress', label: 'Progress (%)', type: 'number' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },

  tasks: {
    title: 'Planning & Scheduling', singular: 'Task', endpoint: 'tasks', perm: 'tasks',
    columns: [
      { key: 'title', label: 'Task' }, { key: 'project.name', label: 'Project' }, { key: 'assignedTo.name', label: 'Assigned to' },
      { key: 'dueDate', label: 'Due', type: 'date' }, { key: 'priority', label: 'Priority', type: 'badge' },
      { key: 'progress', label: 'Progress', type: 'progress' }, { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'title', label: 'Task title', required: true, full: true },
      projectRef,
      { name: 'assignedTo', label: 'Assigned to', type: 'ref', ref: { endpoint: 'users', label: 'name', perm: 'users' } },
      { name: 'startDate', label: 'Start date', type: 'date' },
      { name: 'dueDate', label: 'Due date', type: 'date' },
      { name: 'priority', label: 'Priority', type: 'select', options: status('low', 'medium', 'high'), default: 'medium' },
      { name: 'status', label: 'Status', type: 'select', options: status('todo', 'in_progress', 'completed', 'delayed'), default: 'todo' },
      { name: 'progress', label: 'Progress (%)', type: 'number' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
    actions: [{ label: 'Complete', show: (r) => r.status !== 'completed', method: 'put', body: { status: 'completed' } }],
  },

  employees: {
    title: 'Employees & Labour', singular: 'Employee', endpoint: 'employees', perm: 'employees',
    columns: [
      { key: 'code', label: 'ID' }, { key: 'name', label: 'Name' }, { key: 'designation', label: 'Designation' },
      { key: 'type', label: 'Type', type: 'badge' }, { key: 'dailyWage', label: 'Daily wage', type: 'money' },
      { key: 'monthlySalary', label: 'Monthly salary', type: 'money' }, { key: 'project.name', label: 'Project' },
      { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'name', label: 'Full name', required: true },
      { name: 'phone', label: 'Phone' },
      { name: 'designation', label: 'Designation' },
      { name: 'department', label: 'Department' },
      { name: 'type', label: 'Type', type: 'select', options: status('staff', 'labour'), default: 'staff' },
      { name: 'status', label: 'Status', type: 'select', options: status('active', 'inactive', 'on_leave'), default: 'active' },
      { name: 'dailyWage', label: 'Daily wage (₹)', type: 'number' },
      { name: 'monthlySalary', label: 'Monthly salary (₹)', type: 'number' },
      projectRef,
      { name: 'joinDate', label: 'Join date', type: 'date' },
      { name: 'address', label: 'Address', type: 'textarea', full: true },
    ],
  },

  attendance: {
    title: 'Attendance', singular: 'Attendance', endpoint: 'attendance', perm: 'attendance',
    columns: [
      { key: 'date', label: 'Date', type: 'date' }, { key: 'employee.name', label: 'Employee' },
      { key: 'project.name', label: 'Project' }, { key: 'status', label: 'Status', type: 'badge' },
      { key: 'overtimeHours', label: 'OT hours', type: 'number' },
    ],
    fields: [
      { name: 'employee', label: 'Employee', type: 'ref', required: true, ref: { endpoint: 'employees', query: { status: 'active' }, label: 'name', perm: 'employees' } },
      { name: 'date', label: 'Date', type: 'date', required: true, today: true },
      projectRef,
      { name: 'status', label: 'Status', type: 'select', options: status('present', 'absent', 'half_day', 'leave'), default: 'present' },
      { name: 'overtimeHours', label: 'Overtime hours', type: 'number' },
    ],
  },

  payroll: {
    title: 'Payroll', singular: 'Payroll', endpoint: 'payroll', perm: 'payroll', noEdit: true, noDelete: true,
    columns: [
      { key: 'code', label: 'Payroll ID' }, { key: 'employee.name', label: 'Employee' },
      { key: 'employee.type', label: 'Type', type: 'badge' }, { key: 'month', label: 'Month' },
      { key: 'year', label: 'Year' }, { key: 'paidDays', label: 'Paid days', type: 'number' },
      { key: 'overtimeAmount', label: 'Overtime', type: 'money' }, { key: 'grossAmount', label: 'Gross pay', type: 'money' },
      { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'employee', label: 'Employee', type: 'ref', required: true, ref: { endpoint: 'employees', query: { status: 'active' }, label: 'name', perm: 'employees' } },
      { name: 'month', label: 'Payroll month', type: 'select', required: true, options: Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: new Date(2000, i, 1).toLocaleString('en', { month: 'long' }) })) },
      { name: 'year', label: 'Payroll year', type: 'number', required: true, default: new Date().getFullYear() },
    ],
    actions: [{ label: 'Mark Paid', method: 'patch', url: (r) => `/payroll/${r._id}/pay`, show: (r) => r.status !== 'paid', perm: 'payroll', act: 'u' }],
  },

  materials: {
    title: 'Materials & Inventory', singular: 'Material', endpoint: 'materials', perm: 'materials',
    columns: [
      { key: 'name', label: 'Material' }, { key: 'category', label: 'Category' }, { key: 'unit', label: 'Unit' },
      { key: 'stock', label: 'Stock', type: 'stock' }, { key: 'minStock', label: 'Min. stock', type: 'number' },
      { key: 'rate', label: 'Rate', type: 'money' }, { key: 'isActive', label: 'Active', type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Material name', required: true },
      { name: 'category', label: 'Category', type: 'select', options: status('Civil', 'Electrical', 'Plumbing', 'Finishing', 'Paint', 'General'), default: 'Civil' },
      { name: 'unit', label: 'Unit (bags, kg, nos ...)', default: 'nos' },
      { name: 'rate', label: 'Rate (₹)', type: 'number' },
      { name: 'stock', label: 'Opening stock', type: 'number', hideOnEdit: true },
      { name: 'minStock', label: 'Low-stock alert level', type: 'number' },
      { name: 'isActive', label: 'Material active', type: 'checkbox', default: true },
    ],
  },

  stock: {
    title: 'Stock Movement', singular: 'Stock entry', endpoint: 'stock', perm: 'stock', noEdit: true, noDelete: true,
    columns: [
      { key: 'date', label: 'Date', type: 'date' }, { key: 'material.name', label: 'Material' },
      { key: 'type', label: 'Type', type: 'badge' }, { key: 'quantity', label: 'Qty', type: 'number' },
      { key: 'project.name', label: 'Project' }, { key: 'reference', label: 'Reference' }, { key: 'createdBy.name', label: 'By' },
    ],
    fields: [
      { name: 'material', label: 'Material', type: 'ref', required: true, ref: { endpoint: 'materials', query: { isActive: true }, label: 'name', perm: 'materials' } },
      { name: 'type', label: 'Movement', type: 'select', options: status('IN', 'OUT'), default: 'IN', required: true },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true },
      projectRef,
      { name: 'reference', label: 'Reference / challan no.' },
      { name: 'note', label: 'Note', type: 'textarea', full: true },
    ],
  },

  'purchase-requests': {
    title: 'Purchase Requests', singular: 'Purchase request', endpoint: 'purchase-requests', perm: 'purchaseRequests',
    columns: [
      { key: 'code', label: 'PR no.' }, { key: 'project.name', label: 'Project' }, { key: 'material.name', label: 'Material' },
      { key: 'quantity', label: 'Qty', type: 'number' }, { key: 'requiredBy', label: 'Required by', type: 'date' },
      { key: 'createdBy.name', label: 'Requested by' }, { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { ...projectRef, required: true },
      { name: 'material', label: 'Material', type: 'ref', required: true, ref: { endpoint: 'materials', query: { isActive: true }, label: 'name', perm: 'materials' } },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true },
      { name: 'requiredBy', label: 'Required by', type: 'date' },
      { name: 'note', label: 'Note', type: 'textarea', full: true },
    ],
    actions: [
      { label: 'Approve', show: (r) => r.status === 'pending', method: 'put', body: { status: 'approved' } },
      { label: 'Reject', show: (r) => r.status === 'pending', method: 'put', body: { status: 'rejected' }, danger: true },
    ],
  },

  quotations: {
    title: 'Quotations', singular: 'Quotation', endpoint: 'quotations', perm: 'quotations',
    columns: [
      { key: 'purchaseRequest.code', label: 'PR no.' }, { key: 'purchaseRequest.material.name', label: 'Material' },
      { key: 'vendor.name', label: 'Vendor' }, { key: 'rate', label: 'Rate', type: 'money' },
      { key: 'totalAmount', label: 'Total', type: 'money' }, { key: 'deliveryDays', label: 'Delivery (days)', type: 'number' },
      { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'purchaseRequest', label: 'Purchase request', type: 'ref', required: true, ref: { endpoint: 'purchase-requests', query: { status: 'approved' }, label: 'code', perm: 'purchaseRequests' } },
      { name: 'vendor', label: 'Vendor', type: 'ref', required: true, ref: { endpoint: 'parties', query: { type: 'vendor' }, label: 'name', perm: 'parties' } },
      { name: 'rate', label: 'Rate per unit (₹)', type: 'number', required: true },
      { name: 'deliveryDays', label: 'Delivery in (days)', type: 'number' },
      { name: 'validTill', label: 'Valid till', type: 'date' },
      { name: 'note', label: 'Note', type: 'textarea', full: true },
    ],
    actions: [
      { label: 'Create PO', show: (r) => r.status !== 'rejected' && r.purchaseRequest?.status !== 'ordered', method: 'post', url: (r) => `/quotations/${r._id}/create-po`, perm: 'purchaseOrders', act: 'c' },
    ],
  },

  'purchase-orders': {
    title: 'Purchase Orders', singular: 'Purchase order', endpoint: 'purchase-orders', perm: 'purchaseOrders',
    columns: [
      { key: 'code', label: 'PO no.' }, { key: 'project.name', label: 'Project' }, { key: 'vendor.name', label: 'Vendor' },
      { key: 'material.name', label: 'Material' }, { key: 'quantity', label: 'Qty', type: 'number' },
      { key: 'receivedQty', label: 'Received', type: 'number' }, { key: 'amount', label: 'Amount', type: 'money' },
      { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { ...projectRef, required: true },
      { name: 'vendor', label: 'Vendor', type: 'ref', required: true, ref: { endpoint: 'parties', query: { type: 'vendor' }, label: 'name', perm: 'parties' } },
      { name: 'material', label: 'Material', type: 'ref', required: true, ref: { endpoint: 'materials', query: { isActive: true }, label: 'name', perm: 'materials' } },
      { name: 'quantity', label: 'Quantity', type: 'number', required: true },
      { name: 'rate', label: 'Rate (₹)', type: 'number', required: true },
      { name: 'expectedDate', label: 'Expected delivery', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: status('draft', 'approved', 'cancelled'), default: 'draft', hideOnCreate: true },
      { name: 'note', label: 'Note', type: 'textarea', full: true },
    ],
    actions: [
      { label: 'Approve', show: (r) => r.status === 'draft', method: 'put', body: { status: 'approved' } },
      { label: 'Receive goods', show: (r) => ['approved', 'partially_received'].includes(r.status), method: 'post', url: (r) => `/purchase-orders/${r._id}/receive`, prompt: 'Quantity received now', promptKey: 'quantity', promptDefault: (r) => r.quantity - r.receivedQty },
    ],
  },

  vendors: {
    title: 'Vendor Management', singular: 'Vendor', endpoint: 'parties', perm: 'parties', query: { type: 'vendor' }, defaults: { type: 'vendor' },
    columns: [
      { key: 'name', label: 'Vendor' }, { key: 'contactPerson', label: 'Contact person' }, { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email' }, { key: 'gstin', label: 'GSTIN' }, { key: 'address', label: 'Address' },
    ],
    fields: [
      { name: 'name', label: 'Vendor name', required: true }, { name: 'contactPerson', label: 'Contact person' },
      { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'gstin', label: 'GSTIN' },
      { name: 'address', label: 'Address', type: 'textarea', full: true },
    ],
  },

  clients: {
    title: 'Client Management', singular: 'Client', endpoint: 'parties', perm: 'parties', query: { type: 'client' }, defaults: { type: 'client' },
    columns: [
      { key: 'name', label: 'Client' }, { key: 'contactPerson', label: 'Contact person' }, { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email' }, { key: 'gstin', label: 'GSTIN' }, { key: 'address', label: 'Address' },
    ],
    fields: [
      { name: 'name', label: 'Client name', required: true }, { name: 'contactPerson', label: 'Contact person' },
      { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'gstin', label: 'GSTIN' },
      { name: 'address', label: 'Address', type: 'textarea', full: true },
    ],
  },

  transactions: {
    title: 'Finance & Accounts', singular: 'Transaction', endpoint: 'transactions', perm: 'transactions',
    columns: [
      { key: 'date', label: 'Date', type: 'date' }, { key: 'type', label: 'Type', type: 'badge' }, { key: 'category', label: 'Category' },
      { key: 'project.name', label: 'Project' }, { key: 'party.name', label: 'Party' }, { key: 'amount', label: 'Amount', type: 'money' },
      { key: 'paymentStatus', label: 'Payment', type: 'badge' }, { key: 'reference', label: 'Ref.' },
    ],
    fields: [
      { name: 'type', label: 'Type', type: 'select', options: status('income', 'expense'), default: 'expense', required: true },
      { name: 'category', label: 'Category', type: 'select', options: status('Client Payment', 'Material Purchase', 'Vendor Payment', 'Labour Wages', 'Salary', 'Petty Cash', 'Equipment', 'GST / Tax', 'Other'), default: 'Other' },
      { name: 'amount', label: 'Amount (₹)', type: 'number', required: true },
      { name: 'date', label: 'Date', type: 'date', today: true },
      projectRef,
      { name: 'party', label: 'Client / Vendor', type: 'ref', ref: { endpoint: 'parties', label: 'name', perm: 'parties' } },
      { name: 'paymentStatus', label: 'Payment status', type: 'select', options: status('paid', 'pending'), default: 'paid' },
      { name: 'reference', label: 'Reference / invoice no.' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
    actions: [{ label: 'Mark paid', show: (r) => r.paymentStatus === 'pending', method: 'put', body: { paymentStatus: 'paid' } }],
  },

  'site-reports': {
    title: 'Site Management', singular: 'Daily site report', endpoint: 'site-reports', perm: 'siteReports',
    columns: [
      { key: 'date', label: 'Date', type: 'date' }, { key: 'project.name', label: 'Project' }, { key: 'workCompleted', label: 'Work completed' },
      { key: 'workersPresent', label: 'Workers', type: 'number' }, { key: 'material.name', label: 'Material used' },
      { key: 'materialUsed', label: 'Qty', type: 'number' }, { key: 'progressPercent', label: 'Progress', type: 'progress' },
      { key: 'createdBy.name', label: 'Engineer' },
    ],
    fields: [
      { ...projectRef, required: true },
      { name: 'date', label: 'Date', type: 'date', today: true },
      { name: 'workCompleted', label: 'Work completed today', type: 'textarea', required: true, full: true },
      { name: 'workersPresent', label: 'Workers present', type: 'number' },
      { name: 'progressPercent', label: 'Overall progress (%)', type: 'number' },
      { name: 'material', label: 'Material consumed', type: 'ref', ref: { endpoint: 'materials', query: { isActive: true }, label: 'name', perm: 'materials' }, hideOnEdit: true },
      { name: 'materialUsed', label: 'Quantity consumed', type: 'number', hideOnEdit: true },
      { name: 'issues', label: 'Site issues', type: 'textarea', full: true },
    ],
  },

  quality: {
    title: 'Quality Management', singular: 'Quality record', endpoint: 'quality', perm: 'quality',
    columns: [
      { key: 'date', label: 'Date', type: 'date' }, { key: 'title', label: 'Title' }, { key: 'project.name', label: 'Project' },
      { key: 'type', label: 'Type', type: 'badge' }, { key: 'severity', label: 'Severity', type: 'badge' }, { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'title', label: 'Title', required: true, full: true }, { ...projectRef, required: true },
      { name: 'date', label: 'Date', type: 'date', today: true },
      { name: 'type', label: 'Type', type: 'select', options: status('inspection', 'defect'), default: 'inspection' },
      { name: 'severity', label: 'Severity', type: 'select', options: status('low', 'medium', 'high'), default: 'low' },
      { name: 'status', label: 'Status', type: 'select', options: status('open', 'in_review', 'resolved', 'approved'), default: 'open' },
      { name: 'remarks', label: 'Remarks', type: 'textarea', full: true },
    ],
    actions: [{ label: 'Resolve', show: (r) => ['open', 'in_review'].includes(r.status), method: 'put', body: { status: 'resolved' } }],
  },

  safety: {
    title: 'Safety Management', singular: 'Safety record', endpoint: 'safety', perm: 'safety',
    columns: [
      { key: 'date', label: 'Date', type: 'date' }, { key: 'title', label: 'Title' }, { key: 'project.name', label: 'Project' },
      { key: 'type', label: 'Type', type: 'badge' }, { key: 'severity', label: 'Severity', type: 'badge' }, { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'title', label: 'Title', required: true, full: true }, { ...projectRef, required: true },
      { name: 'date', label: 'Date', type: 'date', today: true },
      { name: 'type', label: 'Type', type: 'select', options: status('incident', 'checklist', 'equipment'), default: 'checklist' },
      { name: 'severity', label: 'Severity', type: 'select', options: status('low', 'medium', 'high'), default: 'low' },
      { name: 'status', label: 'Status', type: 'select', options: status('open', 'closed'), default: 'open' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
    actions: [{ label: 'Close', show: (r) => r.status === 'open', method: 'put', body: { status: 'closed' } }],
  },

  equipment: {
    title: 'Equipment', singular: 'Equipment', endpoint: 'equipment', perm: 'equipment',
    columns: [
      { key: 'code', label: 'Code' }, { key: 'name', label: 'Equipment' }, { key: 'type', label: 'Type' },
      { key: 'ownership', label: 'Ownership', type: 'badge' }, { key: 'project.name', label: 'Project' },
      { key: 'nextMaintenance', label: 'Next service', type: 'date' }, { key: 'status', label: 'Status', type: 'badge' },
    ],
    fields: [
      { name: 'name', label: 'Equipment name', required: true }, { name: 'type', label: 'Type (JCB, mixer ...)' },
      { name: 'ownership', label: 'Ownership', type: 'select', options: status('owned', 'rented'), default: 'owned' },
      { name: 'status', label: 'Status', type: 'select', options: status('available', 'in_use', 'maintenance', 'retired'), default: 'available' },
      projectRef,
      { name: 'lastMaintenance', label: 'Last maintenance', type: 'date' },
      { name: 'nextMaintenance', label: 'Next maintenance', type: 'date' },
    ],
  },

  documents: {
    title: 'Documents', singular: 'Document', endpoint: 'documents', perm: 'documents', download: true,
    columns: [
      { key: 'title', label: 'Title' }, { key: 'category', label: 'Category' }, { key: 'project.name', label: 'Project' },
      { key: 'originalName', label: 'File' }, { key: 'visibleToClient', label: 'Client can view', type: 'bool' },
      { key: 'uploadedBy.name', label: 'Uploaded by' }, { key: 'createdAt', label: 'Date', type: 'date' },
    ],
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'category', label: 'Category', type: 'select', options: status('Building plan', 'Drawing', 'Contract', 'Quotation', 'Invoice', 'Agreement', 'Approval', 'Other'), default: 'Other' },
      projectRef,
      { name: 'file', label: 'File (PDF, image, DWG, Excel, Word ... max 25 MB)', type: 'file', requiredOnCreate: true, full: true },
      { name: 'visibleToClient', label: 'Visible in client portal', type: 'checkbox' },
    ],
  },

  'audit-logs': {
    title: 'Audit Logs', singular: 'Audit log', endpoint: 'audit-logs', perm: 'auditLogs', noEdit: true, noDelete: true,
    columns: [
      { key: 'createdAt', label: 'Date & time', type: 'date' }, { key: 'actor.name', label: 'User' },
      { key: 'action', label: 'Action', type: 'badge' }, { key: 'module', label: 'Module' },
      { key: 'recordLabel', label: 'Record' }, { key: 'ip', label: 'IP address' },
    ],
    fields: [],
  },

  users: {
    title: 'Users', singular: 'User', endpoint: 'users', perm: 'users',
    columns: [
      { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'role', label: 'Role', type: 'badge' },
      { key: 'phone', label: 'Phone' }, { key: 'isActive', label: 'Active', type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'password', label: 'Password (leave blank to keep)', type: 'password', requiredOnCreate: true },
      { name: 'role', label: 'Role', type: 'select', options: ROLE_OPTIONS, default: 'site_engineer', required: true },
      { name: 'phone', label: 'Phone' },
      { name: 'assignedProjects', label: 'Assigned projects (multi-select)', type: 'multiref', ref: { endpoint: 'projects', label: 'name', perm: 'projects' }, full: true },
      { name: 'isActive', label: 'Account active', type: 'checkbox', default: true },
    ],
  },
};

// Reports page tabs
export const REPORTS = [
  { type: 'project-expenses', label: 'Project expenses', perm: 'transactions', dates: true },
  { type: 'profit-loss', label: 'Profit & loss', perm: 'transactions', dates: true },
  { type: 'pending-payments', label: 'Pending payments', perm: 'transactions' },
  { type: 'material-consumption', label: 'Material consumption', perm: 'stock', dates: true },
  { type: 'purchases', label: 'Purchases', perm: 'purchaseOrders', dates: true },
  { type: 'labour-cost', label: 'Labour cost', perm: 'employees', dates: true },
  { type: 'payroll-summary', label: 'Payroll summary', perm: 'payroll', dates: true },
  { type: 'attendance', label: 'Attendance', perm: 'attendance', dates: true },
];
