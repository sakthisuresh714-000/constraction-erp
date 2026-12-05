'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import * as Icons from 'lucide-react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { NAV } from '@/lib/nav';
import { useAuth } from '@/context/AuthContext';
import Logo from './Logo';

export default function Sidebar({ open, onClose, collapsed = false, onToggle }) {
  const pathname = usePathname();
  const { can } = useAuth();
  const navRef = useRef(null);
  const itemRefs = useRef({});
  const hasPositionedRef = useRef(false);

  const [indicator, setIndicator] = useState({ top: 0, left: 0, width: 0, height: 0, visible: false, animate: false });

  // hide items the role can't read, then hide groups that became empty
  const groups = useMemo(
    () => NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm, 'r')) })).filter((g) => g.items.length),
    [can]
  );

  const activeHref = useMemo(() => {
    for (const g of groups) {
      for (const item of g.items) {
        if (pathname === item.href || pathname.startsWith(item.href + '/')) return item.href;
      }
    }
    return null;
  }, [groups, pathname]);

  const measureIndicator = useCallback(() => {
    const nav = navRef.current;
    const el = activeHref ? itemRefs.current[activeHref] : null;
    if (!nav || !el) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const top = elRect.top - navRect.top + nav.scrollTop;
    const left = elRect.left - navRect.left + nav.scrollLeft;
    const width = elRect.width;
    const height = elRect.height;

    const shouldAnimate = hasPositionedRef.current;
    hasPositionedRef.current = true;
    setIndicator({ top, left, width, height, visible: true, animate: shouldAnimate });
  }, [activeHref]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator, collapsed, open]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => measureIndicator());
    ro.observe(nav);
    const t = setTimeout(measureIndicator, 310);
    window.addEventListener('resize', measureIndicator);
    return () => {
      ro.disconnect();
      clearTimeout(t);
      window.removeEventListener('resize', measureIndicator);
    };
  }, [measureIndicator, collapsed]);

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-[#040A14]/75 backdrop-blur-md transition-opacity lg:hidden" onClick={onClose} />}
      <aside className={clsx(
        'sidebar-bg fixed inset-y-0 left-0 z-40 flex flex-col transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0',
        collapsed ? 'w-[268px] lg:w-[84px]' : 'w-[268px]',
        open ? 'translate-x-0' : '-translate-x-full'
      )}>
        {/* Brand Header + Collapse Control */}
        <div className={clsx(
          'relative flex h-[76px] shrink-0 items-center border-b border-white/[0.08] transition-all duration-300',
          collapsed ? 'justify-center px-3 lg:px-0' : 'gap-3 px-5'
        )}>
          <span className="pointer-events-none absolute inset-x-4 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D9AF35]/45 to-transparent" />
          <Link href="/dashboard" onClick={onClose} className={clsx('flex items-center gap-3 overflow-hidden', collapsed && 'lg:justify-center')}>
            <div className="shrink-0 rounded-xl p-0.5 ring-1 ring-[#D9AF35]/35 shadow-[0_0_22px_rgba(217,175,53,0.2)]">
              <Logo size={36} />
            </div>
            <span className={clsx(
              'whitespace-nowrap font-display text-[18px] font-bold tracking-tight text-white transition-all duration-200',
              collapsed && 'lg:hidden'
            )}>
              Construction ERP
            </span>
          </Link>

          <button className="ml-auto rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white lg:hidden" onClick={onClose} aria-label="Close menu">
            <X size={19} />
          </button>

          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="absolute -right-3.5 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#D9AF35]/50 bg-[#0D192B] text-[#F6E3A1] shadow-[0_4px_14px_rgba(4,10,20,0.6)] transition duration-200 hover:scale-110 hover:border-[#F6E3A1] hover:bg-[#142642] lg:flex"
            >
              {collapsed ? <ChevronRight size={14} strokeWidth={2.5} /> : <ChevronLeft size={14} strokeWidth={2.5} />}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav ref={navRef} className={clsx('nav-scroll relative flex-1 overflow-y-auto py-5 transition-all duration-300', collapsed ? 'px-3 lg:px-3' : 'px-3.5')}>
          {/* Smoothly gliding dark-navy active highlight with thin glowing gold border */}
          {indicator.visible && (
            <div
              aria-hidden="true"
              className={clsx(
                'pointer-events-none absolute z-0 overflow-hidden rounded-xl border border-[#D9AF35]/75',
                indicator.animate && 'transition-[top,left,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
              )}
              style={{
                top: indicator.top,
                left: indicator.left,
                width: indicator.width,
                height: indicator.height,
                background: 'linear-gradient(135deg, #17386E 0%, #0E254C 55%, #091834 100%)',
                boxShadow: '0 0 20px -5px rgba(217, 175, 53, 0.42), inset 0 1px 0 rgba(246, 227, 161, 0.22), 0 10px 22px -12px rgba(2, 6, 14, 0.85)',
              }}
            >
              <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#F6E3A1] via-[#D9AF35] to-[#B88714] shadow-[0_0_10px_rgba(246,227,161,0.9)]" />
            </div>
          )}

          {groups.map((g, gi) => (
            <div key={g.group} className="relative z-10 mb-5 last:mb-2">
              {collapsed ? (
                <div className="mb-2.5 flex items-center justify-center lg:px-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#D9AF35]/70 lg:hidden">{g.group}</p>
                  {gi > 0 && <span className="hidden h-px w-8 bg-gradient-to-r from-transparent via-[#D9AF35]/30 to-transparent lg:block" />}
                </div>
              ) : (
                <div className="mb-2 flex items-center gap-2.5 px-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#D9AF35]/70">{g.group}</p>
                  <span className="h-px flex-1 bg-gradient-to-r from-white/[0.08] to-transparent" />
                </div>
              )}

              <div className="space-y-1">
                {g.items.map((item) => {
                  const Icon = Icons[item.icon] || Icons.Circle;
                  const active = item.href === activeHref;
                  return (
                    <Link
                      key={item.href}
                      ref={(el) => {
                        if (el) itemRefs.current[item.href] = el;
                        else delete itemRefs.current[item.href];
                      }}
                      href={item.href}
                      onClick={onClose}
                      title={collapsed ? item.label : undefined}
                      className={clsx(
                        'group relative flex items-center rounded-xl transition-colors duration-200',
                        collapsed ? 'gap-3 px-3 py-2.5 lg:justify-center lg:px-0 lg:py-2.5' : 'gap-3 px-3 py-2.5',
                        active
                          ? clsx(
                              'text-white',
                              !indicator.visible && 'border border-[#D9AF35]/75 bg-[#0E254C] shadow-[0_0_20px_-5px_rgba(217,175,53,0.42)]'
                            )
                          : 'border border-transparent text-[#9FB0C9] hover:bg-white/[0.045] hover:text-white'
                      )}
                    >
                      <span className={clsx(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200',
                        active
                          ? 'bg-[#091834] text-[#F6E3A1] ring-1 ring-[#D9AF35]/60 shadow-[0_0_12px_rgba(217,175,53,0.35)]'
                          : 'text-[#7F93B0] group-hover:scale-105 group-hover:text-[#F6E3A1]'
                      )}>
                        <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                      </span>

                      <span className={clsx(
                        'truncate text-[13.5px] transition-colors duration-200',
                        active ? 'font-semibold text-[#F6E3A1]' : 'font-medium',
                        collapsed && 'lg:hidden'
                      )}>
                        {item.label}
                      </span>

                      {active && !collapsed && (
                        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[#F6E3A1] shadow-[0_0_8px_#F6E3A1]" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
