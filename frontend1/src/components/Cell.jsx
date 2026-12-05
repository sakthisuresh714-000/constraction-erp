import Badge from './Badge';
import { fmtDate, getPath, money } from '@/lib/format';

export default function Cell({ col, row }) {
  const v = getPath(row, col.key);
  if (v === undefined || v === null || v === '') return <span className="text-slate-300">—</span>;
  switch (col.type) {
    case 'money': return <span className="whitespace-nowrap font-bold text-[#0B1B36] tabular-nums">{money(v)}</span>;
    case 'date': return <span className="whitespace-nowrap font-medium text-[#445670]">{fmtDate(v)}</span>;
    case 'badge': return <Badge value={v} />;
    case 'bool': return v ? <Badge value="active" /> : <Badge value="inactive" />;
    case 'number': return <span className="font-semibold text-[#23324A] tabular-nums">{Number(v).toLocaleString('en-IN')}</span>;
    case 'stock': return <span className={row.lowStock ? 'inline-flex items-center rounded-full bg-[#FDF0EE] px-2.5 py-0.5 text-xs font-bold text-[#9E2F26] ring-1 ring-[#A4372E]/20' : 'font-semibold text-[#23324A] tabular-nums'}>{Number(v).toLocaleString('en-IN')}{row.lowStock && ' (low)'}</span>;
    case 'progress':
      return (
        <div className="flex min-w-[130px] items-center gap-2.5">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E7ECF4]">
            <div className="animate-bar h-full rounded-full" style={{ width: `${Math.min(100, v)}%`, background: 'linear-gradient(90deg, #0B1B36 0%, #D9AF35 100%)' }} />
          </div>
          <span className="w-9 text-right text-xs font-bold text-[#0B1B36] tabular-nums">{v}%</span>
        </div>
      );
    default:
      return col.key === 'code'
        ? <span className="inline-block whitespace-nowrap rounded-lg border border-[#D8E0ED] bg-[#F4F7FC] px-2.5 py-0.5 font-mono text-xs font-bold text-[#0B1B36]">{String(v)}</span>
        : <span className="line-clamp-2 max-w-xs font-medium text-[#1E2E47]">{String(v)}</span>;
  }
}
