import clsx from 'clsx';

export default function StatCard({ icon: Icon, label, value, sub, tone = 'navy' }) {
  const tones = {
    navy: 'bg-[#0A2142] text-[#F3DC8D] ring-1 ring-[#D9AF35]/35',
    gold: 'bg-[#FDF6DF] text-[#9E7310] ring-1 ring-[#D9AF35]/40',
    green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    red: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  };
  return (
    <div className="card flex items-center gap-4 border-l-[3px] border-l-[#D9AF35] p-5">
      <div className={clsx('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', tones[tone])}>{Icon && <Icon size={22} />}</div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="truncate font-display text-2xl font-bold text-navy tabular-nums">{value}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}
