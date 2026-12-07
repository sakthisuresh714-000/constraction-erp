// Icon / placeholder / grouping rules for the full-page forms (pure logic, no JSX).
const MONEY = /(budget|rate|wage|salary|amount|price)/i;
const lc = (s) => String(s || '').toLowerCase();

export function iconKeyFor(f, moduleKey) {
  const n = f.name;
  if (/email/i.test(n)) return 'mail';
  if (/phone/i.test(n)) return 'phone';
  if (/password/i.test(n)) return 'lock';
  if (/gstin/i.test(n)) return 'landmark';
  if (/(address|location)/i.test(n)) return 'pin';
  if (MONEY.test(n)) return 'rupee';
  if (f.type === 'date') return 'calendar';
  if (/(progress|percent)/i.test(n)) return 'percent';
  if (/(description|note|remarks|issues|workCompleted)/i.test(n)) return 'text';
  if (n === 'project') return 'project';
  if (n === 'assignedProjects') return 'project';
  if (['client', 'vendor', 'party'].includes(n)) return 'building';
  if (/(manager|employee|assignedTo|clientUser|contactPerson)/i.test(n)) return 'user';
  if (n === 'material') return 'package';
  if (n === 'purchaseRequest') return 'text';
  if (/(designation|department)/i.test(n)) return 'briefcase';
  if (/(quantity|stock|materialUsed|workersPresent|deliveryDays|overtime|year|reference)/i.test(n)) return 'hash';
  if (/(status|type|category|severity|priority|role|ownership|unit|month)/i.test(n)) return 'tag';
  if (n === 'name') {
    if (moduleKey === 'projects') return 'project';
    if (moduleKey === 'materials') return 'package';
    if (moduleKey === 'equipment') return 'wrench';
    if (moduleKey === 'vendors' || moduleKey === 'clients') return 'building';
    return 'user';
  }
  return 'text';
}

export function placeholderFor(f) {
  if (f.type === 'email') return 'name@company.com';
  if (f.type === 'password') return 'Enter password';
  if (f.name === 'phone') return 'Enter phone number';
  if (f.name === 'gstin') return 'Enter GSTIN';
  if (f.type === 'textarea') return `Write ${lc(f.label)}…`;
  if (f.type === 'number') return MONEY.test(f.name) ? '0.00' : '0';
  return `Enter ${lc(f.label)}`;
}

const GROUPS = [
  { id: 'basic', title: 'Basic details', test: (f) => ['ref', 'multiref', 'select', 'email', 'password', 'text', undefined].includes(f.type) },
  { id: 'items', title: 'Line items & checklist', test: (f) => ['items', 'checklist'].includes(f.type) },
  { id: 'numbers', title: 'Quantity & amount', test: (f) => f.type === 'number' },
  { id: 'dates', title: 'Dates', test: (f) => f.type === 'date' },
  { id: 'notes', title: 'Description', test: (f) => f.type === 'textarea' },
  { id: 'extra', title: 'Attachment & options', test: (f) => ['file', 'checkbox'].includes(f.type) },
];

export function groupFields(fields) {
  const out = GROUPS.map((g) => ({ id: g.id, title: g.title, fields: [] }));
  fields.forEach((f) => {
    const i = GROUPS.findIndex((g) => g.test(f));
    out[i === -1 ? 0 : i].fields.push(f);
  });
  return out.filter((g) => g.fields.length);
}
