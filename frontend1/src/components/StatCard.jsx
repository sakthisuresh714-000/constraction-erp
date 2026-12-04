import clsx from 'clsx';

export default function StatCard({ icon: Icon, label, value, sub, tone = 'navy' }) {
  const tones = { navy: 'bg-navy text-gold', gold: 'bg-slate-100 text-navy', green: 'bg-emerald-50 text-emerald-600', red: 'bg-red-50 text-red-600' };
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className={clsx('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', tones[tone])}>{Icon && <Icon size={22} />}</div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="truncate font-display text-2xl font-bold text-navy">{value}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}
