'use client';
import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { fmtDate, money } from '@/lib/format';
import Badge from './Badge';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function PayslipModal({ payroll, employee, onClose }) {
  useEffect(() => {
    if (!payroll) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payroll, onClose]);

  if (!payroll) return null;
  const emp = employee || payroll.employee || {};
  const monthName = MONTHS[(Number(payroll.month) || 1) - 1] || payroll.month;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payslip-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card animate-modal w-full max-w-2xl overflow-hidden border-[#D9AF35]/35 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.8)]">
        <div className="no-print relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] px-6 py-4 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
          <div>
            <h2 id="payslip-title" className="text-xl font-bold text-white">Salary & Wage Payslip</h2>
            <p className="text-xs text-[#CBD6E8]">{payroll.code} · {monthName} {payroll.year}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="btn-gold px-3.5 py-1.5 text-xs">
              <Printer size={14} /> Print Payslip
            </button>
            <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] hover:bg-white/20" aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="space-y-6 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#14213D] pb-4">
            <div>
              <p className="font-display text-2xl font-extrabold tracking-tight text-[#14213D]">CONSTRUCTION ERP</p>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#9E7412]">Official Monthly Payslip</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-sm font-bold text-[#14213D]">{payroll.code}</p>
              <p className="text-xs font-semibold text-slate-600">Period: {monthName} {payroll.year}</p>
              <div className="mt-1"><Badge value={payroll.status} /></div>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-[#DDE3EE] bg-[#FAFBFD] p-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Employee</p>
              <p className="mt-0.5 text-sm font-bold text-[#14213D]">{emp.name || '—'}</p>
              <p className="text-xs text-slate-500">{emp.code || ''} {emp.designation ? `· ${emp.designation}` : ''}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Category & Project</p>
              <p className="mt-0.5 text-sm font-semibold capitalize text-[#14213D]">{emp.type || 'staff'}</p>
              <p className="text-xs text-slate-500">{payroll.project?.name || 'Head Office / General'}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Approved Attendance Days</p>
              <p className="mt-0.5 text-sm font-bold text-[#14213D] tabular-nums">{payroll.paidDays ?? 0} days</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Overtime Hours (1.5x)</p>
              <p className="mt-0.5 text-sm font-bold text-[#14213D] tabular-nums">{payroll.overtimeHours ?? 0} hrs</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DDE3EE]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="th">Earnings Component</th>
                  <th className="th text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                <tr>
                  <td className="td font-medium">{emp.type === 'labour' ? `Base Wages (${payroll.paidDays} days × ${money(emp.dailyWage || 0)})` : 'Monthly Base Salary'}</td>
                  <td className="td text-right font-semibold tabular-nums">{money(payroll.baseAmount)}</td>
                </tr>
                <tr>
                  <td className="td font-medium">Overtime Pay ({payroll.overtimeHours || 0} hrs @ 1.5×)</td>
                  <td className="td text-right font-semibold tabular-nums">{money(payroll.overtimeAmount)}</td>
                </tr>
                <tr className="bg-[#FDF7E3]/70">
                  <td className="td font-display text-base font-extrabold text-[#14213D]">Net / Gross Payable</td>
                  <td className="td text-right font-display text-lg font-extrabold text-[#14213D] tabular-nums">{money(payroll.grossAmount)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DDE3EE] pt-4 text-xs text-slate-500">
            <span>Generated: {fmtDate(payroll.createdAt)}</span>
            <span>{payroll.paidAt ? `Paid on: ${fmtDate(payroll.paidAt)}` : 'Payment pending settlement'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
