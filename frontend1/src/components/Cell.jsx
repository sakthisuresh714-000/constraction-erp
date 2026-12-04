import Badge from './Badge';
import { fmtDate, getPath, money } from '@/lib/format';

export default function Cell({ col, row }) {
  const v = getPath(row, col.key);
  if (v === undefined || v === null || v === '') return <span className="text-slate-300">—</span>;
  switch (col.type) {
    case 'money': return <span className="whitespace-nowrap font-medium text-navy">{money(v)}</span>;
    case 'date': return <span className="whitespace-nowrap">{fmtDate(v)}</span>;
    case 'badge': return <Badge value={v} />;
    case 'bool': return v ? <Badge value="active" /> : <Badge value="inactive" />;
    case 'number': return Number(v).toLocaleString('en-IN');
    case 'stock': return <span className={row.lowStock ? 'font-semibold text-[#A63C34]' : ''}>{Number(v).toLocaleString('en-IN')}{row.lowStock && ' (low)'}</span>;
    case 'progress':
      return (
        <div className="flex min-w-[120px] items-center gap-2.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E8ECF3]">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, v)}%`, background: 'linear-gradient(90deg,#12315F,#3B6FB6)' }} />
          </div>
          <span className="w-9 text-right text-xs font-medium text-slate-600">{v}%</span>
        </div>
      );
    default:
      return col.key === 'code'
        ? <span className="whitespace-nowrap font-medium text-navy">{String(v)}</span>
        : <span className="line-clamp-2 max-w-xs">{String(v)}</span>;
  }
}
