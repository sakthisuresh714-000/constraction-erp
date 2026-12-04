import clsx from 'clsx';
import { pretty } from '@/lib/format';

const GREEN = ['completed', 'paid', 'approved', 'received', 'active', 'present', 'available', 'resolved', 'closed', 'selected', 'IN', 'income', 'low', 'done'];
const RED = ['rejected', 'cancelled', 'absent', 'delayed', 'retired', 'high', 'inactive', 'OUT', 'expense', 'defect', 'maintenance'];
const NAVY = ['inspection', 'staff', 'labour', 'checklist', 'owned', 'rented', 'client', 'vendor', 'on_leave', 'leave', 'equipment'];

export default function Badge({ value }) {
  const tone = GREEN.includes(value) ? ['bg-[#E8F4EE] text-[#1B6B4B]', 'bg-[#2E9467]']
    : RED.includes(value) ? ['bg-[#FBECEA] text-[#A63C34]', 'bg-[#D4574D]']
    : NAVY.includes(value) ? ['bg-[#EEF1F6] text-[#46566F]', 'bg-[#8C9AB3]']
    : ['bg-[#E8EEF9] text-[#1F4A8A]', 'bg-[#3B6FB6]'];
  return (
    <span className={clsx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', tone[0])}>
      <span className={clsx('h-1.5 w-1.5 rounded-full', tone[1])} />
      {pretty(value)}
    </span>
  );
}
