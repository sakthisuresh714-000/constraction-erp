'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowUpRight, Banknote, BarChart3, Boxes, CalendarDays, CheckCircle2, ClipboardList, FolderKanban, HardHat, ListChecks, Mail, Moon, Phone, ShieldAlert, Sun, Sunset, TrendingDown, TrendingUp, Users, Wallet } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { moneyShort } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';

// Smooth count-up animation for numbers & formatted currency strings (always settles on exact value)
function AnimatedValue({ value }) {
  const [display, setDisplay] = useState(value);
  const rafRef = useRef(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return;
    }
    const raw = String(value ?? '');
    const match = raw.match(/^([^-\d]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
    if (!match) {
      setDisplay(value);
      return;
    }
    const [, prefix, numStr, suffix] = match;
    const target = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(target) || target === 0) {
      setDisplay(value);
      return;
    }
    const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
    const hasComma = numStr.includes(',');
    const duration = 680;
    const start = performance.now();

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      if (t >= 1) {
        setDisplay(value);
        return;
      }
      const cur = target * eased;
      const formatted = decimals > 0
        ? cur.toFixed(decimals)
        : hasComma
          ? Math.round(cur).toLocaleString('en-IN')
          : String(Math.round(cur));
      setDisplay(`${prefix}${formatted}${suffix}`);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [value]);

  return <>{display}</>;
}

// Circular radial progress indicator for percentage-based KPIs
function RadialRing({ value = 0, dark = false, color = '#D9AF35', size = 44 }) {
  const pctVal = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pctVal / 100) * c;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={dark ? 'rgba(255,255,255,0.12)' : 'rgba(11,27,54,0.08)'} strokeWidth="4" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-all duration-700 ease-out"
      />
    </svg>
  );
}

// Progress drawn as ten illuminated building floors: each filled floor = 10% complete
function Floors({ value = 0 }) {
  const filled = Math.round(Math.min(100, Math.max(0, value)) / 10);
  return (
    <div className="flex gap-1.5" role="img" aria-label={`${value}% complete`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className="h-3.5 flex-1 rounded-[5px] transition-all duration-500"
          style={i < filled
            ? {
                background: 'linear-gradient(180deg, #F6E3A1 0%, #DFB53D 58%, #B88714 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5), 0 2px 6px -2px rgba(158,116,18,0.45)',
              }
            : { background: '#E7ECF4' }}
        />
      ))}
    </div>
  );
}

// Custom dark obsidian glass tooltip for Recharts
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#D9AF35]/35 bg-[#060D1A]/95 px-4 py-3 text-xs text-white shadow-[0_18px_40px_-10px_rgba(4,10,20,0.7)] backdrop-blur-xl">
      <p className="mb-2 font-display text-sm font-bold text-[#F6E3A1]">{label}</p>
      <div className="space-y-1.5">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-2 text-[#CBD6E8]">
              <span className="h-2 w-2 rounded-full" style={{ background: entry.dataKey === 'income' ? '#E2BC4B' : '#4E7AC7' }} />
              {entry.name}
            </span>
            <span className="font-semibold text-white tabular-nums">{moneyShort(entry.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Skeleton loading view matching the dashboard architecture
function DashboardSkeleton() {
  return (
    <div className="space-y-7">
      <span className="sr-only">Loading dashboard…</span>
      <div className="h-52 w-full rounded-3xl bg-[#0B1B36]/15 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-6">
          <div className="skeleton h-20 w-20 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <div className="skeleton h-4 w-32 rounded-full" />
            <div className="skeleton h-9 w-64 rounded-xl" />
            <div className="skeleton h-5 w-48 rounded-full" />
          </div>
          <div className="skeleton h-24 w-56 rounded-2xl" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="card space-y-4 p-5">
            <div className="flex items-center gap-3">
              <div className="skeleton h-10 w-10 rounded-xl" />
              <div className="skeleton h-4 w-28 rounded-full" />
            </div>
            <div className="skeleton h-8 w-32 rounded-lg" />
            <div className="skeleton h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card h-80 p-6 xl:col-span-2"><div className="skeleton h-full w-full rounded-xl" /></div>
        <div className="card h-80 p-6"><div className="skeleton h-full w-full rounded-xl" /></div>
      </div>
    </div>
  );
}

// Executive Command Hero: dark obsidian-navy & brushed gold architectural centerpiece
function Hero({ user, d }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const GreetIcon = hour < 12 ? Sun : hour < 17 ? Sunset : Moon;
  const initials = (user?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // only what this role is allowed to see (same rule as the cards below)
  const chips = [
    d.projects && { icon: HardHat, text: `${plural(d.projects.ongoing, 'ongoing project')}` },
    d.attendanceToday && { icon: ListChecks, text: `${d.attendanceToday.present} present today` },
    d.tasks && { icon: ListChecks, text: `${plural(d.tasks.open, 'open task')}${d.tasks.overdue ? ` · ${d.tasks.overdue} overdue` : ''}` },
    d.purchase && { icon: ClipboardList, text: `${plural(d.purchase.pendingRequests, 'pending request')}` },
    d.safety && { icon: ShieldAlert, text: `${plural(d.safety.openIncidents, 'open incident')}` },
  ].filter(Boolean).slice(0, 4);

  return (
    <section
      className="relative overflow-hidden rounded-[24px] border border-[#D9AF35]/30 p-6 text-white shadow-[0_28px_70px_-24px_rgba(4,10,20,0.8)] sm:p-8"
      style={{
        background: `
          radial-gradient(circle at 88% 12%, rgba(217,175,53,0.18) 0%, transparent 40%),
          radial-gradient(circle at 12% 95%, rgba(29,62,115,0.45) 0%, transparent 45%),
          linear-gradient(135deg, #060D1A 0%, #0C1D38 52%, #111927 100%)
        `,
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'linear-gradient(rgba(217,175,53,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(217,175,53,0.05) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <span className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D9AF35]" />
      <span className="pointer-events-none absolute -bottom-28 right-12 h-64 w-64 rounded-full border border-[#D9AF35]/10" />
      <span className="pointer-events-none absolute -bottom-40 right-2 h-80 w-80 rounded-full border border-white/[0.05]" />

      <div className="relative grid items-center gap-6 lg:grid-cols-12">
        <div className="flex flex-wrap items-center gap-5 sm:gap-6 lg:col-span-8">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl text-2xl font-bold text-[#F6E3A1] ring-2 ring-[#D9AF35]/85 ring-offset-4 ring-offset-[#091529] shadow-[0_14px_30px_-10px_rgba(217,175,53,0.5)]"
            style={{ background: 'linear-gradient(155deg, #193A6E 0%, #071224 100%)' }}
            aria-hidden="true"
          >
            {initials}
          </div>

          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#D9AF35]/30 bg-[#D9AF35]/10 px-3 py-1 text-xs font-semibold text-[#F6E3A1]">
              <GreetIcon size={14} strokeWidth={2.2} /> {greet}
            </p>
            <h1 className="font-display mt-2.5 truncate text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{user?.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#CBD6E8]">
              <span
                className="rounded-full px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#060D1A] shadow-sm"
                style={{ background: 'linear-gradient(180deg, #F6E3A1 0%, #D4A426 100%)' }}
              >
                {user?.roleLabel}
              </span>
              {user?.email && <span className="inline-flex items-center gap-1.5 text-[#D8E2F0]"><Mail size={14} className="text-[#D9AF35]" /> {user.email}</span>}
              {user?.phone && <span className="inline-flex items-center gap-1.5 text-[#D8E2F0]"><Phone size={14} className="text-[#D9AF35]" /> {user.phone}</span>}
            </div>
          </div>
        </div>

        {/* Chronograph / Live Clock Panel */}
        <div className="lg:col-span-4 lg:flex lg:justify-end">
          <div className="w-full rounded-2xl border border-[#D9AF35]/25 bg-[#060D1A]/65 px-5 py-4 shadow-inner backdrop-blur-xl sm:w-auto sm:min-w-[240px] lg:text-right">
            <p className="font-display text-3xl font-bold tracking-tight tabular-nums text-white sm:text-4xl">
              {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#B8C6DC] lg:justify-end">
              <CalendarDays size={13} className="text-[#D9AF35]" />
              {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="relative mt-6 grid gap-2.5 border-t border-white/10 pt-5 sm:grid-cols-2 lg:flex lg:flex-wrap">
          {chips.map((c) => (
            <span
              key={c.text}
              className="inline-flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-[#EDF2FA] backdrop-blur-sm transition duration-200 hover:border-[#D9AF35]/45 hover:bg-white/[0.09]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#D9AF35]/15 text-[#F6E3A1]">
                <c.icon size={13} />
              </span>
              {c.text}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

// accent colours per metric: gradient icon tile, bar colour, soft tint
const TONES = {
  navy: { grad: 'linear-gradient(135deg,#193A6E,#0B1B36)', icon: '#F6E3A1', main: '#0B1B36', tint: 'rgba(11,27,54,0.08)', glow: 'rgba(11,27,54,0.06)' },
  gold: { grad: 'linear-gradient(135deg,#F6E3A1,#C8971C)', icon: '#060D1A', main: '#A67B14', tint: 'rgba(217,175,53,0.16)', glow: 'rgba(217,175,53,0.1)' },
  green: { grad: 'linear-gradient(135deg,#2E9E6B,#176143)', icon: '#FFFFFF', main: '#176143', tint: 'rgba(38,147,100,0.11)', glow: 'rgba(38,147,100,0.08)' },
  red: { grad: 'linear-gradient(135deg,#E0645F,#A4372E)', icon: '#FFFFFF', main: '#A4372E', tint: 'rgba(212,83,72,0.11)', glow: 'rgba(212,83,72,0.08)' },
  amber: { grad: 'linear-gradient(135deg,#F2A93B,#B8730B)', icon: '#FFFFFF', main: '#A8640A', tint: 'rgba(242,169,59,0.15)', glow: 'rgba(242,169,59,0.09)' },
  blue: { grad: 'linear-gradient(135deg,#3B82C4,#1A4F85)', icon: '#FFFFFF', main: '#1A4F85', tint: 'rgba(59,130,196,0.11)', glow: 'rgba(59,130,196,0.08)' },
};
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : null);

// Smooth cubic trend sparkline with gradient fill & endpoint beacon
function Spark({ data = [], id, color }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const pts = data.map((v, i) => [((i / (data.length - 1)) * 100), (29 - ((v - min) / span) * 24)]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-9 w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".32" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,32 ${line} 100,32`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="3" fill={color} />
    </svg>
  );
}

// High-craft KPI Tile with animated counter, optional radial gauge / sparkline, and staggered entrance
function Tile({ icon: Icon, label, value, sub, href, alert, spark, sparkId, tone = 'navy', featured, progress, progressLabel, index = 0 }) {
  const t = TONES[tone] || TONES.navy;
  const dark = !!featured;
  const note = progress != null ? progressLabel : sub;

  const body = (
    <>
      <span
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: dark ? 'rgba(217,175,53,0.22)' : t.glow, opacity: dark ? 0.9 : 0.6 }}
      />
      <div className="relative flex items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-105"
          style={dark
            ? { background: 'linear-gradient(135deg, #F6E3A1, #C8971C)', color: '#060D1A' }
            : { background: t.tint, color: t.main }}
        >
          <Icon size={18} strokeWidth={2.1} />
        </span>
        <p className={`min-w-0 flex-1 truncate text-[13px] font-semibold ${dark ? 'text-[#CBD6E8]' : 'text-[#52627A]'}`}>{label}</p>
        {alert ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#B83227] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Attention
          </span>
        ) : href ? (
          <span className={`flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-200 ${dark ? 'bg-white/5 text-[#F6E3A1] group-hover:bg-[#D9AF35] group-hover:text-[#060D1A]' : 'bg-[#F3F6FB] text-[#5C6B82] group-hover:bg-[#0B1B36] group-hover:text-[#F6E3A1]'}`}>
            <ArrowUpRight size={15} />
          </span>
        ) : null}
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-3">
        <p className={`font-display text-[30px] font-extrabold leading-none tracking-tight tabular-nums ${dark ? 'text-[#F6E3A1]' : 'text-[#0B1B36]'}`}>
          <AnimatedValue value={value} />
        </p>
        {spark && <div className="w-24 shrink-0"><Spark data={spark} id={sparkId} color={t.main} /></div>}
        {!spark && progress != null && (
          <RadialRing value={progress} dark={dark} color={dark ? '#F6E3A1' : t.main} size={42} />
        )}
      </div>

      <div className="relative mt-auto pt-4">
        {progress != null && (
          <div className="mb-2.5 h-1.5 overflow-hidden rounded-full" style={{ background: dark ? 'rgba(255,255,255,0.14)' : 'rgba(11,27,54,0.08)' }}>
            <div
              className="animate-bar h-full rounded-full"
              style={{ width: `${progress}%`, background: dark ? 'linear-gradient(90deg, #D9AF35, #F6E3A1)' : t.grad }}
            />
          </div>
        )}
        {note && (
          <p className={`flex items-center gap-2 text-xs font-medium ${dark ? 'text-[#B8C6DC]' : 'text-[#5C6B82]'}`}>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dark ? '#D9AF35' : t.main }} />
            <span className="truncate">{note}</span>
          </p>
        )}
      </div>
    </>
  );

  const cls = `animate-card group relative flex h-full flex-col overflow-hidden rounded-[20px] border p-5 transition-all duration-200 hover:-translate-y-1 ${
    dark
      ? 'border-[#D9AF35]/45 hover:border-[#F6E3A1]'
      : 'border-[#0B1B36]/10 hover:border-[#D9AF35]/70 hover:shadow-[0_20px_40px_-20px_rgba(6,13,26,0.3)]'
  }`;

  const style = dark
    ? {
        animationDelay: `${index * 40}ms`,
        background: 'linear-gradient(145deg, #132B52 0%, #0B1B36 52%, #060D1A 100%)',
        boxShadow: '0 22px 46px -20px rgba(4,10,20,0.85)',
      }
    : {
        animationDelay: `${index * 40}ms`,
        background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFBFD 100%)',
        boxShadow: '0 1px 2px rgba(6,13,26,0.04), 0 12px 28px -18px rgba(6,13,26,0.14)',
      };

  return href ? <Link href={href} className={cls} style={style}>{body}</Link> : <div className={cls} style={style}>{body}</div>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [chartMode, setChartMode] = useState('bar'); // 'bar' | 'area' (UI-only view toggle)

  useEffect(() => { api.get('/dashboard').then((r) => setD(r.data)).catch((e) => setError(errMsg(e))); }, []);

  if (error) return <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">{error}</p>;
  if (!d) return <DashboardSkeleton />;

  const sections = [
    { title: 'Projects', tiles: !d.projects ? [] : [
      { icon: FolderKanban, tone: 'navy', label: 'Total projects', value: d.projects.total, sub: `${d.projects.planning} in planning`, href: '/projects' },
      { icon: HardHat, tone: 'gold', label: 'Active projects', value: d.projects.ongoing, sub: d.projects.onHold ? `${d.projects.onHold} on hold` : 'Work in progress', progress: pct(d.projects.ongoing, d.projects.total), progressLabel: `${d.projects.ongoing} of ${d.projects.total} projects`, href: '/projects' },
      { icon: CheckCircle2, tone: 'green', label: 'Completed projects', value: d.projects.completed, sub: 'Handed over', progress: pct(d.projects.completed, d.projects.total), progressLabel: `${d.projects.completed} of ${d.projects.total} projects`, href: '/projects' },
      { icon: AlertTriangle, tone: 'red', label: 'Delayed projects', value: d.projects.delayed || 0, sub: 'Past target end date', alert: (d.projects.delayed || 0) > 0, href: '/projects' },
      d.projects.totalBudget !== undefined && { icon: Banknote, tone: 'navy', label: 'Total budget', value: moneyShort(d.projects.totalBudget), sub: 'Across visible projects', href: '/projects' },
    ].filter(Boolean) },
    { title: 'Finance', tiles: !d.finance ? [] : [
      { icon: TrendingUp, tone: 'green', label: 'Total income', value: moneyShort(d.finance.income), sub: `Receivable ${moneyShort(d.finance.pendingReceivables)}`, spark: d.monthly?.map((m) => m.income), sparkId: 'sp-income', href: '/transactions' },
      { icon: TrendingDown, tone: 'red', label: 'Actual expenses', value: moneyShort(d.finance.expense), sub: 'Recorded expenditure', spark: d.monthly?.map((m) => m.expense), sparkId: 'sp-expense', href: '/transactions' },
      { icon: Wallet, featured: true, label: 'Net profit', value: moneyShort(d.finance.profit), sub: d.finance.profit < 0 ? 'Expenses above income' : 'Income minus expenses', progress: d.finance.profit > 0 ? pct(d.finance.profit, d.finance.income) : null, progressLabel: `${pct(d.finance.profit, d.finance.income) ?? 0}% profit margin`, href: '/reports' },
      { icon: Banknote, tone: 'amber', label: 'Pending payments', value: moneyShort(d.finance.pendingPayments), sub: 'Yet to be paid', progress: pct(d.finance.pendingPayments, d.finance.expense), progressLabel: `${pct(d.finance.pendingPayments, d.finance.expense) ?? 0}% of total expenses`, href: '/transactions' },
    ] },
    { title: 'People', tiles: [
      d.employees && { icon: Users, tone: 'blue', label: 'Total employees', value: d.employees.total, sub: `${d.employees.staff} staff, ${d.employees.labour} labour`, href: '/employees' },
      d.attendanceToday && { icon: ListChecks, tone: 'green', label: "Today's attendance", value: d.attendanceToday.present, sub: 'Present + half day', progress: d.employees ? pct(d.attendanceToday.present, d.employees.total) : null, progressLabel: d.employees ? `${d.attendanceToday.present} of ${d.employees.total} employees` : '', href: '/attendance' },
      d.tasks && { icon: ListChecks, tone: 'amber', label: 'Open tasks', value: d.tasks.open, sub: `${d.tasks.overdue} overdue`, alert: d.tasks.overdue > 0, href: '/tasks' },
    ].filter(Boolean) },
    { title: 'Operations', tiles: [
      d.pendingApprovals !== undefined && { icon: ClipboardList, tone: 'gold', label: 'Pending approvals', value: d.pendingApprovals, sub: 'Purchase requests & attendance', alert: d.pendingApprovals > 0, href: '/approvals' },
      d.inventory && { icon: Boxes, tone: 'amber', label: 'Material stock alerts', value: d.inventory.lowStockCount, sub: `of ${d.inventory.items} materials`, alert: d.inventory.lowStockCount > 0, href: '/materials' },
      d.purchase && { icon: ClipboardList, tone: 'blue', label: 'Open purchase orders', value: d.purchase.openOrders, sub: `${d.purchase.pendingRequests} pending PRs`, href: '/purchase-orders' },
      d.safety && { icon: ShieldAlert, tone: 'red', label: 'Open incidents', value: d.safety.openIncidents, sub: 'Safety', alert: d.safety.openIncidents > 0, href: '/safety' },
      d.quality && { icon: AlertTriangle, tone: 'amber', label: 'Open defects', value: d.quality.openDefects, sub: 'Quality', alert: d.quality.openDefects > 0, href: '/quality' },
    ].filter(Boolean) },
  ];
  const by = (title) => sections.find((x) => x.title === title).tiles;
  const emp = by('People').filter((x) => x.label === 'Total employees');
  const restPeople = by('People').filter((x) => x.label !== 'Total employees');
  const tiles = [...by('Projects'), ...emp, ...by('Finance'), ...restPeople, ...by('Operations')];

  const attendanceChartData = d.attendanceToday ? [
    { label: 'Present', count: d.attendanceToday.fullPresent ?? d.attendanceToday.present ?? 0 },
    { label: 'Half Day', count: d.attendanceToday.halfDay ?? 0 },
    { label: 'Absent', count: d.attendanceToday.absent ?? 0 },
    { label: 'On Leave', count: d.attendanceToday.leave ?? 0 },
  ] : null;

  return (
    <div className="space-y-7">
      <Hero user={user} d={d} />

      {/* Every tile below only exists in the API response if this role is allowed to see it */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile, idx) => <Tile key={tile.label} {...tile} index={idx} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {d.monthly && (
          <section className="card overflow-hidden border-t-[3px] border-t-[#D9AF35] p-6 xl:col-span-2">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F7] pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1B36] text-[#F6E3A1] shadow-sm">
                  <BarChart3 size={18} />
                </span>
                <h2 className="text-xl text-[#0B1B36]">Income and expenses, last 6 months</h2>
              </div>

              <div className="inline-flex rounded-xl border border-[#DDE3EE] bg-[#F4F6FA] p-1">
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  aria-label="Bar chart view"
                  aria-pressed={chartMode === 'bar'}
                  className={`rounded-lg p-1.5 transition ${chartMode === 'bar' ? 'bg-[#0B1B36] text-[#F6E3A1] shadow-sm' : 'text-slate-500 hover:text-[#0B1B36]'}`}
                >
                  <BarChart3 size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  aria-label="Area chart view"
                  aria-pressed={chartMode === 'area'}
                  className={`rounded-lg p-1.5 transition ${chartMode === 'area' ? 'bg-[#0B1B36] text-[#F6E3A1] shadow-sm' : 'text-slate-500 hover:text-[#0B1B36]'}`}
                >
                  <TrendingUp size={16} />
                </button>
              </div>
            </div>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'bar' ? (
                  <BarChart data={d.monthly} barGap={6}>
                    <defs>
                      <linearGradient id="barIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F6E3A1" />
                        <stop offset="100%" stopColor="#C8971C" />
                      </linearGradient>
                      <linearGradient id="barExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1D3E73" />
                        <stop offset="100%" stopColor="#0B1B36" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#E7ECF4" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#DDE3EE' }} tick={{ fill: '#5C6B82', fontSize: 12, fontWeight: 500 }} />
                    <YAxis tickFormatter={(v) => (v >= 1e5 ? `${v / 1e5}L` : v)} tickLine={false} axisLine={false} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(217,175,53,0.08)' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
                    <Bar dataKey="income" name="Income" fill="url(#barIncome)" radius={[7, 7, 0, 0]} maxBarSize={28} animationDuration={750} />
                    <Bar dataKey="expense" name="Expenses" fill="url(#barExpense)" radius={[7, 7, 0, 0]} maxBarSize={28} animationDuration={750} />
                  </BarChart>
                ) : (
                  <AreaChart data={d.monthly}>
                    <defs>
                      <linearGradient id="areaIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#D9AF35" stopOpacity={0.38} />
                        <stop offset="100%" stopColor="#D9AF35" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="areaExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1D3E73" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#0B1B36" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#E7ECF4" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#DDE3EE' }} tick={{ fill: '#5C6B82', fontSize: 12, fontWeight: 500 }} />
                    <YAxis tickFormatter={(v) => (v >= 1e5 ? `${v / 1e5}L` : v)} tickLine={false} axisLine={false} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
                    <Area type="monotone" dataKey="income" name="Income" stroke="#C8971C" strokeWidth={2.5} fill="url(#areaIncome)" animationDuration={750} />
                    <Area type="monotone" dataKey="expense" name="Expenses" stroke="#0B1B36" strokeWidth={2.5} fill="url(#areaExpense)" animationDuration={750} />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {d.projectProgress && (
          <section className={`card overflow-hidden border-t-[3px] border-t-[#0B1B36] p-6 ${d.monthly ? '' : 'xl:col-span-2'}`}>
            <div className="mb-5 flex items-center justify-between border-b border-[#EDF1F7] pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF7E3] text-[#9E7412] ring-1 ring-[#D9AF35]/35">
                  <HardHat size={18} />
                </span>
                <h2 className="text-xl text-[#0B1B36]">Project progress</h2>
              </div>
            </div>
            {d.projectProgress.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No active projects.</p>}
            <ul className="space-y-3">
              {d.projectProgress.map((p) => (
                <li key={p._id} className="rounded-2xl border border-[#E7ECF4] bg-[#FAFBFD] p-3.5 transition duration-200 hover:border-[#D9AF35]/60 hover:bg-white hover:shadow-sm">
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-bold text-[#0B1B36]">{p.name}</span>
                    <span className="rounded-full bg-[#0B1B36] px-2.5 py-0.5 font-display text-xs font-bold text-[#F6E3A1] tabular-nums">{p.progress}%</span>
                  </div>
                  <Floors value={p.progress} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {d.budgetUtilization?.length > 0 && (
          <section className="card overflow-hidden border-t-[3px] border-t-[#D9AF35] p-6 xl:col-span-2">
            <div className="mb-5 flex items-center justify-between border-b border-[#EDF1F7] pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14213D] text-[#F6E3A1]"><Wallet size={18} /></span>
                <h2 className="text-xl text-[#0B1B36]">Budget utilization by project</h2>
              </div>
              <Link href="/projects" className="btn-outline px-3 py-1.5 text-xs">Projects <ArrowUpRight size={14} /></Link>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.budgetUtilization} barGap={6}>
                  <CartesianGrid stroke="#E7ECF4" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#DDE3EE' }} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => (v >= 1e5 ? `${v / 1e5}L` : v)} tickLine={false} axisLine={false} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar dataKey="budget" name="Budget" fill="#14213D" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="spent" name="Actual Spent" fill="#D4AF37" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {attendanceChartData && (
          <section className="card overflow-hidden border-t-[3px] border-t-[#14213D] p-6">
            <div className="mb-5 flex items-center justify-between border-b border-[#EDF1F7] pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF7E3] text-[#9E7412] ring-1 ring-[#D9AF35]/35"><Users size={18} /></span>
                <h2 className="text-xl text-[#0B1B36]">Attendance overview</h2>
              </div>
              <Link href="/attendance" className="btn-outline px-3 py-1.5 text-xs">Register <ArrowUpRight size={14} /></Link>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={attendanceChartData}>
                  <CartesianGrid stroke="#E7ECF4" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#DDE3EE' }} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Workers" fill="#14213D" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {d.materialConsumption?.length > 0 && (
          <section className="card overflow-hidden border-t-[3px] border-t-[#D4AF37] p-6 xl:col-span-3">
            <div className="mb-5 flex items-center justify-between border-b border-[#EDF1F7] pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14213D] text-[#F6E3A1]"><Boxes size={18} /></span>
                <h2 className="text-xl text-[#0B1B36]">Material consumption (last 30 days)</h2>
              </div>
              <Link href="/stock" className="btn-outline px-3 py-1.5 text-xs">Stock ledger <ArrowUpRight size={14} /></Link>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.materialConsumption}>
                  <CartesianGrid stroke="#E7ECF4" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#DDE3EE' }} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: '#5C6B82', fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="consumed" name="Consumed Qty" fill="#D4AF37" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {d.inventory?.lowStock?.length > 0 && (
          <section className="card border-t-[3px] border-t-[#B83227] p-6 xl:col-span-3">
            <div className="mb-4 flex items-center justify-between border-b border-[#EDF1F7] pb-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF0EE] text-[#A4372E] ring-1 ring-[#A4372E]/20">
                  <AlertTriangle size={18} />
                </span>
                <h2 className="text-xl text-[#0B1B36]">Low-stock alerts</h2>
              </div>
              <Link href="/materials" className="btn-outline px-3.5 py-1.5 text-xs">
                View materials <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {d.inventory.lowStock.map((m) => {
                const ratio = m.minStock > 0 ? Math.min(100, Math.round((m.stock / m.minStock) * 100)) : 0;
                return (
                  <div key={m._id} className="rounded-2xl border border-[#F2D5D1] bg-gradient-to-br from-[#FFF9F8] to-[#FDF2F0] p-4 shadow-sm transition hover:border-[#E09B93]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-[#0B1B36]">{m.name}</span>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#A4372E] ring-1 ring-[#F0C7C2] tabular-nums">
                        {m.stock} / {m.minStock} {m.unit}
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#F5DDD9]">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#D45348] to-[#A4372E]" style={{ width: `${ratio}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
