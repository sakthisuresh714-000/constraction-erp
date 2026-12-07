'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, RefreshCw, Settings2 } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Badge from '@/components/Badge';

const PREFS = [
  ['inAppAlerts', 'Enable In-App Notifications', 'Master toggle for real-time alerts and notification feed'],
  ['approvalAlerts', 'Pending Approvals', 'Purchase requests, contractor bills, and attendance verification'],
  ['lowStockAlerts', 'Low-Stock Material Alerts', 'Notify when material balance drops below minimum threshold'],
  ['taskReminders', 'Overdue Task Reminders', 'Reminders for tasks past their target due date'],
  ['deadlineAlerts', 'Project Deadline Alerts', 'Warnings for projects within 7 days of deadline or overdue'],
  ['maintenanceAlerts', 'Equipment Maintenance Reminders', 'Alerts for upcoming or overdue machinery service dates'],
  ['payrollAlerts', 'Payroll & Payment Alerts', 'Payroll generation and settlement notifications'],
];

export default function NotificationsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [prefs, setPrefs] = useState({});
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [toast, setToast] = useState(null);

  const canScan = ['super_admin', 'owner', 'general_manager', 'project_manager'].includes(user?.role);
  const notify = (msg, type = 'ok') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nRes, pRes] = await Promise.all([
        api.get('/notifications', { params: { page, limit: 20, unreadOnly: unreadOnly ? 'true' : undefined } }),
        api.get('/notifications/preferences'),
      ]);
      setItems(nRes.data.data || []);
      setTotal(nRes.data.total || 0);
      setUnread(nRes.data.unread || 0);
      setPrefs(pRes.data.data || {});
    } catch (e) { notify(errMsg(e), 'error'); }
    finally { setLoading(false); }
  }, [page, unreadOnly]);

  useEffect(() => { load(); }, [load]);

  const togglePref = async (key) => {
    const next = { ...prefs, [key]: !(prefs[key] !== false) };
    setPrefs(next);
    try {
      await api.put('/notifications/preferences', { [key]: next[key] });
      notify('Preferences updated');
    } catch (e) { notify(errMsg(e), 'error'); }
  };

  const runScan = async () => {
    setScanning(true);
    try {
      const r = await api.post('/notifications/scan');
      notify(r.data.message || 'Scan completed');
      load();
    } catch (e) { notify(errMsg(e), 'error'); }
    finally { setScanning(false); }
  };

  const markRead = async (item) => {
    if (!item.readAt) {
      await api.patch(`/notifications/${item._id}/read`).catch(() => {});
    }
    if (item.href) router.push(item.href);
    else load();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    notify('All notifications marked read');
    load();
  };

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14213D] text-[#F6E3A1]"><Bell size={22} /></span>
          <div>
            <h1 className="page-title">Notifications & Alerts</h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{unread} unread · {total} total</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canScan && (
            <button type="button" onClick={runScan} disabled={scanning} className="btn-primary text-xs">
              <RefreshCw size={14} className={scanning ? 'animate-spin' : ''} /> {scanning ? 'Scanning…' : 'Run Alert Scan'}
            </button>
          )}
          <button type="button" onClick={markAllRead} disabled={!unread} className="btn-gold text-xs">
            <CheckCheck size={14} /> Mark All Read
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-5 py-3.5">
            <h2 className="text-base font-bold text-[#14213D]">Notification History</h2>
            <div className="inline-flex rounded-xl border border-[#DDE3EE] bg-white p-1 text-xs">
              <button type="button" onClick={() => { setUnreadOnly(false); setPage(1); }} className={`rounded-lg px-3 py-1 font-semibold ${!unreadOnly ? 'bg-[#14213D] text-[#F6E3A1]' : 'text-slate-600'}`}>All</button>
              <button type="button" onClick={() => { setUnreadOnly(true); setPage(1); }} className={`rounded-lg px-3 py-1 font-semibold ${unreadOnly ? 'bg-[#14213D] text-[#F6E3A1]' : 'text-slate-600'}`}>Unread ({unread})</button>
            </div>
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {loading && <div className="p-6"><div className="skeleton h-40 w-full rounded-xl" /></div>}
            {!loading && items.length === 0 && <p className="p-12 text-center text-sm text-slate-500">No notifications to display.</p>}
            {!loading && items.map((n) => (
              <button key={n._id} onClick={() => markRead(n)} className={`flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#FAFBFD] ${!n.readAt ? 'border-l-4 border-l-[#D4AF37] bg-[#FDF7E3]/40' : ''}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#14213D]">{n.title}</p>
                    <Badge value={n.type === 'danger' ? 'high' : n.type === 'warning' ? 'pending' : n.type === 'success' ? 'approved' : 'info'} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
                </div>
                {!n.readAt && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#D4AF37]" />}
              </button>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#DDE3EE] bg-[#FAFBFD] px-5 py-3 text-xs">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-outline px-3 py-1 text-xs">Previous</button>
              <span className="font-bold text-[#14213D]">Page {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-outline px-3 py-1 text-xs">Next</button>
            </div>
          )}
        </section>

        <section className="card h-fit space-y-4 p-5">
          <div className="flex items-center gap-2.5 border-b border-[#EDF1F7] pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDF7E3] text-[#9E7412]"><Settings2 size={16} /></span>
            <h2 className="text-base font-bold text-[#14213D]">Alert Preferences</h2>
          </div>
          <div className="space-y-3">
            {PREFS.map(([k, title, desc]) => {
              const checked = prefs[k] !== false;
              return (
                <label key={k} className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] p-3 transition hover:border-[#D4AF37]/60">
                  <div>
                    <p className="text-xs font-bold text-[#14213D]">{title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{desc}</p>
                  </div>
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#14213D]" checked={checked} onChange={() => togglePref(k)} />
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-xl ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#060D1A]'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
