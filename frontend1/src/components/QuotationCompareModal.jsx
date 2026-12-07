'use client';
import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Scale, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money } from '@/lib/format';
import Badge from './Badge';

export default function QuotationCompareModal({ open, onClose, onCreated }) {
  const [prs, setPrs] = useState([]);
  const [prId, setPrId] = useState('');
  const [cmp, setCmp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [creatingId, setCreatingId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    api.get('/purchase-requests', { params: { status: 'approved', limit: 200 } })
      .then((r) => {
        const list = r.data.data || [];
        setPrs(list);
        if (list.length && !prId) setPrId(list[0]._id);
      })
      .catch(() => setPrs([]));
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !prId) { setCmp(null); return; }
    setLoading(true); setError('');
    api.get('/quotations/compare', { params: { purchaseRequest: prId } })
      .then((r) => setCmp(r.data.data))
      .catch((e) => { setCmp(null); setError(errMsg(e)); })
      .finally(() => setLoading(false));
  }, [open, prId]);

  if (!open) return null;

  const createPo = async (q) => {
    setCreatingId(q._id); setError('');
    try {
      const r = await api.post(`/quotations/${q._id}/create-po`);
      onCreated(r.data.message || 'Purchase order created');
    } catch (e) { setError(errMsg(e)); }
    finally { setCreatingId(''); }
  };

  const quotes = cmp?.quotations || [];
  const lowestId = quotes.length ? quotes[0]._id : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cmp-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card animate-modal w-full max-w-5xl overflow-hidden border-[#D9AF35]/35 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.8)]">
        <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] px-6 py-4 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4AF37]/20 text-[#F6E3A1]"><Scale size={18} /></span>
            <div>
              <h2 id="cmp-title" className="text-xl font-bold text-white">Side-by-Side Quotation Comparison</h2>
              <p className="text-xs text-[#CBD6E8]">Compare vendor rates, GST, freight, and delivery timelines per approved PR</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] hover:bg-white/20" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cmp-pr" className="label">Approved Purchase Request</label>
              <select id="cmp-pr" className="input" value={prId} onChange={(e) => setPrId(e.target.value)}>
                <option value="">— Select Purchase Request —</option>
                {prs.map((p) => (
                  <option key={p._id} value={p._id}>{p.code} · {p.project?.name || ''} · {p.material?.name || ''} ({p.quantity})</option>
                ))}
              </select>
            </div>
            {cmp?.purchaseRequest && (
              <div className="rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-3.5 text-xs">
                <p className="font-bold text-[#14213D]">{cmp.purchaseRequest.code} · {cmp.purchaseRequest.project?.name}</p>
                <p className="mt-1 text-slate-600">
                  Material: <strong>{cmp.purchaseRequest.material?.name}</strong> · Qty: <strong>{cmp.purchaseRequest.quantity} {cmp.purchaseRequest.material?.unit}</strong>
                </p>
              </div>
            )}
          </div>

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-52 rounded-2xl" />)}</div>
          ) : quotes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#CFD7E5] p-10 text-center text-sm text-slate-500">
              {prId ? 'No quotations received for this purchase request yet.' : 'Select an approved purchase request to compare vendor quotes.'}
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {quotes.map((q) => {
                const isBest = q._id === lowestId;
                return (
                  <div key={q._id} className={`flex flex-col rounded-2xl border p-5 transition ${isBest ? 'border-[#D4AF37] bg-[#FDF7E3]/40 shadow-md' : 'border-[#DDE3EE] bg-white'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#14213D]">{q.vendor?.name || 'Vendor'}</p>
                        {q.vendor?.gstin && <p className="font-mono text-[11px] text-slate-500">GSTIN: {q.vendor.gstin}</p>}
                      </div>
                      {isBest ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#14213D] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F6E3A1]">
                          <Award size={11} /> Lowest Quote
                        </span>
                      ) : <Badge value={q.status} />}
                    </div>

                    <dl className="mt-4 space-y-2 border-t border-[#EDF1F7] pt-3 text-xs">
                      <div className="flex justify-between"><dt className="text-slate-500">Unit Rate</dt><dd className="font-semibold text-[#14213D] tabular-nums">{money(q.rate)}</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd className="font-semibold tabular-nums">{q.discountPercent || 0}%</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">GST</dt><dd className="font-semibold tabular-nums">{q.gstPercent || 0}%</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">Freight</dt><dd className="font-semibold tabular-nums">{money(q.freightCharges || 0)}</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd className="font-semibold">{q.deliveryDays ? `${q.deliveryDays} days` : '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-slate-500">Valid Till</dt><dd className="font-semibold">{fmtDate(q.validTill)}</dd></div>
                    </dl>

                    <div className="mt-4 flex items-center justify-between border-t border-[#DDE3EE] pt-3">
                      <span className="text-xs font-bold uppercase text-slate-500">Landed Total</span>
                      <span className="font-display text-lg font-extrabold text-[#14213D] tabular-nums">{money(q.totalAmount)}</span>
                    </div>

                    {q.status !== 'rejected' && cmp?.purchaseRequest?.status === 'approved' && (
                      <button
                        type="button"
                        disabled={!!creatingId}
                        onClick={() => createPo(q)}
                        className="btn-gold mt-4 w-full py-2 text-xs"
                      >
                        <CheckCircle2 size={14} /> {creatingId === q._id ? 'Creating PO…' : 'Select & Create PO'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
