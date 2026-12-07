const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const Project = require('../models/Project');
const AuditLog = require('../models/AuditLog');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const scopes = require('../utils/scopes');
const { notifyUsers } = require('../utils/notifications');
const { assertValidId, safeString } = require('../utils/sanitize');

const POPULATE = [
  { path: 'employee', select: 'name code type designation dailyWage' },
  { path: 'project', select: 'name code location' },
  { path: 'approvedBy', select: 'name' },
];
const STATUSES = ['present', 'absent', 'half_day', 'leave'];
const APPROVER_ROLES = ['super_admin', 'hr_manager']; // who can verify / approve
const AUTO_APPROVE_ROLES = ['super_admin', 'hr_manager'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "YYYY-MM-DD" -> local midnight (same convention the rest of the ERP uses)
const dayStart = (v) => {
  if (v instanceof Date) { const d = new Date(v); d.setHours(0, 0, 0, 0); return d; }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(v);
  if (Number.isNaN(d.getTime())) throw httpError(400, 'A valid attendance date is required');
  d.setHours(0, 0, 0, 0);
  return d;
};
const nextDay = (d) => { const n = new Date(d); n.setDate(n.getDate() + 1); return n; };

const cleanTime = (v, label) => {
  if (v === undefined || v === null || v === '') return undefined;
  if (!TIME_RE.test(String(v))) throw httpError(400, `${label} must be in HH:mm format`);
  return String(v);
};
const cleanOT = (v) => {
  const n = Number(v || 0);
  if (!Number.isFinite(n) || n < 0) throw httpError(400, 'Overtime hours cannot be negative');
  return n;
};
const approvedAndLocked = (req, doc) => doc.approvalStatus === 'approved' && !APPROVER_ROLES.includes(req.user.role);

// Restricts a project filter to the projects this role may see. Returns undefined = no restriction.
const allowedProjects = async (req) => {
  const s = await scopes.projectRecords(req);
  return s.project && Array.isArray(s.project.$in) ? s.project.$in.map(String) : undefined;
};

/** Project + date filter shared by list / summary / roster. */
const buildFilter = async (req, { date, from, to, project, status, approvalStatus } = {}) => {
  const q = {};
  const allowed = await allowedProjects(req);
  const projectStr = safeString(project);
  const statusStr = safeString(status);
  const approvalStr = safeString(approvalStatus);
  if (projectStr && projectStr !== 'office') {
    assertValidId(projectStr, 'project ID');
    if (allowed && !allowed.includes(projectStr)) q.project = { $in: [] };
    else q.project = projectStr;
  } else if (projectStr === 'office') {
    q.project = allowed ? { $in: [] } : null;
  } else if (allowed) {
    q.project = { $in: allowed };
  }
  if (date) { const d = dayStart(date); q.date = { $gte: d, $lt: nextDay(d) }; }
  else if (from || to) {
    q.date = {};
    if (from) q.date.$gte = dayStart(from);
    if (to) q.date.$lt = nextDay(dayStart(to));
  }
  if (statusStr && STATUSES.includes(statusStr)) q.status = statusStr;
  if (approvalStr && ['pending', 'approved', 'rejected'].includes(approvalStr)) q.approvalStatus = approvalStr;
  return q;
};

const base = crud(Attendance, {
  populate: POPULATE,
  filterFields: ['employee', 'project', 'status'],
  sort: { date: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    body.date = dayStart(body.date);
    body.overtimeHours = cleanOT(body.overtimeHours);
    body.checkIn = cleanTime(body.checkIn, 'Check-in');
    body.checkOut = cleanTime(body.checkOut, 'Check-out');
    if (body.checkIn && body.checkOut && body.checkOut <= body.checkIn) throw httpError(400, 'Check-out must be after check-in');
    const employee = await Employee.findById(body.employee).select('status');
    if (!employee || employee.status !== 'active') throw httpError(400, 'Select an active employee');
    if (await Attendance.exists({ employee: body.employee, date: body.date })) throw httpError(409, 'Attendance already exists for this employee on this date');
    if (body.project && !body.site) {
      const p = await Project.findById(body.project).select('location');
      if (p?.location) body.site = p.location;
    }
    delete body.approvalStatus; delete body.approvedBy; delete body.approvedAt;
    if (AUTO_APPROVE_ROLES.includes(req.user.role)) {
      body.approvalStatus = 'approved'; body.approvedBy = req.user._id; body.approvedAt = new Date();
    } else body.approvalStatus = 'pending';
  },
  beforeUpdate: async (req, body, doc) => {
    if (approvedAndLocked(req, doc)) throw httpError(403, 'This attendance is already approved by HR and can no longer be edited');
    delete body.approvalStatus; delete body.approvedBy; delete body.approvedAt;
    const date = body.date !== undefined ? dayStart(body.date) : dayStart(doc.date);
    if (body.date !== undefined) body.date = date;
    const employeeId = body.employee || doc.employee;
    if (body.employee !== undefined) {
      const employee = await Employee.findById(employeeId).select('status');
      if (!employee || employee.status !== 'active') throw httpError(400, 'Select an active employee');
    }
    if (body.date !== undefined || body.employee !== undefined) {
      if (await Attendance.exists({ employee: employeeId, date, _id: { $ne: doc._id } })) throw httpError(409, 'Attendance already exists for this employee on this date');
    }
    if (body.overtimeHours !== undefined) body.overtimeHours = cleanOT(body.overtimeHours);
    if (body.checkIn !== undefined) body.checkIn = body.checkIn === null || body.checkIn === '' ? undefined : cleanTime(body.checkIn, 'Check-in');
    if (body.checkOut !== undefined) body.checkOut = body.checkOut === null || body.checkOut === '' ? undefined : cleanTime(body.checkOut, 'Check-out');
    const inT = body.checkIn !== undefined ? body.checkIn : doc.checkIn;
    const outT = body.checkOut !== undefined ? body.checkOut : doc.checkOut;
    if (inT && outT && outT <= inT) throw httpError(400, 'Check-out must be after check-in');
    // any edit sends the record back for verification (HR/Admin edits stay approved)
    if (AUTO_APPROVE_ROLES.includes(req.user.role)) { body.approvalStatus = 'approved'; body.approvedBy = req.user._id; body.approvedAt = new Date(); }
    else { body.approvalStatus = 'pending'; body.approvedBy = undefined; body.approvedAt = undefined; }
  },
  beforeDelete: async (req, doc) => {
    if (approvedAndLocked(req, doc)) throw httpError(403, 'Approved attendance cannot be deleted');
  },
});

/** GET /attendance  – filtered, paged register (date range, project, status, approval, employee search). */
const list = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(500, parseInt(req.query.limit, 10) || 100);
  const q = await buildFilter(req, req.query);
  const employeeId = safeString(req.query.employee);
  if (employeeId) {
    assertValidId(employeeId, 'employee ID');
    q.employee = employeeId;
  }
  const search = safeString(req.query.search);
  if (search) {
    const ids = await Employee.find({ $or: [{ name: { $regex: esc(search), $options: 'i' } }, { code: { $regex: esc(search), $options: 'i' } }] }).select('_id');
    q.employee = { $in: ids.map((e) => e._id) };
  }
  const [docs, total] = await Promise.all([
    Attendance.find(q).populate(POPULATE).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Attendance.countDocuments(q),
  ]);
  res.json({ data: docs.map((d) => d.toJSON()), total, page, limit });
});

/** GET /attendance/summary?date=&project=  – dashboard cards. */
const summary = asyncHandler(async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const q = await buildFilter(req, { date, project: req.query.project });
  const empQ = { status: 'active' };
  if (q.project !== undefined) empQ.project = q.project;
  const [totalWorkers, rows] = await Promise.all([
    Employee.countDocuments(empQ),
    Attendance.find(q).select('status overtimeHours approvalStatus'),
  ]);
  const count = (s) => rows.filter((r) => r.status === s).length;
  const marked = rows.length;
  res.json({
    data: {
      date, totalWorkers, present: count('present'), halfDay: count('half_day'), absent: count('absent'), onLeave: count('leave'),
      marked, notMarked: Math.max(0, totalWorkers - marked),
      pendingApproval: rows.filter((r) => r.approvalStatus === 'pending').length,
      overtimeHours: rows.reduce((s, r) => s + Number(r.overtimeHours || 0), 0),
    },
  });
});

/** GET /attendance/roster?date=&project=<id|office>  – workers of a project with any attendance already marked that day. */
const roster = asyncHandler(async (req, res) => {
  const { project } = req.query;
  if (!project) throw httpError(400, 'Select a project / site');
  const date = dayStart(req.query.date || new Date());
  const allowed = await allowedProjects(req);
  if (project === 'office' ? !!allowed : allowed && !allowed.includes(String(project))) throw httpError(403, 'You are not assigned to this project');
  const empQ = { status: 'active', project: project === 'office' ? null : project };
  const employees = await Employee.find(empQ).select('name code type designation dailyWage').sort({ name: 1 });
  const existing = await Attendance.find({ employee: { $in: employees.map((e) => e._id) }, date: { $gte: date, $lt: nextDay(date) } });
  const byEmp = new Map(existing.map((a) => [String(a.employee), a]));
  res.json({
    data: employees.map((e) => {
      const a = byEmp.get(String(e._id));
      return {
        employee: e.toJSON(),
        attendance: a ? a.toJSON() : null,
        locked: !!a && approvedAndLocked(req, a),
      };
    }),
  });
});

/** POST /attendance/bulk  { date, project, site?, records:[{employee,status,checkIn,checkOut,overtimeHours,remarks}] } */
const bulk = asyncHandler(async (req, res) => {
  const { project, records } = req.body;
  if (!project) throw httpError(400, 'Select a project / site');
  if (!Array.isArray(records) || !records.length) throw httpError(400, 'No workers to save');
  if (records.length > 500) throw httpError(400, 'Too many records in one request (max 500)');
  const date = dayStart(req.body.date);
  const allowed = await allowedProjects(req);
  const isOffice = project === 'office';
  if (isOffice ? !!allowed : allowed && !allowed.includes(String(project))) throw httpError(403, 'You are not assigned to this project');

  let site = req.body.site;
  if (!isOffice && !site) site = (await Project.findById(project).select('location'))?.location;
  const employees = await Employee.find({ _id: { $in: records.map((r) => r.employee) }, status: 'active', project: isOffice ? null : project }).select('_id');
  const valid = new Set(employees.map((e) => String(e._id)));
  const auto = AUTO_APPROVE_ROLES.includes(req.user.role);

  let created = 0, updated = 0;
  const skipped = [];
  for (const r of records) {
    const id = String(r.employee || '');
    if (!valid.has(id)) { skipped.push({ employee: id, reason: 'Not an active worker of this project' }); continue; }
    if (!STATUSES.includes(r.status)) { skipped.push({ employee: id, reason: 'Invalid status' }); continue; }
    const present = ['present', 'half_day'].includes(r.status);
    let fields;
    try {
      fields = {
        status: r.status,
        checkIn: present ? cleanTime(r.checkIn, 'Check-in') : undefined,
        checkOut: present ? cleanTime(r.checkOut, 'Check-out') : undefined,
        overtimeHours: present ? cleanOT(r.overtimeHours) : 0,
        remarks: r.remarks ? String(r.remarks).slice(0, 300) : undefined,
        site: site || undefined,
        project: isOffice ? undefined : project,
        approvalStatus: auto ? 'approved' : 'pending',
        approvedBy: auto ? req.user._id : undefined,
        approvedAt: auto ? new Date() : undefined,
      };
    } catch (validationErr) {
      skipped.push({ employee: id, reason: validationErr.message });
      continue;
    }
    if (fields.checkIn && fields.checkOut && fields.checkOut <= fields.checkIn) { skipped.push({ employee: id, reason: 'Check-out must be after check-in' }); continue; }
    const current = await Attendance.findOne({ employee: id, date });
    if (current) {
      if (approvedAndLocked(req, current)) { skipped.push({ employee: id, reason: 'Already approved by HR' }); continue; }
      current.set(fields);
      await current.save();
      updated += 1;
    } else {
      await Attendance.create({ ...fields, employee: id, date, createdBy: req.user._id });
      created += 1;
    }
  }
  if (created || updated) {
    await AuditLog.create({
      actor: req.user._id, action: created ? 'create' : 'update', module: 'attendance', recordId: `bulk-${date.toISOString().slice(0, 10)}`,
      recordLabel: `Bulk attendance ${date.toISOString().slice(0, 10)}: ${created} new, ${updated} updated`, changes: {}, ip: req.ip,
    }).catch((e) => console.error('Audit log write failed:', e.message));
  }
  // Supervisor submitted a site -> tell HR it is waiting for verification
  if ((created || updated) && !auto) {
    const projectName = isOffice ? 'Office / HQ' : (await Project.findById(project).select('name'))?.name || 'a project';
    const day = date.toISOString().slice(0, 10);
    await notifyUsers({
      roles: ['hr_manager'], title: 'Attendance waiting for verification',
      message: `${req.user.name || 'A supervisor'} submitted attendance for ${projectName} on ${day} (${created + updated} workers). Please verify and approve.`,
      type: 'warning', href: '/attendance', metadata: { module: 'attendance', project: String(project), date: day },
    });
  }
  res.status(created || updated ? 201 : 200).json({
    message: `Attendance saved: ${created} new, ${updated} updated${skipped.length ? `, ${skipped.length} skipped` : ''}`,
    data: { created, updated, skipped },
  });
});

/** POST /attendance/approve  { ids:[], status:'approved'|'rejected' } – HR / Admin verification. */
const approve = asyncHandler(async (req, res) => {
  if (!APPROVER_ROLES.includes(req.user.role)) throw httpError(403, 'Only HR or Admin can verify attendance');
  const { ids, status = 'approved' } = req.body;
  if (!['approved', 'rejected'].includes(status)) throw httpError(400, 'Invalid status');
  if (!Array.isArray(ids) || !ids.length) throw httpError(400, 'Select at least one attendance record');
  ids.forEach((id) => assertValidId(id, 'attendance ID'));
  const targets = await Attendance.find({ _id: { $in: ids } }).select('createdBy date project');
  const r = await Attendance.updateMany(
    { _id: { $in: ids } },
    { $set: { approvalStatus: status, approvedBy: req.user._id, approvedAt: new Date() } },
  );
  // Tell the supervisors who marked these records what HR decided
  const markers = [...new Set(targets.map((t) => String(t.createdBy || '')).filter((id) => id && id !== String(req.user._id)))];
  if (markers.length && r.modifiedCount) {
    const days = [...new Set(targets.map((t) => new Date(t.date).toISOString().slice(0, 10)))].sort();
    await notifyUsers({
      userIds: markers, title: `Attendance ${status}`,
      message: `${r.modifiedCount} attendance record(s) (${days.length > 1 ? `${days[0]} to ${days[days.length - 1]}` : days[0]}) were ${status} by HR.`,
      type: status === 'approved' ? 'success' : 'danger', href: '/attendance', metadata: { module: 'attendance', status },
    });
  }
  res.json({ message: `${r.modifiedCount} record(s) ${status}`, data: { modified: r.modifiedCount } });
});

module.exports = { ...base, list, summary, roster, bulk, approve };
