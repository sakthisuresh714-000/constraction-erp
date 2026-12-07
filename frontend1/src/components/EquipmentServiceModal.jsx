'use client';
import { useEffect, useState } from 'react';
import { Wrench, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money } from '@/lib/format';

export default function EquipmentServiceModal({ equipment, onClose, onSaved }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [type, setType] = useState('Scheduled Service');
  const [cost, setCost] = useState('0');
  const [nextMaintenance, setNextMaintenance] = useState('');
  const [status, setStatus] = useState('available');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!equipment) return undefined;
    setDate(new Date().toISOString().slice(0, 10));
    setType('Scheduled Service');
    setCost('0');
    setNextMaintenance('');
    setStatus(equipment.status === 'maintenance' ? 'available' : equipment.status || 'available');
    setRemarks('');
    setError('');
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [equipment, onClose]);

  if (!equipment) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      const r = await api.post(`/equipment/${equipment._id}/maintenance`, {
        date,
        type,
        cost: Number(cost || 0),
        nextMaintenance: nextMaintenance || undefined,
        status,
        remarks: remarks || undefined,
      });
      onSaved(r.data.message || 'Maintenance logged');
    } catch (err) { setError(errMsg(err)); }
    finally { setSaving(false); }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eqp-svc-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card animate-modal w-full max-w-2xl overflow-hidden border-[#D9AF35]/35 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.8)]">
        <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] px-6 py-4 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#F6E3A1]"><Wrench size={18} /></span>
            <div>
              <h2 id="eqp-svc-title" className="text-xl font-bold text-white">Equipment Maintenance & Schedule</h2>
              <p className="text-xs text-[#CBD6E8]">{equipment.code} · {equipment.name}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] hover:bg-white/20" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#DDE3EE] bg-[#FAFBFD] p-4">
            <h3 className="text-sm font-bold text-[#14213D]">Log Maintenance Service</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Service Date *</label>
                <input type="date" required className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="label">Service Type</label>
                <input className="input" value={type} onChange={(e) => setType(e.target.value)} placeholder="Scheduled / Breakdown / Calibration" />
              </div>
              <div>
                <label className="label">Next Scheduled Service</label>
                <input type="date" className="input" value={nextMaintenance} onChange={(e) => setNextMaintenance(e.target.value)} />
              </div>
              <div>
                <label className="label">Service Cost (₹)</label>
                <input type="number" min="0" step="0.01" className="input" value={cost} onChange={(e) => setCost(e.target.value)} />
              </div>
              <div>
                <label className="label">Post-Service Status</label>
                <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="available">Available</option>
                  <option value="in_use">In Use</option>
                  <option value="maintenance">In Maintenance</option>
                </select>
              </div>
              <div>
                <label className="label">Remarks</label>
                <input className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Parts replaced, technician..." />
              </div>
            </div>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-gold px-4 py-2 text-xs">{saving ? 'Saving…' : 'Save Maintenance Log'}</button>
            </div>
          </form>

          <div>
            <h3 className="mb-2 text-sm font-bold text-[#14213D]">Service History ({equipment.maintenanceLogs?.length || 0})</h3>
            {(!equipment.maintenanceLogs || equipment.maintenanceLogs.length === 0) ? (
              <p className="rounded-xl border border-dashed border-[#CFD7E5] p-4 text-center text-xs text-slate-500">No maintenance logs recorded yet.</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#DDE3EE]">
                <table className="w-full border-collapse text-xs">
                  <thead><tr><th className="th">Date</th><th className="th">Type</th><th className="th">Next Due</th><th className="th text-right">Cost</th><th className="th">Remarks</th></tr></thead>
                  <tbody className="divide-y divide-[#EDF1F7]">
                    {[...equipment.maintenanceLogs].reverse().map((l, i) => (
                      <tr key={i}>
                        <td className="td">{fmtDate(l.date)}</td>
                        <td className="td font-semibold">{l.type}</td>
                        <td className="td">{fmtDate(l.nextMaintenance)}</td>
                        <td className="td text-right font-bold tabular-nums">{money(l.cost || 0)}</td>
                        <td className="td">{l.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
