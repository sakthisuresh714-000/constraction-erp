'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import * as Icons from 'lucide-react';
import { X } from 'lucide-react';
import { NAV } from '@/lib/nav';
import { useAuth } from '@/context/AuthContext';
import Logo from './Logo';

export default function Sidebar({ open, onClose }) {
  const pathname = usePathname();
  const { can } = useAuth();

  // hide items the role can't read, then hide groups that became empty
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm, 'r')) })).filter((g) => g.items.length);

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-[#06152B]/60 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside className={clsx(
        'sidebar-bg fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/5 transition-transform lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex h-[72px] shrink-0 items-center gap-3 border-b border-white/[0.07] px-5">
          <Logo size={36} />
          <span className="font-display text-xl font-semibold tracking-tight text-white">Construction ERP</span>
          <button className="ml-auto text-white/50 hover:text-white lg:hidden" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>

        <nav className="nav-scroll flex-1 overflow-y-auto px-4 py-5">
          {groups.map((g) => (
            <div key={g.group} className="mb-5">
              <p className="mb-1.5 px-3 text-xs font-medium text-white/40">{g.group}</p>
              {g.items.map((item) => {
                const Icon = Icons[item.icon] || Icons.Circle;
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link key={item.href} href={item.href} onClick={onClose}
                    className={clsx(
                      'group relative mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors',
                      active ? 'bg-gradient-to-r from-[#F0D477] to-[#D9AF35] font-semibold text-[#071B35] shadow-[0_6px_16px_-6px_rgba(217,175,53,.6)]' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                    )}>
                                        <Icon size={18} strokeWidth={1.75} className={active ? 'text-[#071B35]' : 'text-white/45 group-hover:text-[#F0D477]'} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
