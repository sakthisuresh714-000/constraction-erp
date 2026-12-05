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
      <div className="card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <span className="mt-2 block h-1 w-10 rounded-full bg-gradient-to-r from-[#D9AF35] to-[#F6E3A1]" aria-hidden="true" />
        </div>
        <button className="btn-gold" onClick={exportCsv} disabled={!data?.rows?.length}><Download size={16} /> Export CSV</button>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#0B1B36]/10 bg-white p-2 shadow-sm">
        {tabs.map((t) => (
          <button key={t.type} onClick={() => setType(t.type)}
            className={clsx(
              'rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-150',
              type === t.type
                ? 'bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] text-[#F6E3A1] shadow-sm ring-1 ring-[#D9AF35]/45'
                : 'text-slate-600 hover:bg-[#F4F7FC] hover:text-[#0B1B36]'
            )}>{t.label}</button>
        ))}
      </div>

      {current?.dates && (
        <div className="card flex flex-wrap items-end gap-4 p-4 sm:px-5">
          <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
      )}

      {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      <div className="card overflow-hidden border-t-[3px] border-t-[#0B1B36]">
        <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
          <span className="font-display text-xl font-bold text-[#0B1B36]">{data?.title || 'Report'}</span>
          <span className="h-2 w-2 rounded-full bg-[#D9AF35]" aria-hidden="true" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr>{data?.columns.map((c) => <th key={c.key} className="th">{c.label}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#EDF1F7]">
              {loading && (
                <>
                  <tr className="sr-only"><td colSpan={8}>Loading…</td></tr>
                  {Array.from({ length: 5 }, (_, r) => (
                    <tr key={`sk-${r}`}>
                      {Array.from({ length: data?.columns?.length || 6 }, (__, c) => (
                        <td key={c} className="td"><div className="skeleton h-4 w-full max-w-[120px] rounded-md" /></td>
                      ))}
                    </tr>
                  ))}
                </>
              )}
              {!loading && data?.rows.length === 0 && <tr><td className="td py-12 text-center text-slate-500" colSpan={8}>No data for this report.</td></tr>}
              {!loading && data?.rows.map((row, i) => (
                <tr key={i} className={clsx(row.project === 'TOTAL' && 'border-t-2 border-[#D9AF35]/60 bg-[#FDF7E3]/75 font-bold text-[#0B1B36]')}>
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
