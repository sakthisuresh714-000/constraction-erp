'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, PackageCheck, Pencil, Printer } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import Badge from '@/components/Badge';
import ConfirmDialog from '@/components/ConfirmDialog';

export default function PurchaseOrderDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = (msg, type = 'ok') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get(`/purchase-orders/${id}`);
      setPo(r.data.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="space-y-6"><div className="skeleton h-36 rounded-3xl" /><div className="skeleton h-80 rounded-2xl" /></div>;
  if (error) return <div className="card p-6"><p className="text-red-600">{error}</p><Link href="/purchase-orders" className="btn-outline mt-4 inline-flex"><ArrowLeft size={16} /> Back to Purchase Orders</Link></div>;
  if (!po) return null;

  const lineItems = Array.isArray(po.items) && po.items.length > 0
    ? po.items
    : [{ material: po.material, quantity: po.quantity, rate: po.rate, gstPercent: po.gstPercent || 0, discountPercent: po.discountPercent || 0, amount: po.amount }];

  const remaining = Math.max(0, Number(po.quantity || 0) - Number(po.receivedQty || 0));

  const approvePo = async () => {
    try {
      await api.put(`/purchase-orders/${po._id}`, { status: 'approved' });
      notify('Purchase order approved');
      load();
    } catch (e) { notify(errMsg(e), 'error'); }
  };

  const openReceive = () => {
    setDialog({
      title: `Receive Goods (GRN) · ${po.code}`,
      message: `Remaining balance to receive: ${remaining}. Recording GRN updates inventory and creates a payable finance entry.`,
      promptLabel: 'Quantity received now',
      promptDefault: remaining,
      confirmLabel: 'Post GRN',
      onConfirm: async (val) => {
        setDialog(null);
        try {
          const r = await api.post(`/purchase-orders/${po._id}/receive`, { quantity: Number(val) });
          notify(r.data.message || 'Goods received');
          load();
        } catch (e) { notify(errMsg(e), 'error'); }
      },
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/purchase-orders" className="btn-outline px-4 py-2 text-xs">
          <ArrowLeft size={15} /> Back to Purchase Orders
        </Link>
        <div className="flex flex-wrap gap-2">
          {can('purchaseOrders', 'u') && po.status === 'draft' && (
            <button type="button" onClick={approvePo} className="btn-primary px-4 py-2 text-xs">
              <CheckCircle2 size={15} /> Approve PO
            </button>
          )}
          {can('purchaseOrders', 'u') && ['approved', 'partially_received'].includes(po.status) && remaining > 0 && (
            <button type="button" onClick={openReceive} className="btn-gold px-4 py-2 text-xs">
              <PackageCheck size={15} /> Receive Goods (GRN)
            </button>
          )}
          {can('purchaseOrders', 'u') && po.receivedQty === 0 && (
            <Link href={`/purchase-orders/${po._id}/edit`} className="btn-outline px-4 py-2 text-xs">
              <Pencil size={15} /> Edit PO
            </Link>
          )}
          <button type="button" onClick={() => window.print()} className="btn-primary px-4 py-2 text-xs">
            <Printer size={15} /> Print Purchase Order
          </button>
        </div>
      </div>

      {/* Printable PO Document */}
      <div className="card overflow-hidden bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#14213D] pb-5">
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight text-[#14213D]">CONSTRUCTION ERP</p>
            <p className="text-xs font-bold uppercase tracking-widest text-[#9E7412]">Official Purchase Order</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-lg font-extrabold text-[#14213D]">{po.code}</p>
            <p className="text-xs text-slate-500">Issued: {fmtDate(po.createdAt)} {po.expectedDate ? `· Expected: ${fmtDate(po.expectedDate)}` : ''}</p>
            <div className="mt-1.5"><Badge value={po.status} /></div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Vendor Details</p>
            <p className="mt-1 text-base font-bold text-[#14213D]">{po.vendor?.name || '—'}</p>
            {po.vendor?.gstin && <p className="font-mono text-xs text-slate-600">GSTIN: {po.vendor.gstin}</p>}
            {po.vendor?.phone && <p className="text-xs text-slate-600">Phone: {po.vendor.phone}</p>}
            {po.vendor?.email && <p className="text-xs text-slate-600">Email: {po.vendor.email}</p>}
            {po.vendor?.address && <p className="mt-1 text-xs text-slate-500">{po.vendor.address}</p>}
          </div>
          <div className="rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Delivery Project & Site</p>
            <p className="mt-1 text-base font-bold text-[#14213D]">{po.project?.name || '—'}</p>
            <p className="font-mono text-xs text-slate-500">{po.project?.code}</p>
            {po.project?.location && <p className="mt-1 text-xs text-slate-600">{po.project.location}</p>}
            <p className="mt-2 text-xs font-semibold text-[#14213D]">Received: {po.receivedQty || 0} / {po.quantity} units</p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="mt-6 overflow-x-auto rounded-xl border border-[#DDE3EE]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="th">#</th>
                <th className="th">Material</th>
                <th className="th text-right">Qty</th>
                <th className="th text-right">Rate</th>
                <th className="th text-right">Disc %</th>
                <th className="th text-right">GST %</th>
                <th className="th text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F7]">
              {lineItems.map((it, idx) => (
                <tr key={idx}>
                  <td className="td text-slate-500">{idx + 1}</td>
                  <td className="td font-semibold text-[#14213D]">{it.material?.name || po.material?.name || 'Material'} <span className="text-xs text-slate-400">({it.material?.unit || po.material?.unit || ''})</span></td>
                  <td className="td text-right tabular-nums">{it.quantity}</td>
                  <td className="td text-right tabular-nums">{money(it.rate)}</td>
                  <td className="td text-right tabular-nums">{it.discountPercent || 0}%</td>
                  <td className="td text-right tabular-nums">{it.gstPercent || 0}%</td>
                  <td className="td text-right font-bold tabular-nums">{money(it.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Summary */}
        <div className="mt-6 flex flex-col items-end">
          <div className="w-full max-w-xs space-y-2 rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-4 text-sm">
            <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span className="font-semibold tabular-nums">{money(po.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Discount</span><span className="font-semibold text-emerald-700 tabular-nums">-{money(po.discountAmount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">GST</span><span className="font-semibold tabular-nums">{money(po.gstAmount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Freight</span><span className="font-semibold tabular-nums">{money(po.freightCharges)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Other Charges</span><span className="font-semibold tabular-nums">{money(po.otherCharges)}</span></div>
            <div className="flex justify-between border-t border-[#DDE3EE] pt-2 text-base font-extrabold text-[#14213D]">
              <span>Grand Total</span><span className="tabular-nums">{money(po.amount)}</span>
            </div>
          </div>
        </div>

        {po.note && (
          <div className="mt-6 rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-4 text-xs text-slate-600">
            <span className="font-bold uppercase text-[#14213D]">Terms / Note: </span>{po.note}
          </div>
        )}

        {/* GRN History */}
        <div className="mt-8 border-t border-[#DDE3EE] pt-6">
          <h2 className="mb-3 text-lg font-bold text-[#14213D]">Goods Receipt Notes (GRN)</h2>
          {(!po.grns || po.grns.length === 0) ? (
            <p className="text-sm text-slate-500">No goods received yet against this purchase order.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#DDE3EE]">
              <table className="w-full border-collapse text-sm">
                <thead><tr><th className="th">GRN No.</th><th className="th">Received Date</th><th className="th text-right">Quantity</th><th className="th">Received By</th><th className="th">Remarks</th></tr></thead>
                <tbody className="divide-y divide-[#EDF1F7]">
                  {po.grns.map((g, i) => (
                    <tr key={i}>
                      <td className="td font-mono text-xs font-bold text-[#14213D]">{g.grnNumber}</td>
                      <td className="td">{fmtDate(g.receivedDate)}</td>
                      <td className="td text-right font-bold tabular-nums">{g.quantity}</td>
                      <td className="td">{g.receivedBy?.name || '—'}</td>
                      <td className="td">{g.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog open={!!dialog} {...(dialog || {})} onCancel={() => setDialog(null)} />
      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-xl ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#060D1A]'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
