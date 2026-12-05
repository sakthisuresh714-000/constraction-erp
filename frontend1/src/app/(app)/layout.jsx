'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';

export default function AppLayout({ children }) {
  const { auth, ready } = useAuth();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem('erp_sidebar_collapsed') === '1') setCollapsed(true);
    } catch {}
  }, []);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('erp_sidebar_collapsed', next ? '1' : '0'); } catch {}
      return next;
    });
  };

  useEffect(() => { if (ready && !auth?.token) router.replace('/login'); }, [ready, auth, router]);

  if (!ready || !auth?.token) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3.5 bg-[#060D1A] text-white">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-[#D9AF35]/25 border-t-[#D9AF35]" />
        <span className="text-sm font-medium tracking-wide text-[#CBD6E8]">Loading…</span>
      </div>
    );
  }
  return (
    <div className="min-h-screen">
      <Sidebar open={menu} onClose={() => setMenu(false)} collapsed={collapsed} onToggle={toggleSidebar} />
      <div className={`transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? 'lg:pl-[84px]' : 'lg:pl-[268px]'}`}>
        <Topbar onMenu={() => setMenu(true)} />
        <main className="animate-page mx-auto max-w-[1480px] p-4 sm:p-7 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
