'use client';
import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import api, { errMsg } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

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
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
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

  const reset = async () => {
    if (!window.confirm('Reset this role to the default permissions?')) return;
    try { const r = await api.post(`/roles/${role}/reset`); await load(role); setMsg({ type: 'ok', text: r.data.message }); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };

  if (!can('users', 'r')) return <p className="card p-6 text-red-600">Only Super Admin can manage roles & permissions.</p>;
  if (!data) return <p className="text-slate-500">{msg?.text || 'Loading…'}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Roles & Permissions</h1>
        <p className="text-sm text-slate-500">Choose a role, tick what it can do in each module, then save. The server enforces the change immediately; the role's users see the new menu on their next page load.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
        <div className="card h-fit p-2">
          {data.roles.map((r) => (
            <button key={r.role} onClick={() => pick(r)}
              className={clsx('block w-full rounded-lg px-3 py-2 text-left text-sm transition', role === r.role ? 'bg-[#D9AF35]/[0.08] font-semibold text-navy ring-1 ring-[#D9AF35]/25' : 'text-slate-600 hover:bg-slate-100 hover:text-navy')}>{r.label}</button>
          ))}
        </div>

        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
            <h2 className="text-2xl font-semibold text-navy">{current?.label}</h2>
            <div className="ml-auto flex gap-2">
              <button className="btn-outline" onClick={reset}>Reset to default</button>
              <button className="btn-primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
          {msg && <p className={clsx('mx-5 mt-3 rounded-lg px-3 py-2 text-sm', msg.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700')}>{msg.text}</p>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="th">Module</th>
                  {ACTIONS.map(([, l]) => <th key={l} className="th text-center">{l}</th>)}
                  <th className="th text-center">All</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.modules.map((m) => {
                  const v = perms[m] || '';
                  return (
                    <tr key={m} className="hover:bg-slate-50">
                      <td className="td font-medium text-navy">{LABELS[m] || m}</td>
                      {ACTIONS.map(([a, l]) => (
                        <td key={a} className="td text-center">
                          <input type="checkbox" className="h-5 w-5 accent-[#D9AF35]" checked={v.includes(a)} onChange={() => toggle(m, a)} aria-label={`${LABELS[m]} ${l}`} />
                        </td>
                      ))}
                      <td className="td text-center"><input type="checkbox" className="h-5 w-5 accent-[#D9AF35]" checked={v === 'rcud'} onChange={(e) => setRow(m, e.target.checked)} aria-label={`${LABELS[m]} all`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
            Tip: to create records a role also needs View on the related modules (for example a site report needs View on Projects and Materials). The Client role only ever sees its own projects, invoices and documents.
          </p>
        </div>
      </div>
    </div>
  );
}
