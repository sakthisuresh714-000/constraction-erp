'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, CheckSquare, ClipboardList, Clock, FileSpreadsheet, Receipt, ShoppingCart, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money } from '@/lib/format';
import Badge from '@/components/Badge';

export default function ApprovalsCenterPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const notify = (msg, type = 'ok') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get('/dashboard/approvals');
      setData(r.data.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (fn, msg) => {
    try {
      await fn();
      notify(msg);
      load();
    } catch (e) { notify(errMsg(e), 'error'); }
  };

  if (loading) return <div className="space-y-4"><div className="skeleton h-28 rounded-2xl" /><div className="skeleton h-64 rounded-2xl" /></div>;
  if (error) return <p className="card p-6 text-red-600">{error}</p>;

  const { purchaseRequests = [], purchaseOrders = [], attendance = [], contractorBills = [], boqs = [] } = data || {};
  const totalCount = purchaseRequests.length + purchaseOrders.length + attendance.length + contractorBills.length + boqs.length;

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14213D] text-[#F6E3A1]"><CheckSquare size={22} /></span>
          <div>
            <h1 className="page-title">Approvals Center</h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {totalCount} pending {totalCount === 1 ? 'item' : 'items'} awaiting your review
            </p>
          </div>
        </div>
      </div>

      {totalCount === 0 && (
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <CheckSquare size={32} className="mb-3 text-[#D4AF37]" />
          <p className="font-display text-xl font-bold text-[#14213D]">All caught up</p>
          <p className="mt-1 text-sm text-slate-500">There are no pending approvals assigned to your role right now.</p>
        </div>
      )}

      {purchaseRequests.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14213D]"><ClipboardList size={17} className="text-[#D4AF37]" /> Pending Purchase Requests ({purchaseRequests.length})</h2>
            <Link href="/purchase-requests" className="text-xs font-bold text-[#14213D] hover:underline">Open PRs</Link>
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {purchaseRequests.map((r) => (
              <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                <div>
                  <p className="font-bold text-[#14213D]">{r.code} · {r.project?.name}</p>
                  <p className="text-xs text-slate-500">{r.material?.name} · Qty: {r.quantity} {r.material?.unit} · By {r.createdBy?.name}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => act(() => api.put(`/purchase-requests/${r._id}`, { status: 'approved' }), `${r.code} approved`)} className="btn-gold px-3 py-1.5 text-xs"><Check size={13} /> Approve</button>
                  <button type="button" onClick={() => act(() => api.put(`/purchase-requests/${r._id}`, { status: 'rejected' }), `${r.code} rejected`)} className="btn-outline px-3 py-1.5 text-xs text-red-700"><X size={13} /> Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {purchaseOrders.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14213D]"><ShoppingCart size={17} className="text-[#D4AF37]" /> Draft Purchase Orders ({purchaseOrders.length})</h2>
            <Link href="/purchase-orders" className="text-xs font-bold text-[#14213D] hover:underline">Open POs</Link>
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {purchaseOrders.map((po) => (
              <div key={po._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                <div>
                  <p className="font-bold text-[#14213D]">{po.code} · {po.vendor?.name}</p>
                  <p className="text-xs text-slate-500">{po.project?.name} · Total: {money(po.amount)}</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/purchase-orders/${po._id}`} className="btn-outline px-3 py-1.5 text-xs">View</Link>
                  <button type="button" onClick={() => act(() => api.put(`/purchase-orders/${po._id}`, { status: 'approved' }), `${po.code} approved`)} className="btn-gold px-3 py-1.5 text-xs"><Check size={13} /> Approve PO</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {contractorBills.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14213D]"><Receipt size={17} className="text-[#D4AF37]" /> Contractor Bills Pending Approval ({contractorBills.length})</h2>
            <Link href="/contractor-bills" className="text-xs font-bold text-[#14213D] hover:underline">Open Bills</Link>
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {contractorBills.map((b) => (
              <div key={b._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                <div>
                  <p className="font-bold text-[#14213D]">{b.code} · {b.contractor?.name}</p>
                  <p className="text-xs text-slate-500">{b.project?.name} · Net Payable: {money(b.netPayable)} · {fmtDate(b.billDate)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => act(() => api.put(`/contractor-bills/${b._id}`, { status: 'approved' }), `${b.code} approved`)} className="btn-gold px-3 py-1.5 text-xs"><Check size={13} /> Approve</button>
                  <button type="button" onClick={() => act(() => api.put(`/contractor-bills/${b._id}`, { status: 'rejected' }), `${b.code} rejected`)} className="btn-outline px-3 py-1.5 text-xs text-red-700"><X size={13} /> Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {boqs.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14213D]"><FileSpreadsheet size={17} className="text-[#D4AF37]" /> Draft BOQs ({boqs.length})</h2>
            <Link href="/boq" className="text-xs font-bold text-[#14213D] hover:underline">Open BOQs</Link>
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {boqs.map((b) => (
              <div key={b._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                <div>
                  <p className="font-bold text-[#14213D]">{b.code} · {b.title} (v{b.revision})</p>
                  <p className="text-xs text-slate-500">{b.project?.name} · Estimated: {money(b.estimatedTotal)}</p>
                </div>
                <button type="button" onClick={() => act(() => api.put(`/boq/${b._id}`, { status: 'approved' }), `${b.code} approved`)} className="btn-gold px-3 py-1.5 text-xs"><Check size={13} /> Approve BOQ</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {attendance.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#DDE3EE] bg-[#FAFBFD] px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14213D]"><Clock size={17} className="text-[#D4AF37]" /> Pending Attendance ({attendance.length})</h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => act(() => api.post('/attendance/approve', { ids: attendance.map((a) => a._id), status: 'approved' }), 'All listed attendance approved')} className="btn-gold px-3 py-1.5 text-xs">
                Approve All Listed
              </button>
              <Link href="/attendance" className="btn-outline px-3 py-1.5 text-xs">Open Console</Link>
            </div>
          </div>
          <div className="divide-y divide-[#EDF1F7]">
            {attendance.slice(0, 15).map((a) => (
              <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
                <div className="flex items-center gap-3">
                  <Badge value={a.status} />
                  <div>
                    <p className="font-bold text-[#14213D]">{a.employee?.name} ({a.employee?.code})</p>
                    <p className="text-xs text-slate-500">{fmtDate(a.date)} · {a.project?.name || 'Office'}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => act(() => api.post('/attendance/approve', { ids: [a._id], status: 'approved' }), 'Approved')} className="btn-outline px-2.5 py-1 text-xs text-emerald-700"><Check size={13} /> Approve</button>
                  <button type="button" onClick={() => act(() => api.post('/attendance/approve', { ids: [a._id], status: 'rejected' }), 'Rejected')} className="btn-outline px-2.5 py-1 text-xs text-red-700"><X size={13} /> Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-xl ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#060D1A]'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
