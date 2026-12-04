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

  useEffect(() => { if (ready && !auth?.token) router.replace('/login'); }, [ready, auth, router]);

  if (!ready || !auth?.token) {
    return <div className="flex h-screen items-center justify-center text-slate-500">Loading…</div>;
  }
  return (
    <div className="min-h-screen">
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <div className="lg:pl-64">
        <Topbar onMenu={() => setMenu(true)} />
        <main className="mx-auto max-w-[1440px] p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
