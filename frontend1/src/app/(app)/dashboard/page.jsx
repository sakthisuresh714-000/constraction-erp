'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowUpRight, Banknote, Boxes, CalendarDays, CheckCircle2, ClipboardList, FolderKanban, HardHat, ListChecks, Mail, Moon, Phone, ShieldAlert, Sun, Sunset, TrendingDown, TrendingUp, Users, Wallet } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { moneyShort } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';

// Progress drawn as ten building floors: each filled floor = 10% complete
function Floors({ value = 0 }) {
  const filled = Math.round(Math.min(100, Math.max(0, value)) / 10);
  return (
    <div className="flex gap-[3px]" role="img" aria-label={`${value}% complete`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="h-3 flex-1 rounded-[3px]"
          style={{ background: i < filled ? '#D9AF35' : '#E8ECF3' }} />
      ))}
    </div>
  );
}

// Premium welcome card: greeting, who is logged in, live date / time and a quick look at the day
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
    <section className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_24px_60px_-24px_rgba(6,21,43,.7)] sm:p-8"
      style={{ background: 'linear-gradient(135deg,#0A2142 0%,#12315F 55%,#0A2142 100%)' }}>
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: 'linear-gradient(90deg,#D9AF35,#F1D77A,#D9AF35)' }} />
      <span className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl" style={{ background: '#D9AF35' }} />
      <span className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full border border-white/10" />
      <span className="pointer-events-none absolute -bottom-32 left-[38%] h-72 w-72 rounded-full border border-white/5" />

      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-2xl font-semibold text-[#F1D77A] ring-2 ring-[#D9AF35] ring-offset-4 ring-offset-[#0E2A52]"
          style={{ background: 'linear-gradient(180deg,#17407A,#0A2142)' }} aria-hidden="true">{initials}</div>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium text-[#F1D77A]"><GreetIcon size={16} strokeWidth={2} /> {greet}</p>
          <h1 className="font-display mt-1 truncate text-3xl font-semibold leading-tight sm:text-4xl">{user?.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#C9D4E6]">
            <span className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#0A2142]" style={{ background: 'linear-gradient(180deg,#E2BD45,#C9971A)' }}>{user?.roleLabel}</span>
            {user?.email && <span className="inline-flex items-center gap-1.5"><Mail size={14} /> {user.email}</span>}
            {user?.phone && <span className="inline-flex items-center gap-1.5"><Phone size={14} /> {user.phone}</span>}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-left backdrop-blur-sm sm:text-right">
          <p className="font-display text-3xl font-semibold tabular-nums">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#C9D4E6] sm:justify-end"><CalendarDays size={13} /> {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="relative mt-6 flex flex-wrap gap-2.5 border-t border-white/10 pt-5">
          {chips.map((c) => (
            <span key={c.text} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-[#E6ECF7]">
              <c.icon size={15} style={{ color: '#D9AF35' }} /> {c.text}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

// accent colours per metric: gradient icon tile, bar colour, soft tint
const TONES = {
  navy: { grad: 'linear-gradient(145deg,#17407A,#0A2142)', icon: '#D9AF35', main: '#12315F', tint: 'rgba(18,49,95,.07)' },
  gold: { grad: 'linear-gradient(145deg,#E2BD45,#C9971A)', icon: '#0A2142', main: '#A97C14', tint: 'rgba(217,175,53,.16)' },
  green: { grad: 'linear-gradient(145deg,#2E9E6B,#1B6B4B)', icon: '#FFFFFF', main: '#1B6B4B', tint: 'rgba(46,158,107,.10)' },
  red: { grad: 'linear-gradient(145deg,#E0645F,#B3382F)', icon: '#FFFFFF', main: '#A63C34', tint: 'rgba(224,100,95,.10)' },
  amber: { grad: 'linear-gradient(145deg,#F2A93B,#C77A0B)', icon: '#FFFFFF', main: '#A8640A', tint: 'rgba(242,169,59,.14)' },
  blue: { grad: 'linear-gradient(145deg,#3B82C4,#1E5A96)', icon: '#FFFFFF', main: '#1E5A96', tint: 'rgba(59,130,196,.10)' },
};
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : null);

// tiny 6-month trend line (real monthly data from the API)
function Spark({ data = [], id, color }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const line = data.map((v, i) => `${((i / (data.length - 1)) * 100).toFixed(1)},${(29 - ((v - min) / span) * 25).toFixed(1)}`).join(' ');
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-8 w-full" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,32 ${line} 100,32`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// Modern compact stat card: soft tinted icon, big number, thin progress / trend, lifts on hover, opens its module
function Tile({ icon: Icon, label, value, sub, href, alert, spark, sparkId, tone = 'navy', featured, progress, progressLabel }) {
  const t = TONES[tone] || TONES.navy;
  const dark = !!featured;
  const note = progress != null ? progressLabel : sub;
  const body = (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
          style={dark ? { background: 'rgba(217,175,53,.18)', color: '#F1D77A' } : { background: t.tint, color: t.main }}>
          <Icon size={18} strokeWidth={2} />
        </span>
        <p className={`min-w-0 flex-1 truncate text-[13px] font-medium ${dark ? 'text-[#C9D4E6]' : 'text-slate-500'}`}>{label}</p>
        {alert
          ? <span className="rounded-full bg-[#C0392B] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Attention</span>
          : href ? <ArrowUpRight size={16} className={`opacity-0 transition duration-200 group-hover:opacity-100 ${dark ? 'text-[#F1D77A]' : 'text-[#C9971A]'}`} /> : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <p className={`font-display text-[28px] font-semibold leading-none tabular-nums ${dark ? 'text-[#F1D77A]' : 'text-[#0A2142]'}`}>{value}</p>
        {spark && <div className="w-24 shrink-0"><Spark data={spark} id={sparkId} color={t.main} /></div>}
      </div>

      <div className="mt-auto pt-3">
        {progress != null && (
          <div className="mb-2 h-1.5 overflow-hidden rounded-full" style={{ background: dark ? 'rgba(255,255,255,.15)' : 'rgba(10,33,66,.08)' }}>
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${progress}%`, background: dark ? 'linear-gradient(90deg,#E2BD45,#F1D77A)' : t.grad }} />
          </div>
        )}
        {note && (
          <p className={`flex items-center gap-1.5 text-xs ${dark ? 'text-[#C9D4E6]' : 'text-slate-500'}`}>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dark ? '#D9AF35' : t.main }} />{note}
          </p>
        )}
      </div>
    </>
  );
  const cls = `group relative flex h-full flex-col rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 ${dark ? 'hover:border-[#D9AF35]' : 'hover:border-[#D9AF35]/60 hover:shadow-[0_16px_32px_-16px_rgba(10,33,66,.35)]'}`;
  const style = dark
    ? { background: 'linear-gradient(145deg,#12315F 0%,#0A2142 60%,#06152B 100%)', borderColor: 'rgba(217,175,53,.35)', boxShadow: '0 18px 36px -20px rgba(6,21,43,.8)' }
    : { background: '#FFFFFF', borderColor: '#E8ECF3', boxShadow: '0 1px 2px rgba(10,33,66,.04)' };
  return href ? <Link href={href} className={cls} style={style}>{body}</Link> : <div className={cls} style={style}>{body}</div>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/dashboard').then((r) => setD(r.data)).catch((e) => setError(errMsg(e))); }, []);

  if (error) return <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{error}</p>;
  if (!d) return <p className="text-slate-500">Loading dashboard…</p>;

  const sections = [
    { title: 'Projects', tiles: !d.projects ? [] : [
      { icon: FolderKanban, tone: 'navy', label: 'Total projects', value: d.projects.total, sub: `${d.projects.planning} in planning`, href: '/projects' },
      { icon: HardHat, tone: 'gold', label: 'Ongoing projects', value: d.projects.ongoing, sub: d.projects.onHold ? `${d.projects.onHold} on hold` : 'Work in progress', progress: pct(d.projects.ongoing, d.projects.total), progressLabel: `${d.projects.ongoing} of ${d.projects.total} projects`, href: '/projects' },
      { icon: CheckCircle2, tone: 'green', label: 'Completed projects', value: d.projects.completed, sub: 'Handed over', progress: pct(d.projects.completed, d.projects.total), progressLabel: `${d.projects.completed} of ${d.projects.total} projects`, href: '/projects' },
    ] },
    { title: 'Finance', tiles: !d.finance ? [] : [
      { icon: TrendingUp, tone: 'green', label: 'Total income', value: moneyShort(d.finance.income), sub: `Receivable ${moneyShort(d.finance.pendingReceivables)}`, spark: d.monthly?.map((m) => m.income), sparkId: 'sp-income', href: '/transactions' },
      { icon: TrendingDown, tone: 'red', label: 'Total expenses', value: moneyShort(d.finance.expense), sub: 'Last 6 months', spark: d.monthly?.map((m) => m.expense), sparkId: 'sp-expense', href: '/transactions' },
      { icon: Wallet, featured: true, label: 'Net profit', value: moneyShort(d.finance.profit), sub: d.finance.profit < 0 ? 'Expenses above income' : 'Income minus expenses', progress: d.finance.profit > 0 ? pct(d.finance.profit, d.finance.income) : null, progressLabel: `${pct(d.finance.profit, d.finance.income) ?? 0}% profit margin`, href: '/reports' },
      { icon: Banknote, tone: 'amber', label: 'Pending payments', value: moneyShort(d.finance.pendingPayments), sub: 'Yet to be paid', progress: pct(d.finance.pendingPayments, d.finance.expense), progressLabel: `${pct(d.finance.pendingPayments, d.finance.expense) ?? 0}% of total expenses`, href: '/transactions' },
    ] },
    { title: 'People', tiles: [
      d.employees && { icon: Users, tone: 'blue', label: 'Employees', value: d.employees.total, sub: `${d.employees.staff} staff, ${d.employees.labour} labour`, href: '/employees' },
      d.attendanceToday && { icon: ListChecks, tone: 'green', label: 'Present today', value: d.attendanceToday.present, sub: 'Marked present', progress: d.employees ? pct(d.attendanceToday.present, d.employees.total) : null, progressLabel: d.employees ? `${d.attendanceToday.present} of ${d.employees.total} employees` : '', href: '/attendance' },
      d.tasks && { icon: ListChecks, tone: 'amber', label: 'Open tasks', value: d.tasks.open, sub: `${d.tasks.overdue} overdue`, alert: d.tasks.overdue > 0, href: '/tasks' },
    ].filter(Boolean) },
    { title: 'Operations', tiles: [
      d.inventory && { icon: Boxes, tone: 'amber', label: 'Low-stock items', value: d.inventory.lowStockCount, sub: `of ${d.inventory.items} materials`, alert: d.inventory.lowStockCount > 0, href: '/materials' },
      d.purchase && { icon: ClipboardList, tone: 'blue', label: 'Pending requests', value: d.purchase.pendingRequests, sub: `${d.purchase.openOrders} open POs`, href: '/purchase-requests' },
      d.safety && { icon: ShieldAlert, tone: 'red', label: 'Open incidents', value: d.safety.openIncidents, sub: 'Safety', alert: d.safety.openIncidents > 0, href: '/safety' },
      d.quality && { icon: AlertTriangle, tone: 'amber', label: 'Open defects', value: d.quality.openDefects, sub: 'Quality', alert: d.quality.openDefects > 0, href: '/quality' },
    ].filter(Boolean) },
  ];
  const by = (title) => sections.find((x) => x.title === title).tiles;
  const emp = by('People').filter((x) => x.label === 'Employees');
  const restPeople = by('People').filter((x) => x.label !== 'Employees');
  const tiles = [...by('Projects'), ...emp, ...by('Finance'), ...restPeople, ...by('Operations')];

  return (
    <div className="space-y-8">
      <Hero user={user} d={d} />

      {/* Every tile below only exists in the API response if this role is allowed to see it */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => <Tile key={tile.label} {...tile} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {d.monthly && (
          <section className="card p-6 xl:col-span-2">
            <h2 className="mb-5 text-xl text-navy">Income and expenses, last 6 months</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.monthly} barGap={4}>
                  <CartesianGrid stroke="#E8ECF3" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#E3E7EE' }} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => (v >= 1e5 ? `${v / 1e5}L` : v)} tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <Tooltip formatter={(v) => moneyShort(v)} cursor={{ fill: 'rgba(18,49,95,.06)' }} contentStyle={{ borderRadius: 10, border: '1px solid #E3E7EE', boxShadow: '0 10px 30px -10px rgba(10,33,66,.25)' }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                  <Bar dataKey="income" name="Income" fill="#D9AF35" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="expense" name="Expenses" fill="#0A2142" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {d.projectProgress && (
          <section className={`card p-6 ${d.monthly ? '' : 'xl:col-span-2'}`}>
            <h2 className="mb-5 text-xl text-navy">Project progress</h2>
            {d.projectProgress.length === 0 && <p className="text-sm text-slate-500">No active projects.</p>}
            <ul className="space-y-5">
              {d.projectProgress.map((p) => (
                <li key={p._id}>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-navy">{p.name}</span>
                    <span className="font-display text-lg font-semibold text-navy tabular-nums">{p.progress}%</span>
                  </div>
                  <Floors value={p.progress} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {d.inventory?.lowStock?.length > 0 && (
          <section className="card p-6 xl:col-span-3">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl text-navy">Low-stock alerts</h2>
              <Link href="/materials" className="text-sm font-semibold text-[#12315F] hover:text-[#0A2142]">View materials</Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {d.inventory.lowStock.map((m) => (
                <div key={m._id} className="flex items-center justify-between rounded-xl border border-[#F0D9D5] bg-[#FDF6F5] px-4 py-3">
                  <span className="text-sm font-medium text-navy">{m.name}</span>
                  <span className="text-sm font-semibold text-[#A63C34] tabular-nums">{m.stock} / {m.minStock} {m.unit}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
