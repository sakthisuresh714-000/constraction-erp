'use client';
import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import api, { errMsg } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import ConfirmDialog from '@/components/ConfirmDialog';

const LABELS = {
  projects: 'Projects', tasks: 'Planning & Scheduling', siteReports: 'Site Management', employees: 'Employees & Labour',
  attendance: 'Attendance', payroll: 'Payroll', materials: 'Materials', stock: 'Stock Movement', purchaseRequests: 'Purchase Requests',
  quotations: 'Quotations', purchaseOrders: 'Purchase Orders', parties: 'Vendors & Clients', transactions: 'Finance & Accounts',
  quality: 'Quality', safety: 'Safety', equipment: 'Equipment', documents: 'Documents', reports: 'Reports & Analytics',
};
const ACTIONS = [['r', 'View'], ['c', 'Create'], ['u', 'Edit'], ['d', 'Delete']];

export default function RolesPage() {
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [role, setRole] = useState(null);
  const [perms, setPerms] = useState({});
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState(null);

  const load = (keep) => api.get('/roles').then((r) => {
    setData(r.data);
    const sel = keep || role || r.data.roles[0].role;
    setRole(sel);
    setPerms(r.data.roles.find((x) => x.role === sel).permissions);
    setDirty(false);
  }).catch((e) => setMsg({ type: 'error', text: errMsg(e) }));

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const current = useMemo(() => data?.roles.find((r) => r.role === role), [data, role]);

  const pick = (r) => {
    if (dirty) {
      setDialog({
        title: 'Discard unsaved changes?',
        message: 'You have unsaved permission edits for the current role.',
        confirmLabel: 'Discard',
        danger: true,
        onConfirm: () => {
          setDialog(null);
          setRole(r.role); setPerms(r.permissions); setDirty(false); setMsg(null);
        },
      });
      return;
    }
    setRole(r.role); setPerms(r.permissions); setDirty(false); setMsg(null);
  };

  // View is required for everything else: ticking Create/Edit/Delete ticks View, unticking View clears all
  const toggle = (mod, a) => {
    const set = new Set((perms[mod] || '').split('').filter(Boolean));
    if (set.has(a)) { if (a === 'r') set.clear(); else set.delete(a); } else { set.add(a); if (a !== 'r') set.add('r'); }
    setPerms({ ...perms, [mod]: ['r', 'c', 'u', 'd'].filter((x) => set.has(x)).join('') });
    setDirty(true);
  };
  const setRow = (mod, full) => { setPerms({ ...perms, [mod]: full ? 'rcud' : '' }); setDirty(true); };

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      const r = await api.put(`/roles/${role}`, { permissions: perms });
      await load(role);
      setMsg({ type: 'ok', text: r.data.message });
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
    finally { setSaving(false); }
  };

  const reset = () => {
    setDialog({
      title: 'Reset Role Permissions',
      message: `Reset ${current?.label || role} to factory default permissions?`,
      confirmLabel: 'Reset to default',
      danger: true,
      onConfirm: async () => {
        setDialog(null);
        try { const r = await api.post(`/roles/${role}/reset`); await load(role); setMsg({ type: 'ok', text: r.data.message }); }
        catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
      },
    });
  };

  if (!can('users', 'r')) return <p className="card p-6 text-red-600">Only Super Admin can manage roles & permissions.</p>;
  if (!data) return <p className="text-slate-500">{msg?.text || 'Loading…'}</p>;

  return (
    <div className="space-y-6">
      <div className="card border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <h1 className="page-title">Roles & Permissions</h1>
        <div className="mt-2 flex items-start gap-2.5">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D9AF35]" aria-hidden="true" />
          <p className="text-sm text-slate-500">Choose a role, tick what it can do in each module, then save. The server enforces the change immediately; the role's users see the new menu on their next page load.</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
        <div className="card h-fit space-y-1 border-t-[3px] border-t-[#0B1B36] p-2.5">
          {data.roles.map((r) => (
            <button key={r.role} onClick={() => pick(r)}
              className={clsx(
                'flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition duration-150',
                role === r.role
                  ? 'bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] font-semibold text-[#F6E3A1] shadow-sm ring-1 ring-[#D9AF35]/45'
                  : 'text-slate-600 hover:bg-[#F4F7FC] hover:text-[#0B1B36]'
              )}>
              <span>{r.label}</span>
              {role === r.role && <span className="h-1.5 w-1.5 rounded-full bg-[#F6E3A1]" />}
            </button>
          ))}
        </div>

        <div className="card overflow-hidden border-t-[3px] border-t-[#D9AF35]">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="text-2xl font-bold text-[#0B1B36]">{current?.label}</h2>
            <div className="ml-auto flex gap-2.5">
              <button className="btn-outline" onClick={reset}>Reset to default</button>
              <button className="btn-gold" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
          {msg && <p className={clsx('mx-6 mt-4 rounded-xl border px-4 py-2.5 text-sm font-medium', msg.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700')}>{msg.text}</p>}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="th">Module</th>
                  {ACTIONS.map(([, l]) => <th key={l} className="th text-center">{l}</th>)}
                  <th className="th text-center">All</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                {data.modules.map((m) => {
                  const v = perms[m] || '';
                  return (
                    <tr key={m}>
                      <td className="td font-bold text-[#0B1B36]">{LABELS[m] || m}</td>
                      {ACTIONS.map(([a, l]) => (
                        <td key={a} className="td text-center">
                          <input type="checkbox" className="h-5 w-5 cursor-pointer rounded-md accent-[#0B1B36]" checked={v.includes(a)} onChange={() => toggle(m, a)} aria-label={`${LABELS[m]} ${l}`} />
                        </td>
                      ))}
                      <td className="td text-center"><input type="checkbox" className="h-5 w-5 cursor-pointer rounded-md accent-[#D9AF35]" checked={v === 'rcud'} onChange={(e) => setRow(m, e.target.checked)} aria-label={`${LABELS[m]} all`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-[#DDE3EE] bg-[#F7F9FC] px-6 py-3.5 text-xs leading-relaxed text-slate-500">
            Tip: to create records a role also needs View on the related modules (for example a site report needs View on Projects and Materials). The Client role only ever sees its own projects, invoices and documents.
          </p>
        </div>
      </div>
      <ConfirmDialog open={!!dialog} {...(dialog || {})} onCancel={() => setDialog(null)} />
    </div>
  );
}
