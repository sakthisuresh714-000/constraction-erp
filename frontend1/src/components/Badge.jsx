import clsx from 'clsx';
import { pretty } from '@/lib/format';

const GREEN = ['completed', 'paid', 'approved', 'received', 'active', 'present', 'available', 'resolved', 'closed', 'selected', 'IN', 'income', 'low', 'done', 'verified', 'passed'];
const RED = ['rejected', 'cancelled', 'absent', 'delayed', 'retired', 'high', 'inactive', 'OUT', 'expense', 'defect', 'maintenance', 'critical', 'overdue', 'failed'];
const NAVY = ['inspection', 'staff', 'labour', 'checklist', 'owned', 'rented', 'client', 'vendor', 'on_leave', 'leave', 'equipment', 'cash', 'upi', 'neft', 'rtgs', 'cheque', 'bank_transfer', 'submitted', 'revised'];

export default function Badge({ value }) {
  const tone = GREEN.includes(value) ? ['bg-[#E8F6EF] text-[#145A3D] ring-1 ring-inset ring-[#176143]/20', 'bg-[#229463] shadow-[0_0_6px_rgba(34,148,99,0.6)]']
    : RED.includes(value) ? ['bg-[#FDF0EE] text-[#9E2F26] ring-1 ring-inset ring-[#A4372E]/20', 'bg-[#D44E43] shadow-[0_0_6px_rgba(212,78,67,0.55)]']
    : NAVY.includes(value) ? ['bg-[#EEF2F7] text-[#32435C] ring-1 ring-inset ring-[#32435C]/15', 'bg-[#6F829E]']
    : ['bg-[#FDF7E3] text-[#8E670E] ring-1 ring-inset ring-[#D9AF35]/40', 'bg-[#D9AF35] shadow-[0_0_6px_rgba(217,175,53,0.65)]'];
  return (
    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold tracking-wide', tone[0])}>
      <span className={clsx('h-1.5 w-1.5 rounded-full', tone[1])} />
      {pretty(value)}
    </span>
  );
}
