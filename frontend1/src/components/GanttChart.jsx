'use client';
import { useMemo } from 'react';
import { CalendarRange } from 'lucide-react';
import { fmtDate } from '@/lib/format';
import Badge from './Badge';

const STATUS_BAR = {
  completed: 'linear-gradient(90deg, #176143 0%, #2E9E6B 100%)',
  in_progress: 'linear-gradient(90deg, #14213D 0%, #D4AF37 100%)',
  delayed: 'linear-gradient(90deg, #9E2F26 0%, #E0645F 100%)',
  todo: 'linear-gradient(90deg, #475569 0%, #94A3B8 100%)',
};

export default function GanttChart({ tasks = [], emptyText = 'No scheduled tasks with dates yet.' }) {
  const { items, minTs, totalDays, ticks } = useMemo(() => {
    const valid = tasks
      .map((t) => {
        const s = t.startDate ? new Date(t.startDate) : (t.dueDate ? new Date(t.dueDate) : null);
        const e = t.dueDate ? new Date(t.dueDate) : s;
        if (!s || !e || Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
        const start = Math.min(s.getTime(), e.getTime());
        const end = Math.max(s.getTime(), e.getTime());
        return { ...t, _start: start, _end: end };
      })
      .filter(Boolean);

    if (!valid.length) return { items: [], minTs: 0, totalDays: 1, ticks: [] };

    const min = Math.min(...valid.map((x) => x._start));
    const max = Math.max(...valid.map((x) => x._end));
    const dayMs = 86400000;
    const spanDays = Math.max(7, Math.ceil((max - min) / dayMs) + 2);
    const tickCount = Math.min(6, Math.max(3, Math.ceil(spanDays / 5)));
    const tickList = Array.from({ length: tickCount + 1 }, (_, i) => {
      const ts = min + (i / tickCount) * (spanDays * dayMs);
      return {
        pct: (i / tickCount) * 100,
        label: new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      };
    });

    return { items: valid, minTs: min, totalDays: spanDays, ticks: tickList };
  }, [tasks]);

  if (!items.length) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#CFD7E5] bg-[#FAFBFD] px-6 py-12 text-center">
        <CalendarRange size={28} className="mb-2 text-[#D4AF37]" />
        <p className="text-sm font-semibold text-[#14213D]">{emptyText}</p>
        <p className="mt-1 text-xs text-slate-500">Add start and due dates to tasks to visualize the schedule timeline.</p>
      </div>
    );
  }

  const dayMs = 86400000;

  return (
    <div className="space-y-3 overflow-x-auto">
      <div className="min-w-[680px] rounded-2xl border border-[#DDE3EE] bg-white">
        {/* Timeline Header */}
        <div className="grid grid-cols-12 border-b border-[#DDE3EE] bg-[#14213D] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#F6E3A1]">
          <div className="col-span-4">Task / Assignee</div>
          <div className="col-span-8 relative flex items-center justify-between pl-4">
            {ticks.map((tk, i) => (
              <span key={i} className="text-[11px] font-semibold text-[#CBD6E8]">{tk.label}</span>
            ))}
          </div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-[#EDF1F7]">
          {items.map((t) => {
            const leftPct = Math.max(0, Math.min(96, ((t._start - minTs) / (totalDays * dayMs)) * 100));
            const rawWidth = (((t._end - t._start) / dayMs + 1) / totalDays) * 100;
            const widthPct = Math.max(4, Math.min(100 - leftPct, rawWidth));
            const prog = Math.max(0, Math.min(100, Number(t.progress ?? (t.status === 'completed' ? 100 : 0))));

            return (
              <div key={t._id} className="grid grid-cols-12 items-center px-4 py-3 transition hover:bg-[#FAFBFD]">
                <div className="col-span-4 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-[#14213D]">{t.title}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>{t.assignedTo?.name || 'Unassigned'}</span>
                    <span>·</span>
                    <span>{fmtDate(t._start)} → {fmtDate(t._end)}</span>
                    <Badge value={t.status} />
                  </div>
                </div>

                <div className="col-span-8 relative h-8 rounded-lg bg-[#F1F4F9] px-1">
                  <div
                    title={`${t.title}: ${prog}% (${fmtDate(t._start)} – ${fmtDate(t._end)})`}
                    className="absolute top-1.5 flex h-5 items-center overflow-hidden rounded-full shadow-sm transition-all duration-300"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      background: STATUS_BAR[t.status] || STATUS_BAR.todo,
                    }}
                  >
                    <div
                      className="h-full bg-white/25"
                      style={{ width: `${prog}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center px-2 text-[10px] font-bold text-white drop-shadow">
                      {prog}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
