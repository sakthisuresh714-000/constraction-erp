// Sidebar structure. Every item is only shown when the role has READ permission on `perm`.
export const NAV = [
  { group: 'Overview', items: [
    { label: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard', perm: 'dashboard' },
    { label: 'Approvals Center', href: '/approvals', icon: 'CheckSquare', perm: 'dashboard' },
  ] },
  { group: 'Project Management', items: [
    { label: 'Projects', href: '/projects', icon: 'FolderKanban', perm: 'projects' },
    { label: 'BOQ & Estimation', href: '/boq', icon: 'Calculator', perm: 'boq' },
    { label: 'Planning & Scheduling', href: '/tasks', icon: 'CalendarRange', perm: 'tasks' },
  ] },
  { group: 'Workforce', items: [
    { label: 'Employees & Labour', href: '/employees', icon: 'Users', perm: 'employees' },
    { label: 'Contractors', href: '/contractors', icon: 'UserCheck', perm: 'parties' },
    { label: 'Attendance', href: '/attendance', icon: 'CalendarCheck', perm: 'attendance' },
    { label: 'Payroll', href: '/payroll', icon: 'WalletCards', perm: 'payroll' },
  ] },
  { group: 'Materials & Procurement', items: [
    { label: 'Materials', href: '/materials', icon: 'Boxes', perm: 'materials' },
    { label: 'Stock Movement', href: '/stock', icon: 'ArrowLeftRight', perm: 'stock' },
    { label: 'Purchase Requests', href: '/purchase-requests', icon: 'ClipboardList', perm: 'purchaseRequests' },
    { label: 'Quotations', href: '/quotations', icon: 'FileText', perm: 'quotations' },
    { label: 'Purchase Orders', href: '/purchase-orders', icon: 'ShoppingCart', perm: 'purchaseOrders' },
    { label: 'Vendors', href: '/vendors', icon: 'Truck', perm: 'parties' },
  ] },
  { group: 'Finance', items: [
    { label: 'Finance & Accounts', href: '/transactions', icon: 'Wallet', perm: 'transactions' },
    { label: 'Contractor Billing', href: '/contractor-bills', icon: 'Receipt', perm: 'contractorBills' },
    { label: 'Clients', href: '/clients', icon: 'Handshake', perm: 'parties' },
  ] },
  { group: 'Operations', items: [
    { label: 'Site Management', href: '/site-reports', icon: 'HardHat', perm: 'siteReports' },
    { label: 'Quality', href: '/quality', icon: 'ClipboardCheck', perm: 'quality' },
    { label: 'Safety', href: '/safety', icon: 'ShieldCheck', perm: 'safety' },
    { label: 'Equipment', href: '/equipment', icon: 'Wrench', perm: 'equipment' },
    { label: 'Documents', href: '/documents', icon: 'FolderOpen', perm: 'documents' },
  ] },
  { group: 'Reports', items: [{ label: 'Reports & Analytics', href: '/reports', icon: 'BarChart3', perm: 'reports' }] },
  { group: 'Administration', items: [{ label: 'Users', href: '/users', icon: 'UserCog', perm: 'users' },
    { label: 'Roles & Permissions', href: '/roles', icon: 'KeyRound', perm: 'users' },
    { label: 'Audit Logs', href: '/audit-logs', icon: 'History', perm: 'auditLogs' },
  ] },
];
