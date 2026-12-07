'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, CalendarDays, Check, Download, FileText, Flag, FolderKanban, HardHat, History,
  IndianRupee, MapPin, Pencil, Plus, Save, Trash2, Users, Wallet,
} from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money, pretty } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import Badge from '@/components/Badge';
import GanttChart from '@/components/GanttChart';

const TABS = [
  { id: 'overview', label: 'Timeline & Gantt', icon: CalendarDays },
  { id: 'milestones', label: 'Milestones', icon: Flag },
  { id: 'team', label: 'Team & Workforce', icon: Users },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'activity', label: 'Site Reports & Activity', icon: History },
];

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user, can } = useAuth();
  const isClient = user?.role === 'client';
  const canEdit = can('projects', 'u');

  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [teamIds, setTeamIds] = useState([]);
  const [savingMs, setSavingMs] = useState(false);
  const [savingTeam, setSavingTeam] = useState(false);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const notify = (msg, type = 'ok') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get(`/projects/${id}/overview`);
      const d = r.data.data;
      setData(d);
      setMilestones((d.project?.milestones || []).map((m) => ({
        title: m.title || '',
        dueDate: m.dueDate ? String(m.dueDate).slice(0, 10) : '',
        status: m.status || 'pending',
        progress: m.progress ?? 0,
        notes: m.notes || '',
      })));
      setTeamIds((d.project?.teamMembers || []).map((u) => u._id || u));
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!can('users', 'r') || isClient) return;
    api.get('/users', { params: { isActive: true, limit: 200 } })
      .then((r) => setAllUsers(r.data.data || []))
      .catch(() => setAllUsers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient]);

  const saveMilestones = async () => {
    if (milestones.some((m) => !m.title.trim())) {
      return notify('Every milestone needs a title', 'error');
    }
    setSavingMs(true);
    try {
      await api.put(`/projects/${id}/milestones`, { milestones });
      notify('Milestones saved');
      load();
    } catch (e) { notify(errMsg(e), 'error'); }
    finally { setSavingMs(false); }
  };

  const saveTeam = async () => {
    setSavingTeam(true);
    try {
      await api.put(`/projects/${id}/team`, { teamMembers: teamIds });
      notify('Project team updated');
      load();
    } catch (e) { notify(errMsg(e), 'error'); }
    finally { setSavingTeam(false); }
  };

  const downloadDoc = async (doc) => {
    try {
      const r = await api.get(`/documents/${doc._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = doc.originalName || 'file'; a.click();
      URL.revokeObjectURL(url);
    } catch { notify('Download failed', 'error'); }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-40 w-full rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-4">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>
        <div className="skeleton h-80 w-full rounded-2xl" />
      </div>
    );
  }
  if (error) return <div className="card p-6"><p className="text-red-600">{error}</p><Link href="/projects" className="btn-outline mt-4 inline-flex"><ArrowLeft size={16} /> Back to Projects</Link></div>;
  if (!data?.project) return null;

  const { project, tasks = [], siteReports = [], documents = [], teamUsers = [], employees = [], activity = [], transactions = [], finance = {} } = data;
  const visibleTabs = isClient ? TABS.filter((t) => !['activity'].includes(t.id)) : TABS;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="card relative overflow-hidden border-[#D9AF35]/35 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] p-6 text-white sm:p-7">
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/projects" className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#F6E3A1] hover:bg-white/20">
              <ArrowLeft size={14} /> Back to Projects
            </Link>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="rounded-lg bg-[#D4AF37] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#14213D]">{project.code}</span>
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">{project.name}</h1>
              <Badge value={project.status} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-[#CBD6E8]">
              {project.location && <span className="inline-flex items-center gap-1.5"><MapPin size={13} className="text-[#D4AF37]" /> {project.location}</span>}
              {project.client?.name && <span className="inline-flex items-center gap-1.5"><FolderKanban size={13} className="text-[#D4AF37]" /> Client: {project.client.name}</span>}
              {project.projectManager?.name && <span className="inline-flex items-center gap-1.5"><HardHat size={13} className="text-[#D4AF37]" /> PM: {project.projectManager.name}</span>}
              <span>{fmtDate(project.startDate)} → {fmtDate(project.endDate)}</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            {canEdit && (
              <Link href={`/projects/${project._id}/edit`} className="btn-gold px-4 py-2 text-xs">
                <Pencil size={14} /> Edit Project
              </Link>
            )}
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#CBD6E8]">Overall Progress</p>
              <p className="font-display text-2xl font-extrabold text-[#F6E3A1] tabular-nums">{project.progress || 0}%</p>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!isClient && (
          <>
            <div className="card border-t-[3px] border-t-[#14213D] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Project Budget</p>
              <p className="font-display mt-1 text-2xl font-extrabold text-[#14213D] tabular-nums">{money(finance.budget)}</p>
            </div>
            <div className="card border-t-[3px] border-t-[#D4AF37] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Actual Expenses</p>
              <p className="font-display mt-1 text-2xl font-extrabold text-[#9E2F26] tabular-nums">{money(finance.expense)}</p>
              <p className="mt-0.5 text-xs text-slate-500">Remaining: {money(finance.remaining)}</p>
            </div>
            <div className="card border-t-[3px] border-t-emerald-600 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Income Received</p>
              <p className="font-display mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">{money(finance.income)}</p>
              <p className="mt-0.5 text-xs text-slate-500">Net Profit: {money(finance.profit)}</p>
            </div>
          </>
        )}
        <div className="card border-t-[3px] border-t-[#14213D] p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Scheduled Tasks</p>
          <p className="font-display mt-1 text-2xl font-extrabold text-[#14213D] tabular-nums">{tasks.length}</p>
          <p className="mt-0.5 text-xs text-slate-500">{tasks.filter((t) => t.status === 'completed').length} completed · {milestones.length} milestones</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#0B1B36]/10 bg-white p-2 shadow-sm">
        {visibleTabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] text-[#F6E3A1] ring-1 ring-[#D4AF37]/45'
                  : 'text-slate-600 hover:bg-[#F4F7FC] hover:text-[#14213D]'
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl text-[#14213D]">Project Schedule & Gantt Chart</h2>
              {can('tasks', 'c') && (
                <Link href="/tasks/new" className="btn-outline px-3 py-1.5 text-xs"><Plus size={14} /> Add Task</Link>
              )}
            </div>
            <GanttChart tasks={tasks} />
          </div>
          {project.description && (
            <div className="card p-6">
              <h3 className="text-base font-bold text-[#14213D]">Project Scope & Description</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{project.description}</p>
            </div>
          )}
        </div>
      )}

      {tab === 'milestones' && (
        <div className="card space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl text-[#14213D]">Project Milestones</h2>
              <p className="text-xs text-slate-500">Track major stage gates, target dates, and completion percentages.</p>
            </div>
            {canEdit && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMilestones((m) => [...m, { title: '', dueDate: '', status: 'pending', progress: 0, notes: '' }])}
                  className="btn-outline px-3.5 py-2 text-xs"
                >
                  <Plus size={14} /> Add Milestone
                </button>
                <button type="button" onClick={saveMilestones} disabled={savingMs} className="btn-gold px-4 py-2 text-xs">
                  <Save size={14} /> {savingMs ? 'Saving…' : 'Save Milestones'}
                </button>
              </div>
            )}
          </div>

          {milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#CFD7E5] p-8 text-center text-sm text-slate-500">No milestones added yet.</p>
          ) : (
            <div className="space-y-3">
              {milestones.map((m, idx) => (
                <div key={idx} className="grid gap-3 rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-4 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="label">Milestone Title</label>
                    <input className="input" disabled={!canEdit} value={m.title} onChange={(e) => setMilestones((arr) => arr.map((x, i) => i === idx ? { ...x, title: e.target.value } : x))} placeholder="e.g. Foundation & Plinth" />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="label">Target Date</label>
                    <input type="date" className="input" disabled={!canEdit} value={m.dueDate} onChange={(e) => setMilestones((arr) => arr.map((x, i) => i === idx ? { ...x, dueDate: e.target.value } : x))} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Status</label>
                    <select className="input" disabled={!canEdit} value={m.status} onChange={(e) => setMilestones((arr) => arr.map((x, i) => i === idx ? { ...x, status: e.target.value, progress: e.target.value === 'completed' ? 100 : x.progress } : x))}>
                      {['pending', 'in_progress', 'completed', 'delayed'].map((s) => <option key={s} value={s}>{pretty(s)}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Progress %</label>
                    <input type="number" min="0" max="100" className="input" disabled={!canEdit} value={m.progress} onChange={(e) => setMilestones((arr) => arr.map((x, i) => i === idx ? { ...x, progress: Number(e.target.value) } : x))} />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    {canEdit && (
                      <button type="button" onClick={() => setMilestones((arr) => arr.filter((_, i) => i !== idx))} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Remove milestone">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'team' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl text-[#14213D]">Project Team & Contractors</h2>
              {canEdit && allUsers.length > 0 && (
                <button type="button" onClick={saveTeam} disabled={savingTeam} className="btn-gold px-3.5 py-1.5 text-xs">
                  <Save size={14} /> {savingTeam ? 'Saving…' : 'Save Team'}
                </button>
              )}
            </div>
            {canEdit && allUsers.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {allUsers.map((u) => {
                  const active = teamIds.includes(u._id);
                  return (
                    <button
                      key={u._id}
                      type="button"
                      onClick={() => setTeamIds((prev) => active ? prev.filter((x) => x !== u._id) : [...prev, u._id])}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        active ? 'border-[#D4AF37] bg-[#14213D] text-[#F6E3A1]' : 'border-[#DDE3EE] bg-white text-slate-700 hover:border-[#14213D]'
                      }`}
                    >
                      {active && <Check size={12} />} {u.name} ({pretty(u.role)})
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {[...(project.teamMembers || []), ...teamUsers].length === 0 && <p className="text-sm text-slate-500">No team members assigned.</p>}
                {[...(project.teamMembers || []), ...teamUsers].map((u) => (
                  <div key={u._id} className="flex items-center justify-between rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] px-4 py-2.5 text-sm">
                    <span className="font-semibold text-[#14213D]">{u.name}</span>
                    <Badge value={u.role} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card space-y-4 p-6">
            <h2 className="text-xl text-[#14213D]">Assigned Site Employees & Labour ({employees.length})</h2>
            {employees.length === 0 ? (
              <p className="text-sm text-slate-500">No active employees assigned to this project.</p>
            ) : (
              <div className="divide-y divide-[#EDF1F7] rounded-xl border border-[#DDE3EE]">
                {employees.map((e) => (
                  <Link key={e._id} href={`/employees/${e._id}`} className="flex items-center justify-between px-4 py-3 text-sm transition hover:bg-[#FAFBFD]">
                    <div>
                      <p className="font-bold text-[#14213D]">{e.name}</p>
                      <p className="text-xs text-slate-500">{e.code} · {e.designation || pretty(e.type)}</p>
                    </div>
                    <Badge value={e.type} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'finance' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="text-lg font-bold text-[#14213D]">Project Ledger ({transactions.length})</h2>
            {!isClient && can('transactions', 'r') && (
              <Link href="/transactions" className="btn-outline px-3 py-1.5 text-xs"><IndianRupee size={13} /> Open Finance Ledger</Link>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><th className="th">Date</th><th className="th">Type</th><th className="th">Category</th><th className="th">Party</th><th className="th">Amount</th><th className="th">Status</th></tr></thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                {transactions.length === 0 && <tr><td colSpan={6} className="td py-10 text-center text-slate-500">No transactions recorded for this project.</td></tr>}
                {transactions.map((t) => (
                  <tr key={t._id}>
                    <td className="td">{fmtDate(t.date)}</td>
                    <td className="td"><Badge value={t.type} /></td>
                    <td className="td font-medium">{t.category}</td>
                    <td className="td">{t.party?.name || '—'}</td>
                    <td className="td font-bold tabular-nums">{money(t.amount)}</td>
                    <td className="td"><Badge value={t.paymentStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'documents' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="text-lg font-bold text-[#14213D]">Project Documents ({documents.length})</h2>
            {can('documents', 'c') && <Link href="/documents/new" className="btn-gold px-3.5 py-1.5 text-xs"><Plus size={14} /> Upload Document</Link>}
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {documents.length === 0 && <p className="p-10 text-center text-sm text-slate-500">No documents uploaded for this project.</p>}
            {documents.map((doc) => (
              <div key={doc._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="font-bold text-[#14213D]">{doc.title}</p>
                  <p className="text-xs text-slate-500">{doc.category} · {doc.originalName} · {fmtDate(doc.createdAt)}</p>
                </div>
                <button type="button" onClick={() => downloadDoc(doc)} className="btn-outline px-3 py-1.5 text-xs">
                  <Download size={14} /> Download
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'activity' && !isClient && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <h2 className="mb-4 text-lg font-bold text-[#14213D]">Recent Daily Site Reports</h2>
            <div className="space-y-3">
              {siteReports.length === 0 && <p className="text-sm text-slate-500">No site reports yet.</p>}
              {siteReports.map((s) => (
                <div key={s._id} className="rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-bold text-[#14213D]">{fmtDate(s.date)}</span>
                    <span>{s.workersPresent || 0} workers · {s.progressPercent ?? 0}% progress</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700">{s.workCompleted}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h2 className="mb-4 text-lg font-bold text-[#14213D]">Project Audit History</h2>
            <div className="space-y-3">
              {activity.length === 0 && <p className="text-sm text-slate-500">No audit entries recorded yet.</p>}
              {activity.map((a) => (
                <div key={a._id} className="flex items-center justify-between rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] px-4 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#14213D]">{a.actor?.name || 'System'} · {pretty(a.action)}</p>
                    <p className="text-xs text-slate-500">{fmtDate(a.createdAt)}</p>
                  </div>
                  <Badge value={a.action} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-xl ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#060D1A]'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
