'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Eye, Layers, Pencil, Plus, Search, Trash2, UserCheck, UserX, Users, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import Badge from '@/components/Badge';
import ConfirmDialog from '@/components/ConfirmDialog';

/* ───────── Attendance module: navy + gold ───────── */
const NAVY = '#0A2142';
const GOLD = '#D9AF35';
const GOLD_GRADIENT = 'linear-gradient(180deg,#F0D272 0%,#D4A426 100%)';

const STATUS_OPTIONS = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'half_day', label: 'Half Day' },
  { value: 'leave', label: 'Leave' },
];
const HR_ROLES = ['super_admin', 'hr_manager'];

const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function GoldButton({ children, className = '', ...props }) {
  return (
    <button {...props} style={{ background: GOLD_GRADIENT }}
      className={`inline-flex items-center justify-center gap-2 rounded-[11px] border border-[#F3DC8D]/80 px-4 py-2.5 text-sm font-semibold text-[#071730] shadow-[inset_0_1px_0_rgba(255,255,255,.45),0_4px_14px_-4px_rgba(166,123,20,.45)] transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 ${className}`}>
      {children}
    </button>
  );
}

function NavyButton({ children, className = '', ...props }) {
  return (
    <button {...props}
      className={`btn-primary ${className}`}>
      {children}
    </button>
  );
}

function StatBox({ icon: Icon, label, value, sub }) {
  return (
    <div className="card group relative flex items-center gap-4 overflow-hidden border-t-[3px] border-t-[#D9AF35] p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-18px_rgba(6,13,26,0.28)]">
      <span className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[#D9AF35]/10 blur-xl" />
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#14305B] to-[#060D1A] text-[#F6E3A1] ring-1 ring-[#D9AF35]/40 shadow-sm"><Icon size={22} /></div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="font-display mt-0.5 text-3xl font-extrabold leading-tight text-[#0B1B36] tabular-nums">{value ?? '—'}</p>
        {sub && <p className="mt-0.5 text-xs font-medium text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}

function Overlay({ children, onClose, wide }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-10"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`card animate-modal w-full ${wide ? 'max-w-4xl' : 'max-w-2xl'} overflow-hidden border-[#D9AF35]/30 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.75)]`}>
        {children}
      </div>
    </div>
  );
}

function ModalHead({ title, sub, onClose }) {
  return (
    <div className="relative flex items-start justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] px-6 py-5 text-white">
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D9AF35]" />
      <div>
        <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-[#B8C6DC]">{sub}</p>}
      </div>
      <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] transition hover:bg-white/20" aria-label="Close"><X size={18} /></button>
    </div>
  );
}

/* ───────── Page ───────── */
export default function AttendancePage() {
  const { can, user } = useAuth();
  const isHR = HR_ROLES.includes(user?.role);

  const [date, setDate] = useState(localDate());
  const [project, setProject] = useState('');
  const [projects, setProjects] = useState([]);
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ from: localDate(), to: localDate(), status: '', approvalStatus: '', search: '' });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [entry, setEntry] = useState(null); // {} | { record }
  const [view, setView] = useState(null);

  const notify = (msg, type = 'ok') => { setToast({ msg, type }); setTimeout(() => setToast(null), 4500); };

  useEffect(() => {
    if (!can('projects', 'r')) return;
    api.get('/projects', { params: { limit: 500 } }).then((r) => setProjects(r.data.data)).catch(() => setProjects([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSummary = useCallback(async () => {
    try {
      const r = await api.get('/attendance/summary', { params: { date, project: project || undefined } });
      setSummary(r.data.data);
    } catch { setSummary(null); }
  }, [date, project]);

  const loadRows = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get('/attendance', {
        params: {
          from: filters.from || undefined, to: filters.to || undefined, project: project || undefined,
          status: filters.status || undefined, approvalStatus: filters.approvalStatus || undefined,
          search: filters.search || undefined, page, limit: perPage,
        },
      });
      setRows(r.data.data || []);
      setTotal(r.data.total ?? (r.data.data || []).length);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [filters, project, page, perPage]);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { const t = setTimeout(loadRows, 300); return () => clearTimeout(t); }, [loadRows]);

  const reload = () => { loadSummary(); loadRows(); };

  const changeDate = (v) => { setDate(v); setFilters((f) => ({ ...f, from: v, to: v })); };

  if (!can('attendance', 'r')) return <p className="card p-6 text-red-600">You do not have access to this module.</p>;

  const canCreate = can('attendance', 'c');
  const canEdit = can('attendance', 'u');
  const canDelete = can('attendance', 'd');

  const remove = (row) => {
    setDialog({
      title: 'Delete Attendance Record',
      message: `Delete attendance for ${row.employee?.name || 'this employee'} on ${fmtDate(row.date)}? This cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        setDialog(null);
        try { await api.delete(`/attendance/${row._id}`); notify('Deleted'); reload(); }
        catch (e) { notify(errMsg(e), 'error'); }
      },
    });
  };

  const review = async (ids, status) => {
    try { const r = await api.post('/attendance/approve', { ids, status }); notify(r.data.message); reload(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };

  const approveAllPending = async () => {
    try {
      const r = await api.get('/attendance', { params: { date, project: project || undefined, approvalStatus: 'pending', limit: 500 } });
      const ids = r.data.data.map((x) => x._id);
      if (!ids.length) return notify('Nothing pending for this date');
      setDialog({
        title: 'Approve Pending Attendance',
        message: `Approve ${ids.length} pending attendance record(s) for ${fmtDate(date)}?`,
        confirmLabel: 'Approve All',
        onConfirm: async () => { setDialog(null); await review(ids, 'approved'); },
      });
    } catch (e) { notify(errMsg(e), 'error'); }
  };

  const hasActions = true;
  const colSpan = 10;
  const set = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, totalPages);
  const pagedRows = rows;

  return (
    <div className="space-y-6">
      {/* header */}
      <div className="card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div>
          <h1 className="page-title">Attendance</h1>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D9AF35]" aria-hidden="true" />
            <p className="text-sm text-slate-500">Daily presence, absence and overtime for staff and site labour</p>
          </div>
        </div>
        {canCreate && (
          <div className="flex flex-wrap gap-3">
            <NavyButton onClick={() => setEntry({})}><Plus size={16} strokeWidth={2.25} /> Individual Attendance</NavyButton>
            <GoldButton onClick={() => setBulkOpen(true)}><Layers size={16} strokeWidth={2.25} /> Bulk Attendance</GoldButton>
          </div>
        )}
      </div>

      {/* date + project */}
      <div className="card grid grid-cols-1 gap-4 border-t-[3px] border-t-[#0A2142] p-5 sm:grid-cols-2">
        <div>
          <label htmlFor="att-date" className="label">Attendance Date</label>
          <input id="att-date" type="date" className="input" value={date} onChange={(e) => e.target.value && changeDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="att-project" className="label">Project / Site</label>
          <select id="att-project" className="input" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">All projects</option>
            {isHR && <option value="office">Office / HQ staff</option>}
            {projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </div>
      </div>

      {/* 1. dashboard cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatBox icon={Users} label="Total Workers" value={summary?.totalWorkers} sub={summary ? `${summary.notMarked} not marked yet` : ''} />
        <StatBox icon={UserCheck} label="Present" value={summary?.present} sub={summary ? `+ ${summary.halfDay} half day · ${summary.overtimeHours} OT hrs` : ''} />
        <StatBox icon={UserX} label="Absent" value={summary?.absent} />
        <StatBox icon={CalendarDays} label="On Leave" value={summary?.onLeave} />
      </div>

      {/* HR verification banner */}
      {isHR && summary?.pendingApproval > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-4 shadow-sm" style={{ borderColor: 'rgba(217,175,53,.65)', background: 'linear-gradient(90deg, rgba(253,246,223,0.9), rgba(255,255,255,0.9))' }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A2142] text-[#F3DC8D]"><Clock size={18} /></span>
          <p className="text-sm font-medium text-[#0A2142]">{summary.pendingApproval} attendance record(s) marked by supervisors are waiting for your verification.</p>
          <GoldButton className="ml-auto" onClick={approveAllPending}><Check size={16} strokeWidth={2.5} /> Approve all pending</GoldButton>
        </div>
      )}

      {/* 4. table */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b border-[#E2E7F0] bg-[#FAFBFD] p-4 sm:p-5">
          <div className="min-w-[9rem]">
            <label htmlFor="f-from" className="label">From</label>
            <input id="f-from" type="date" className="input" value={filters.from} onChange={(e) => set('from', e.target.value)} />
          </div>
          <div className="min-w-[9rem]">
            <label htmlFor="f-to" className="label">To</label>
            <input id="f-to" type="date" className="input" value={filters.to} onChange={(e) => set('to', e.target.value)} />
          </div>
          <div className="min-w-[9rem]">
            <label htmlFor="f-status" className="label">Status</label>
            <select id="f-status" className="input" value={filters.status} onChange={(e) => set('status', e.target.value)}>
              <option value="">All</option>
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="min-w-[9rem]">
            <label htmlFor="f-appr" className="label">Approval</label>
            <select id="f-appr" className="input" value={filters.approvalStatus} onChange={(e) => set('approvalStatus', e.target.value)}>
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div className="group relative min-w-[12rem] flex-1">
            <Search size={16} strokeWidth={1.85} className="absolute left-3.5 top-[2.45rem] -translate-y-1/2 text-slate-400 transition group-focus-within:text-[#0A2142]" />
            <label htmlFor="f-search" className="label">Search</label>
            <input id="f-search" className="input pl-10" placeholder="Employee name or ID" value={filters.search} onChange={(e) => set('search', e.target.value)} />
          </div>
        </div>

        {error && <p role="alert" className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {['Date', 'Employee', 'Project', 'Site', 'Check-in', 'Check-out', 'Status', 'Approval', 'OT Hours'].map((h) => (
                  <th key={h} className="th">{h}</th>
                ))}
                {hasActions && <th className="th text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F7]">
              {loading && (
                <>
                  <tr className="sr-only"><td colSpan={colSpan}>Loading…</td></tr>
                  {Array.from({ length: 6 }, (_, r) => (
                    <tr key={`sk-${r}`}>
                      {Array.from({ length: colSpan }, (__, c) => (
                        <td key={c} className="td"><div className="skeleton h-4 w-full max-w-[110px] rounded-md" /></td>
                      ))}
                    </tr>
                  ))}
                </>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="flex flex-col items-center px-4 py-14 text-center">
                      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#14305B] to-[#060D1A] text-[#F6E3A1] shadow-[0_14px_30px_-10px_rgba(6,13,26,0.55)] ring-1 ring-[#D9AF35]/40"><CalendarDays size={26} strokeWidth={1.6} /></span>
                      <p className="font-display text-xl font-bold text-[#0B1B36]">No attendance found</p>
                      <p className="mt-1.5 max-w-sm text-sm text-slate-500">{canCreate ? 'Use Bulk Attendance to mark a whole site in one go.' : 'Records will show up here once they are marked.'}</p>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && pagedRows.map((row) => (
                <tr key={row._id}>
                  <td className="td whitespace-nowrap">{fmtDate(row.date)}</td>
                  <td className="td">
                    <p className="font-semibold text-[#0A2142]">{row.employee?.name || '—'}</p>
                    <p className="text-xs text-slate-500">{row.employee?.code}</p>
                  </td>
                  <td className="td">{row.project?.name || <span className="text-slate-300">—</span>}</td>
                  <td className="td">{row.site || <span className="text-slate-300">—</span>}</td>
                  <td className="td whitespace-nowrap">{row.checkIn || <span className="text-slate-300">—</span>}</td>
                  <td className="td whitespace-nowrap">{row.checkOut || <span className="text-slate-300">—</span>}</td>
                  <td className="td"><Badge value={row.status} /></td>
                  <td className="td"><Badge value={row.approvalStatus || 'pending'} /></td>
                  <td className="td">{Number(row.overtimeHours || 0) || <span className="text-slate-300">—</span>}</td>
                  <td className="td">
                    <div className="flex items-center justify-end gap-1">
                      {isHR && row.approvalStatus !== 'approved' && (
                        <button onClick={() => review([row._id], 'approved')} className="rounded-lg p-1.5 text-[#1B6B4B] transition hover:bg-emerald-50" title="Approve" aria-label="Approve"><Check size={16} strokeWidth={2.25} /></button>
                      )}
                      {isHR && row.approvalStatus === 'pending' && (
                        <button onClick={() => review([row._id], 'rejected')} className="rounded-lg p-1.5 text-[#A63C34] transition hover:bg-red-50" title="Reject" aria-label="Reject"><X size={16} strokeWidth={2.25} /></button>
                      )}
                      <button onClick={() => setView(row)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#EEF2F8] hover:text-[#0A2142]" title="View" aria-label="View"><Eye size={16} strokeWidth={1.75} /></button>
                      {canEdit && <button onClick={() => setEntry({ record: row })} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#EEF2F8] hover:text-[#0A2142]" title="Edit" aria-label="Edit"><Pencil size={16} strokeWidth={1.75} /></button>}
                      {canDelete && <button onClick={() => remove(row)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600" title="Delete" aria-label="Delete"><Trash2 size={16} strokeWidth={1.75} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE3EE] bg-[#F7F9FC] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <p className="text-xs font-semibold text-slate-500 tabular-nums">Showing {(safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, total)} of {total}</p>
              <select
                aria-label="Rows per page"
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                className="rounded-lg border border-[#CFD7E5] bg-white px-2 py-1 text-xs font-semibold text-[#0B1B36] outline-none focus:border-[#0B1B36]"
              >
                {[10, 15, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1} aria-label="Previous page"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CFD7E5] bg-white text-[#0B1B36] transition hover:border-[#0B1B36] disabled:cursor-not-allowed disabled:opacity-40">
                  <ChevronLeft size={15} />
                </button>
                <span className="px-2 text-xs font-bold text-[#0B1B36] tabular-nums">{safePage} / {totalPages}</span>
                <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} aria-label="Next page"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CFD7E5] bg-white text-[#0B1B36] transition hover:border-[#0B1B36] disabled:cursor-not-allowed disabled:opacity-40">
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {bulkOpen && (
        <BulkModal projects={projects} officeOption={isHR} initialDate={date} initialProject={project}
          onClose={() => setBulkOpen(false)}
          onSaved={(m) => { setBulkOpen(false); notify(m); reload(); }} />
      )}
      {entry && (
        <EntryModal record={entry.record} projects={projects} initialDate={date} initialProject={project}
          onClose={() => setEntry(null)}
          onSaved={(m) => { setEntry(null); notify(m); reload(); }} />
      )}
      {view && <ViewModal row={view} onClose={() => setView(null)} />}
      <ConfirmDialog open={!!dialog} {...(dialog || {})} onCancel={() => setDialog(null)} />

      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] flex items-center gap-3 overflow-hidden rounded-xl border border-white/10 py-3.5 pl-5 pr-6 text-sm font-medium text-white shadow-[0_24px_60px_-15px_rgba(4,14,31,0.65)] ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#0A2142]'}`}>
          <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: toast.type === 'error' ? '#FCA5A5' : GOLD }} />
          {toast.msg}
        </div>
      )}
    </div>
  );
}

/* ───────── Bulk attendance (supervisor marks the whole site) ───────── */
function BulkModal({ projects, officeOption, initialDate, initialProject, onClose, onSaved }) {
  const [date, setDate] = useState(initialDate);
  const [project, setProject] = useState(initialProject);
  const [defIn, setDefIn] = useState('09:00');
  const [defOut, setDefOut] = useState('18:00');
  const [workers, setWorkers] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!project) { setWorkers([]); return undefined; }
    let alive = true;
    setLoading(true); setError('');
    api.get('/attendance/roster', { params: { date, project } })
      .then((r) => {
        if (!alive) return;
        setWorkers(r.data.data.map((x) => ({
          employee: x.employee, locked: x.locked, marked: !!x.attendance,
          status: x.attendance?.status || 'present',
          checkIn: x.attendance?.checkIn || '', checkOut: x.attendance?.checkOut || '',
          ot: x.attendance?.overtimeHours ? String(x.attendance.overtimeHours) : '',
        })));
      })
      .catch((e) => { if (alive) { setWorkers([]); setError(errMsg(e)); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [date, project]);

  const update = (id, patch) => setWorkers((ws) => ws.map((w) => (w.employee._id === id ? { ...w, ...patch } : w)));
  const markAll = (status) => setWorkers((ws) => ws.map((w) => (w.locked ? w : { ...w, status })));

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, half_day: 0, leave: 0 };
    workers.forEach((w) => { c[w.status] += 1; });
    return c;
  }, [workers]);

  const shown = workers.filter((w) => !q || `${w.employee.name} ${w.employee.code}`.toLowerCase().includes(q.toLowerCase()));
  const editable = workers.filter((w) => !w.locked);

  const save = async () => {
    setError('');
    const bad = editable.find((w) => ['present', 'half_day'].includes(w.status) && (w.checkIn || defIn) && (w.checkOut || defOut) && (w.checkOut || defOut) <= (w.checkIn || defIn));
    if (bad) return setError(`Check-out must be after check-in for ${bad.employee.name}`);
    setSaving(true);
    try {
      const records = editable.map((w) => ({
        employee: w.employee._id, status: w.status,
        checkIn: w.checkIn || defIn || undefined, checkOut: w.checkOut || defOut || undefined,
        overtimeHours: Number(w.ot || 0),
      }));
      const r = await api.post('/attendance/bulk', { date, project, records });
      onSaved(r.data.message);
    } catch (e) { setError(errMsg(e)); }
    finally { setSaving(false); }
  };

  return (
    <Overlay onClose={onClose} wide>
      <ModalHead title="Bulk Attendance" sub="Pick a project and mark all its workers together" onClose={onClose} />
      <div className="space-y-5 px-6 py-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="b-date" className="label">Attendance Date</label>
            <input id="b-date" type="date" className="input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="b-project" className="label">Project / Site <span className="text-red-500">*</span></label>
            <select id="b-project" className="input" value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">— Select —</option>
              {officeOption && <option value="office">Office / HQ staff</option>}
              {projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="b-in" className="label">Default in</label>
              <input id="b-in" type="time" className="input px-2" value={defIn} onChange={(e) => setDefIn(e.target.value)} />
            </div>
            <div>
              <label htmlFor="b-out" className="label">Default out</label>
              <input id="b-out" type="time" className="input px-2" value={defOut} onChange={(e) => setDefOut(e.target.value)} />
            </div>
          </div>
        </div>

        {project && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-lg font-semibold text-[#0A2142]">Worker List</h3>
              <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-[#0A2142]" style={{ background: 'rgba(217,175,53,.25)' }}>{workers.length} workers</span>
              <div className="ml-auto flex flex-wrap gap-2">
                <button type="button" onClick={() => markAll('present')} className="rounded-lg border border-[#0A2142]/25 bg-[#EEF3FB] px-3 py-1.5 text-xs font-semibold text-[#0A2142] transition hover:bg-[#E0E9F7]">Mark all Present</button>
                <button type="button" onClick={() => markAll('absent')} className="rounded-lg border border-[#0A2142]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A2142] transition hover:bg-[#F4F7FC]">Mark all Absent</button>
              </div>
            </div>

            <div className="relative">
              <Search size={16} strokeWidth={1.75} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input pl-10" placeholder="Search worker" aria-label="Search worker" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>

            <div className="max-h-[48vh] divide-y divide-[#EDF0F5] overflow-y-auto rounded-xl border border-[#E3E7EE]">
              {loading && <p className="p-8 text-center text-sm text-slate-500">Loading workers…</p>}
              {!loading && workers.length === 0 && !error && <p className="p-8 text-center text-sm text-slate-500">No active workers are assigned to this project. Assign workers from Employees & Labour first.</p>}
              {!loading && shown.map((w) => {
                const timed = ['present', 'half_day'].includes(w.status);
                return (
                  <div key={w.employee._id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${w.locked ? 'bg-slate-50' : ''}`}>
                    <div className="min-w-[10rem] flex-1">
                      <p className="font-semibold text-[#0A2142]">{w.employee.name}</p>
                      <p className="text-xs text-slate-500">
                        {w.employee.designation || (w.employee.type === 'labour' ? 'Labour' : 'Staff')} · {w.employee.code}
                        {w.locked && <span className="ml-2 font-semibold text-[#1B6B4B]">Approved · locked</span>}
                        {!w.locked && w.marked && <span className="ml-2 font-semibold" style={{ color: '#A97C14' }}>Already marked</span>}
                      </p>
                    </div>
                    {timed && (
                      <div className="flex items-center gap-2">
                        <input type="time" aria-label={`Check-in ${w.employee.name}`} className="input w-[7.2rem] px-2 py-1.5" disabled={w.locked} value={w.checkIn || defIn} onChange={(e) => update(w.employee._id, { checkIn: e.target.value })} />
                        <input type="time" aria-label={`Check-out ${w.employee.name}`} className="input w-[7.2rem] px-2 py-1.5" disabled={w.locked} value={w.checkOut || defOut} onChange={(e) => update(w.employee._id, { checkOut: e.target.value })} />
                        <input type="number" min="0" step="0.5" placeholder="OT" aria-label={`Overtime hours ${w.employee.name}`} className="input w-[4.5rem] px-2 py-1.5" disabled={w.locked} value={w.ot} onChange={(e) => update(w.employee._id, { ot: e.target.value })} />
                      </div>
                    )}
                    <select aria-label={`Status ${w.employee.name}`} disabled={w.locked} value={w.status} onChange={(e) => update(w.employee._id, { status: e.target.value })}
                      className={`input w-36 font-medium ${w.status === 'present' ? 'text-[#1B6B4B]' : w.status === 'absent' ? 'text-[#A63C34]' : 'text-[#0A2142]'}`}>
                      {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>

            {workers.length > 0 && (
              <p className="text-sm text-slate-600">
                <span className="font-semibold text-[#1B6B4B]">{counts.present} present</span> · <span className="font-semibold text-[#A63C34]">{counts.absent} absent</span> · {counts.half_day} half day · {counts.leave} leave
              </p>
            )}
          </>
        )}
        {!project && <p className="rounded-lg border border-dashed border-[#D5DBE5] p-6 text-center text-sm text-slate-500">Select a project to load its workers.</p>}
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
      <div className="flex justify-end gap-3 border-t border-[#E2E7F0] bg-[#F7F9FC] px-6 py-4">
        <button type="button" onClick={onClose} className="btn-outline">Cancel</button>
        <GoldButton type="button" onClick={save} disabled={saving || !editable.length}>{saving ? 'Saving…' : `Save attendance${editable.length ? ` (${editable.length})` : ''}`}</GoldButton>
      </div>
    </Overlay>
  );
}

/* ───────── Individual entry (add / edit one record) ───────── */
function EntryModal({ record, projects, initialDate, initialProject, onClose, onSaved }) {
  const isEdit = !!record?._id;
  const [employees, setEmployees] = useState([]);
  const [v, setV] = useState({
    employee: record?.employee?._id || '',
    date: record ? String(record.date).slice(0, 10) : initialDate,
    project: record ? record.project?._id || '' : initialProject && initialProject !== 'office' ? initialProject : '',
    site: record?.site || '',
    status: record?.status || 'present',
    checkIn: record?.checkIn || '',
    checkOut: record?.checkOut || '',
    overtimeHours: record?.overtimeHours ? String(record.overtimeHours) : '',
    remarks: record?.remarks || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k, val) => setV((s) => ({ ...s, [k]: val }));

  useEffect(() => {
    api.get('/employees', { params: { status: 'active', limit: 500 } })
      .then((r) => setEmployees(r.data.data)).catch(() => setEmployees([]));
  }, []);

  const pickProject = (id) => {
    const p = projects.find((x) => x._id === id);
    setV((s) => ({ ...s, project: id, site: !s.site || projects.some((x) => x.location === s.site) ? p?.location || '' : s.site }));
  };

  const timed = ['present', 'half_day'].includes(v.status);

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (timed && v.checkIn && v.checkOut && v.checkOut <= v.checkIn) return setError('Check-out must be after check-in');
    setSaving(true);
    try {
      const payload = {
        employee: v.employee, date: v.date, status: v.status,
        project: v.project || (isEdit ? null : undefined),
        site: v.site || (isEdit ? null : undefined),
        checkIn: timed ? v.checkIn || (isEdit ? null : undefined) : (isEdit ? null : undefined),
        checkOut: timed ? v.checkOut || (isEdit ? null : undefined) : (isEdit ? null : undefined),
        overtimeHours: timed ? Number(v.overtimeHours || 0) : 0,
        remarks: v.remarks || (isEdit ? null : undefined),
      };
      const r = isEdit ? await api.put(`/attendance/${record._id}`, payload) : await api.post('/attendance', payload);
      onSaved(r.data.message || `Attendance ${isEdit ? 'updated' : 'saved'}`);
    } catch (err) { setError(errMsg(err)); }
    finally { setSaving(false); }
  };

  return (
    <Overlay onClose={onClose}>
      <form onSubmit={submit}>
        <ModalHead title={`${isEdit ? 'Edit' : 'Individual'} attendance`} sub="One employee or worker at a time" onClose={onClose} />
        <div className="grid grid-cols-1 gap-5 px-6 py-6 sm:grid-cols-2">
          <div>
            <label htmlFor="e-emp" className="label">Employee <span className="text-red-500">*</span></label>
            <select id="e-emp" className="input" required disabled={isEdit} value={v.employee} onChange={(e) => set('employee', e.target.value)}>
              <option value="">— Select —</option>
              {isEdit && record.employee && !employees.some((x) => x._id === record.employee._id) && <option value={record.employee._id}>{record.employee.name}</option>}
              {employees.map((x) => <option key={x._id} value={x._id}>{x.name} ({x.code})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="e-date" className="label">Date <span className="text-red-500">*</span></label>
            <input id="e-date" type="date" className="input" required value={v.date} onChange={(e) => set('date', e.target.value)} />
          </div>
          <div>
            <label htmlFor="e-project" className="label">Project</label>
            <select id="e-project" className="input" value={v.project} onChange={(e) => pickProject(e.target.value)}>
              <option value="">— Select —</option>
              {projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="e-site" className="label">Site / Location</label>
            <input id="e-site" className="input" value={v.site} onChange={(e) => set('site', e.target.value)} placeholder="Working location" />
          </div>
          <div>
            <label htmlFor="e-status" className="label">Status</label>
            <select id="e-status" className="input" value={v.status} onChange={(e) => set('status', e.target.value)}>
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="e-ot" className="label">Overtime hours</label>
            <input id="e-ot" type="number" min="0" step="0.5" className="input" disabled={!timed} value={timed ? v.overtimeHours : ''} onChange={(e) => set('overtimeHours', e.target.value)} />
          </div>
          <div>
            <label htmlFor="e-in" className="label">Check-in</label>
            <input id="e-in" type="time" className="input" disabled={!timed} value={timed ? v.checkIn : ''} onChange={(e) => set('checkIn', e.target.value)} />
          </div>
          <div>
            <label htmlFor="e-out" className="label">Check-out</label>
            <input id="e-out" type="time" className="input" disabled={!timed} value={timed ? v.checkOut : ''} onChange={(e) => set('checkOut', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="e-rem" className="label">Remarks</label>
            <textarea id="e-rem" rows={2} className="input" value={v.remarks} onChange={(e) => set('remarks', e.target.value)} />
          </div>
        </div>
        {error && <p role="alert" className="mx-6 mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-[#E2E7F0] bg-[#F7F9FC] px-6 py-4">
          <button type="button" onClick={onClose} className="btn-outline">Cancel</button>
          <GoldButton type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</GoldButton>
        </div>
      </form>
    </Overlay>
  );
}

/* ───────── View one record ───────── */
function ViewModal({ row, onClose }) {
  const items = [
    ['Date', fmtDate(row.date)],
    ['Employee', row.employee ? `${row.employee.name} (${row.employee.code})` : '—'],
    ['Project', row.project?.name || '—'],
    ['Site', row.site || '—'],
    ['Check-in', row.checkIn || '—'],
    ['Check-out', row.checkOut || '—'],
    ['Overtime hours', Number(row.overtimeHours || 0)],
    ['Verified by', row.approvedBy?.name || '—'],
  ];
  return (
    <Overlay onClose={onClose}>
      <ModalHead title="Attendance details" onClose={onClose} />
      <div className="grid grid-cols-1 gap-4 px-6 py-6 sm:grid-cols-2">
        {items.map(([k, val]) => (
          <div key={k} className="rounded-xl border border-[#E9EEF6] bg-[#FAFBFD] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k}</p>
            <p className="mt-1 text-sm font-semibold text-[#0A2142]">{val}</p>
          </div>
        ))}
        <div className="rounded-xl border border-[#E9EEF6] bg-[#FAFBFD] px-3.5 py-2.5"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Status</p><div className="mt-1.5"><Badge value={row.status} /></div></div>
        <div className="rounded-xl border border-[#E9EEF6] bg-[#FAFBFD] px-3.5 py-2.5"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Approval</p><div className="mt-1.5"><Badge value={row.approvalStatus || 'pending'} /></div></div>
        {row.remarks && <div className="rounded-xl border border-[#E9EEF6] bg-[#FAFBFD] px-3.5 py-2.5 sm:col-span-2"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Remarks</p><p className="mt-1 text-sm text-slate-700">{row.remarks}</p></div>}
      </div>
      <div className="flex justify-end border-t border-[#E2E7F0] bg-[#F7F9FC] px-6 py-4">
        <button type="button" onClick={onClose} className="btn-outline">Close</button>
      </div>
    </Overlay>
  );
}
