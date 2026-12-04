'use client';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import clsx from 'clsx';
import api, { errMsg } from '@/lib/api';
import { REPORTS } from '@/lib/modules';
import { useAuth } from '@/context/AuthContext';
import Cell from '@/components/Cell';

export default function ReportsPage() {
  const { can } = useAuth();
  const tabs = REPORTS.filter((r) => can(r.perm, 'r')); // only reports this role may see
  const [type, setType] = useState(tabs[0]?.type);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const current = tabs.find((t) => t.type === type);

  useEffect(() => {
    if (!type) return;
    setLoading(true); setError('');
    api.get(`/reports/${type}`, { params: { from: from || undefined, to: to || undefined } })
      .then((r) => setData(r.data)).catch((e) => { setData(null); setError(errMsg(e)); }).finally(() => setLoading(false));
  }, [type, from, to]);

  const exportCsv = () => {
    if (!data) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [data.columns.map((c) => esc(c.label)).join(','), ...data.rows.map((r) => data.columns.map((c) => esc(r[c.key])).join(','))];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = `${type}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  if (tabs.length === 0) return <p className="card p-6 text-slate-600">No reports are available for your role.</p>;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Reports & Analytics</h1>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.type} onClick={() => setType(t.type)}
            className={clsx('rounded-full px-4 py-1.5 text-sm font-medium transition', type === t.type ? 'bg-navy text-white shadow-sm' : 'bg-white text-slate-600 ring-1 ring-[#E3E7EE] hover:text-navy hover:ring-[#12315F]/40')}>{t.label}</button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {current?.dates && <>
          <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </>}
        <button className="btn-outline ml-auto" onClick={exportCsv} disabled={!data?.rows?.length}><Download size={16} /> Export CSV</button>
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="card overflow-hidden">
        <div className="border-b border-[#E3E7EE] px-6 py-4 font-display text-xl font-semibold text-navy">{data?.title || 'Report'}</div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr>{data?.columns.map((c) => <th key={c.key} className="th">{c.label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading && <tr><td className="td text-center text-slate-500" colSpan={8}>Loading…</td></tr>}
              {!loading && data?.rows.length === 0 && <tr><td className="td py-10 text-center text-slate-500" colSpan={8}>No data for this report.</td></tr>}
              {!loading && data?.rows.map((row, i) => (
                <tr key={i} className={clsx('hover:bg-slate-50', row.project === 'TOTAL' && 'bg-slate-100 font-semibold')}>
                  {data.columns.map((c) => <td key={c.key} className="td"><Cell col={c} row={row} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
