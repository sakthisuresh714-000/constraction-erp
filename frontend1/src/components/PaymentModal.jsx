'use client';
import { useEffect, useState } from 'react';
import { CreditCard, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money, pretty } from '@/lib/format';
import Badge from './Badge';

const MODES = [
  { value: 'neft', label: 'NEFT' },
  { value: 'rtgs', label: 'RTGS' },
  { value: 'upi', label: 'UPI' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
];

export default function PaymentModal({ tx, onClose, onSaved }) {
  const remaining = tx ? Math.max(0, Number(tx.amount || 0) - Number(tx.paidAmount || 0)) : 0;
  const [amount, setAmount] = useState(String(remaining || ''));
  const [mode, setMode] = useState('neft');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!tx) return undefined;
    const rem = Math.max(0, Number(tx.amount || 0) - Number(tx.paidAmount || 0));
    setAmount(String(rem));
    setMode(tx.paymentMode || 'neft');
    setDate(new Date().toISOString().slice(0, 10));
    setReference('');
    setNote('');
    setError('');
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tx, onClose]);

  if (!tx) return null;
  const canPay = tx.paymentStatus !== 'paid' && tx.sourceType !== 'payroll';

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      const r = await api.post(`/transactions/${tx._id}/pay`, {
        amount: Number(amount),
        mode,
        date,
        reference: reference || undefined,
        note: note || undefined,
      });
      onSaved(r.data.message || 'Payment recorded');
    } catch (err) { setError(errMsg(err)); }
    finally { setSaving(false); }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-modal-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card animate-modal w-full max-w-2xl overflow-hidden border-[#D9AF35]/35 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.8)]">
        <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] px-6 py-4 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#F6E3A1]"><CreditCard size={18} /></span>
            <div>
              <h2 id="pay-modal-title" className="text-xl font-bold text-white">Payment Settlement & History</h2>
              <p className="text-xs text-[#CBD6E8]">{tx.category} · {tx.party?.name || tx.project?.name || ''}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] hover:bg-white/20" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Amount</p>
              <p className="font-display mt-1 text-lg font-extrabold text-[#14213D] tabular-nums">{money(tx.amount)}</p>
            </div>
            <div className="rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">Paid So Far</p>
              <p className="font-display mt-1 text-lg font-extrabold text-emerald-700 tabular-nums">{money(tx.paidAmount || 0)}</p>
            </div>
            <div className="rounded-xl border border-[#DDE3EE] bg-[#FDF7E3]/60 p-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">Balance Due</p>
              <p className="font-display mt-1 text-lg font-extrabold text-[#9E2F26] tabular-nums">{money(remaining)}</p>
            </div>
          </div>

          {canPay && (
            <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#DDE3EE] bg-[#FAFBFD] p-4">
              <h3 className="text-sm font-bold text-[#14213D]">Record Partial / Full Payment</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="p-amt" className="label">Payment Amount (₹) *</label>
                  <input id="p-amt" type="number" step="0.01" min="0.01" max={remaining} required className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="p-mode" className="label">Payment Mode *</label>
                  <select id="p-mode" className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
                    {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="p-date" className="label">Payment Date</label>
                  <input id="p-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="p-ref" className="label">UTR / Cheque / Reference</label>
                  <input id="p-ref" className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. UTR123456" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="p-note" className="label">Note</label>
                  <input id="p-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional remarks" />
                </div>
              </div>
              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-gold px-5 py-2 text-xs">
                  {saving ? 'Recording…' : 'Record Payment'}
                </button>
              </div>
            </form>
          )}

          <div>
            <h3 className="mb-2 text-sm font-bold text-[#14213D]">Installment & Payment History</h3>
            {(!tx.payments || tx.payments.length === 0) ? (
              <p className="rounded-xl border border-dashed border-[#CFD7E5] p-4 text-center text-xs text-slate-500">No installment logs recorded yet.</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#DDE3EE]">
                <table className="w-full border-collapse text-xs">
                  <thead><tr><th className="th">Date</th><th className="th">Mode</th><th className="th">Reference</th><th className="th text-right">Amount</th></tr></thead>
                  <tbody className="divide-y divide-[#EDF1F7]">
                    {tx.payments.map((p, i) => (
                      <tr key={i}>
                        <td className="td">{fmtDate(p.date)}</td>
                        <td className="td"><Badge value={p.mode} /></td>
                        <td className="td font-mono">{p.reference || '—'}</td>
                        <td className="td text-right font-bold tabular-nums">{money(p.amount)}</td>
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
