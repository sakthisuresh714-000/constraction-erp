'use client';
import { useEffect, useState } from 'react';
import { Warehouse } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money } from '@/lib/format';

export default function SiteInventoryPanel({ projectFilter }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true); setError('');
    api.get('/stock/site-inventory', { params: { project: projectFilter || undefined } })
      .then((r) => setRows(r.data.data || []))
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [projectFilter]);

  if (loading) return <div className="card p-6"><div className="skeleton h-48 w-full rounded-xl" /></div>;
  if (error) return <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>;

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14213D] text-[#F6E3A1]"><Warehouse size={16} /></span>
          <div>
            <h2 className="text-base font-bold text-[#14213D]">Site-Wise Inventory Balance</h2>
            <p className="text-xs text-slate-500">Net inward minus site consumption per project & material</p>
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="th">Project / Site</th>
              <th className="th">Material</th>
              <th className="th text-right">Inward</th>
              <th className="th text-right">Consumed (Out)</th>
              <th className="th text-right">Site Balance</th>
              <th className="th text-right">Est. Value</th>
              <th className="th">Last Movement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF1F7]">
            {rows.length === 0 && (
              <tr><td colSpan={7} className="td py-10 text-center text-slate-500">No project-linked stock movements recorded yet.</td></tr>
            )}
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="td font-bold text-[#14213D]">{r.project ? `${r.project.code} · ${r.project.name}` : '—'}</td>
                <td className="td">{r.material?.name || '—'} <span className="text-xs text-slate-400">({r.material?.unit || ''})</span></td>
                <td className="td text-right text-emerald-700 tabular-nums">{r.inward}</td>
                <td className="td text-right text-[#9E2F26] tabular-nums">{r.outward}</td>
                <td className="td text-right font-extrabold text-[#14213D] tabular-nums">{r.balance}</td>
                <td className="td text-right font-semibold tabular-nums">{money(Math.max(0, r.balance) * Number(r.material?.rate || 0))}</td>
                <td className="td">{fmtDate(r.lastMoved)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
