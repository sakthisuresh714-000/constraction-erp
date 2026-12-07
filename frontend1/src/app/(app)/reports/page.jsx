'use client';
import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import clsx from 'clsx';
import api, { errMsg } from '@/lib/api';
import { REPORTS } from '@/lib/modules';
import { fmtDate } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import Cell from '@/components/Cell';

export default function ReportsPage() {
  const { can, user } = useAuth();
  const isClient = user?.role === 'client';
  const tabs = REPORTS.filter((r) => can(r.perm, 'r') && !(isClient && ['budget-vs-actual', 'project-expenses', 'profit-loss', 'pending-payments'].includes(r.type)));
  const [type, setType] = useState(tabs[0]?.type);
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const current = tabs.find((t) => t.type === type);

  useEffect(() => {
    if (!can('projects', 'r')) return;
    api.get('/projects', { params: { limit: 500 } }).then((r) => setProjects(r.data.data || [])).catch(() => setProjects([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!type) return;
    setLoading(true); setError('');
    api.get(`/reports/${type}`, {
      params: {
        from: from || undefined,
        to: to || undefined,
        project: project || undefined,
      },
    })
      .then((r) => setData(r.data))
      .catch((e) => { setData(null); setError(errMsg(e)); })
      .finally(() => setLoading(false));
  }, [type, from, to, project]);

  const formatRaw = (c, v) => {
    if (v === undefined || v === null) return '';
    if (c.type === 'date') return fmtDate(v);
    return v;
  };

  const exportCsv = () => {
    if (!data) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      data.columns.map((c) => esc(c.label)).join(','),
      ...data.rows.map((r) => data.columns.map((c) => esc(formatRaw(c, r[c.key]))).join(',')),
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = `${type}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const exportExcel = () => {
    if (!data) return;
    const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const head = data.columns.map((c) => `<th style="background:#14213D;color:#F6E3A1;font-weight:bold;padding:6px;">${escHtml(c.label)}</th>`).join('');
    const body = data.rows.map((r) => `<tr>${data.columns.map((c) => `<td style="padding:5px;border:1px solid #d1d5db;">${escHtml(formatRaw(c, r[c.key]))}</td>`).join('')}</tr>`).join('');
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8" /></head><body><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'application/vnd.ms-excel' }));
    const a = document.createElement('a'); a.href = url; a.download = `${type}.xls`; a.click(); URL.revokeObjectURL(url);
  };

  if (tabs.length === 0) return <p className="card p-6 text-slate-600">No reports are available for your role.</p>;

  return (
    <div className="space-y-6">
      <div className="no-print card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <span className="mt-2 block h-1 w-10 rounded-full bg-gradient-to-r from-[#D9AF35] to-[#F6E3A1]" aria-hidden="true" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-outline text-xs" onClick={exportCsv} disabled={!data?.rows?.length}><Download size={15} /> CSV</button>
          <button className="btn-outline text-xs" onClick={exportExcel} disabled={!data?.rows?.length}><FileSpreadsheet size={15} /> Excel (.xls)</button>
          <button className="btn-gold text-xs" onClick={() => window.print()} disabled={!data?.rows?.length}><Printer size={15} /> Print / PDF</button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-2 rounded-2xl border border-[#0B1B36]/10 bg-white p-2 shadow-sm">
        {tabs.map((t) => (
          <button key={t.type} onClick={() => setType(t.type)}
            className={clsx(
              'rounded-xl px-3.5 py-2 text-xs font-semibold transition duration-150 sm:text-sm',
              type === t.type
                ? 'bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] text-[#F6E3A1] shadow-sm ring-1 ring-[#D9AF35]/45'
                : 'text-slate-600 hover:bg-[#F4F7FC] hover:text-[#0B1B36]'
            )}>{t.label}</button>
        ))}
      </div>

      <div className="no-print card flex flex-wrap items-end gap-4 p-4 sm:px-5">
        {projects.length > 0 && (
          <div className="min-w-[13rem] flex-1 sm:max-w-xs">
            <label className="label" htmlFor="rep-proj">Project Filter</label>
            <select id="rep-proj" className="input" value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">All accessible projects</option>
              {projects.map((p) => <option key={p._id} value={p._id}>{p.code} · {p.name}</option>)}
            </select>
          </div>
        )}
        {current?.dates && (
          <>
            <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </>
        )}
        {(project || from || to) && (
          <button type="button" onClick={() => { setProject(''); setFrom(''); setTo(''); }} className="btn-outline py-2.5 text-xs">
            Reset Filters
          </button>
        )}
      </div>

      {error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      <div className="card overflow-hidden border-t-[3px] border-t-[#0B1B36]">
        <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
          <div>
            <span className="font-display text-xl font-bold text-[#0B1B36]">{data?.title || 'Report'}</span>
            {data?.rows && <p className="text-xs text-slate-500">{data.rows.length} row(s) · Generated {new Date().toLocaleDateString('en-IN')}</p>}
          </div>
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
                <tr key={i} className={clsx((row.project === 'TOTAL' || row.material === 'TOTAL') && 'border-t-2 border-[#D9AF35]/60 bg-[#FDF7E3]/75 font-bold text-[#0B1B36]')}>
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
