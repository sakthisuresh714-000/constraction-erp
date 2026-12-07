'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Briefcase, CalendarDays, MapPin, Pencil, Phone, Printer, User, WalletCards } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { fmtDate, money, pretty } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import Badge from '@/components/Badge';
import PayslipModal from '@/components/PayslipModal';

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('attendance');
  const [payslip, setPayslip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get(`/employees/${id}/overview`);
      setData(r.data.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="space-y-6"><div className="skeleton h-40 rounded-3xl" /><div className="skeleton h-72 rounded-2xl" /></div>;
  if (error) return <div className="card p-6"><p className="text-red-600">{error}</p><Link href="/employees" className="btn-outline mt-4 inline-flex"><ArrowLeft size={16} /> Back to Employees</Link></div>;
  if (!data?.employee) return null;

  const { employee, attendance = [], leaves = [], payrolls = [], stats = {} } = data;

  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden border-[#D9AF35]/35 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] p-6 text-white sm:p-7">
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/employees" className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#F6E3A1] hover:bg-white/20">
              <ArrowLeft size={14} /> Back to Employees
            </Link>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="rounded-lg bg-[#D4AF37] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#14213D]">{employee.code}</span>
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">{employee.name}</h1>
              <Badge value={employee.type} />
              <Badge value={employee.status} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-[#CBD6E8]">
              {employee.designation && <span className="inline-flex items-center gap-1.5"><Briefcase size={13} className="text-[#D4AF37]" /> {employee.designation}</span>}
              {employee.department && <span className="inline-flex items-center gap-1.5"><User size={13} className="text-[#D4AF37]" /> {employee.department}</span>}
              {employee.phone && <span className="inline-flex items-center gap-1.5"><Phone size={13} className="text-[#D4AF37]" /> {employee.phone}</span>}
              {employee.project?.name && <span className="inline-flex items-center gap-1.5"><MapPin size={13} className="text-[#D4AF37]" /> {employee.project.name}</span>}
              {employee.joinDate && <span>Joined {fmtDate(employee.joinDate)}</span>}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            {can('employees', 'u') && (
              <Link href={`/employees/${employee._id}/edit`} className="btn-gold px-4 py-2 text-xs">
                <Pencil size={14} /> Edit Employee
              </Link>
            )}
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#CBD6E8]">
                {employee.type === 'staff' ? 'Monthly Salary' : 'Daily Wage'}
              </p>
              <p className="font-display text-2xl font-extrabold text-[#F6E3A1] tabular-nums">
                {money(employee.type === 'staff' ? employee.monthlySalary : employee.dailyWage)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ['Present Days', stats.present || 0],
          ['Half Days', stats.half_day || 0],
          ['Absent Days', stats.absent || 0],
          ['Leave Days', stats.leave || 0],
          ['Overtime Hours', stats.overtimeHours || 0],
        ].map(([label, val]) => (
          <div key={label} className="card border-t-[3px] border-t-[#14213D] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
            <p className="font-display mt-1 text-2xl font-extrabold text-[#14213D] tabular-nums">{val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#0B1B36]/10 bg-white p-2 shadow-sm">
        {[
          { id: 'attendance', label: `Attendance History (${attendance.length})`, icon: CalendarDays },
          { id: 'leaves', label: `Leave History (${leaves.length})`, icon: CalendarDays },
          { id: 'payroll', label: `Salary & Payslips (${payrolls.length})`, icon: WalletCards },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === t.id
                ? 'bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] text-[#F6E3A1] ring-1 ring-[#D4AF37]/45'
                : 'text-slate-600 hover:bg-[#F4F7FC] hover:text-[#14213D]'
            }`}
          >
            <t.icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'attendance' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><th className="th">Date</th><th className="th">Project</th><th className="th">Check-in</th><th className="th">Check-out</th><th className="th">Status</th><th className="th">OT Hours</th><th className="th">Approval</th></tr></thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                {attendance.length === 0 && <tr><td colSpan={7} className="td py-10 text-center text-slate-500">No attendance history found.</td></tr>}
                {attendance.map((a) => (
                  <tr key={a._id}>
                    <td className="td">{fmtDate(a.date)}</td>
                    <td className="td">{a.project?.name || 'Office / HQ'}</td>
                    <td className="td">{a.checkIn || '—'}</td>
                    <td className="td">{a.checkOut || '—'}</td>
                    <td className="td"><Badge value={a.status} /></td>
                    <td className="td tabular-nums">{a.overtimeHours || 0}</td>
                    <td className="td"><Badge value={a.approvalStatus || 'pending'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'leaves' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><th className="th">Date</th><th className="th">Approval</th><th className="th">Remarks</th></tr></thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                {leaves.length === 0 && <tr><td colSpan={3} className="td py-10 text-center text-slate-500">No leave records found.</td></tr>}
                {leaves.map((l) => (
                  <tr key={l._id}>
                    <td className="td">{fmtDate(l.date)}</td>
                    <td className="td"><Badge value={l.approvalStatus || 'pending'} /></td>
                    <td className="td">{l.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><th className="th">Payroll ID</th><th className="th">Period</th><th className="th">Paid Days</th><th className="th">OT Hours</th><th className="th">Base Pay</th><th className="th">OT Pay</th><th className="th">Gross Pay</th><th className="th">Status</th><th className="th text-right">Payslip</th></tr></thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                {payrolls.length === 0 && <tr><td colSpan={9} className="td py-10 text-center text-slate-500">No payroll generated yet.</td></tr>}
                {payrolls.map((p) => (
                  <tr key={p._id}>
                    <td className="td font-mono text-xs font-bold">{p.code}</td>
                    <td className="td">{p.month}/{p.year}</td>
                    <td className="td tabular-nums">{p.paidDays}</td>
                    <td className="td tabular-nums">{p.overtimeHours}</td>
                    <td className="td tabular-nums">{money(p.baseAmount)}</td>
                    <td className="td tabular-nums">{money(p.overtimeAmount)}</td>
                    <td className="td font-bold text-[#14213D] tabular-nums">{money(p.grossAmount)}</td>
                    <td className="td"><Badge value={p.status} /></td>
                    <td className="td text-right">
                      <button type="button" onClick={() => setPayslip(p)} className="btn-outline px-3 py-1.5 text-xs">
                        <Printer size={13} /> Payslip
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PayslipModal payroll={payslip} employee={employee} onClose={() => setPayslip(null)} />
    </div>
  );
}
