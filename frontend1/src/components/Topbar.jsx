'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, LogOut, Menu, CheckCheck, KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api, { SOCKET_URL } from '@/lib/api';
import { io } from 'socket.io-client';

export default function Topbar({ onMenu }) {
  const { user, auth, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef(null);
  const initials = (user?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { limit: 30 } });
      setItems(data.data || []);
      setUnread(data.unread || 0);
    } catch {
      // Notification service is optional during staged deployment; keep the rest of the ERP usable.
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const token = auth?.token;
    const socket = token ? io(SOCKET_URL, { auth: { token }, transports: ['websocket', 'polling'] }) : null;
    socket?.on('notification:new', (item) => {
      setItems((old) => [item, ...old.filter((n) => n._id !== item._id)].slice(0, 30));
      if (!item.readAt) setUnread((count) => count + 1);
    });
    // Fallback refresh also recovers events missed while the browser was offline.
    const timer = setInterval(loadNotifications, 60000);
    const onFocus = () => loadNotifications();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(timer); window.removeEventListener('focus', onFocus); socket?.disconnect(); };
  }, [loadNotifications, auth?.token, user?.id]);

  useEffect(() => {
    const close = (event) => { if (panelRef.current && !panelRef.current.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', onKey); };
  }, []);

  const markRead = async (item) => {
    if (!item.readAt) {
      try {
        await api.patch(`/notifications/${item._id}/read`);
        setItems((old) => old.map((n) => n._id === item._id ? { ...n, readAt: new Date().toISOString() } : n));
        setUnread((n) => Math.max(0, n - 1));
      } catch {}
    }
    if (item.href) { setOpen(false); router.push(item.href); }
  };

  const markAllRead = async () => {
    setLoading(true);
    try {
      await api.patch('/notifications/read-all');
      setItems((old) => old.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
      setUnread(0);
    } finally { setLoading(false); }
  };

  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center gap-3 border-b border-[#0B1B36]/10 bg-white/80 px-4 shadow-[0_6px_28px_-18px_rgba(6,13,26,0.22)] backdrop-blur-xl sm:px-8">
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D9AF35]/50 to-transparent" />
      <button className="rounded-xl border border-[#CFD7E5] bg-white p-2.5 text-[#0B1B36] shadow-sm transition hover:border-[#D9AF35] hover:bg-[#FDF7E3]/50 lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu size={19} /></button>

      <div className="ml-auto flex items-center gap-3">
        <div className="relative" ref={panelRef}>
          <button onClick={() => { setOpen((v) => !v); loadNotifications(); }}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#CFD7E5] bg-white text-[#0B1B36] shadow-sm transition duration-200 hover:-translate-y-px hover:border-[#D9AF35] hover:bg-[#FDF7E3]/50 hover:shadow-[0_6px_18px_-6px_rgba(217,175,53,0.45)]"
            aria-label="Notifications" aria-expanded={open}>
            <Bell size={18} strokeWidth={1.85} />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-gradient-to-b from-[#F6E3A1] to-[#D9AF35] px-1 text-[10px] font-bold text-[#060D1A] shadow-sm ring-2 ring-white">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </button>
          {open && (
            <div className="animate-modal absolute right-0 top-14 z-50 w-[min(92vw,420px)] overflow-hidden rounded-2xl border border-[#0B1B36]/15 bg-white shadow-[0_30px_80px_-20px_rgba(4,10,20,0.45)]">
              <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] px-5 py-4 text-white">
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#9E7412]" />
                <div>
                  <p className="font-display text-lg font-bold text-white">Notifications</p>
                  <p className="text-xs font-medium text-[#B8C6DC]">{unread} unread</p>
                </div>
                <button onClick={markAllRead} disabled={!unread || loading} className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9AF35]/35 bg-[#D9AF35]/15 px-3 py-1.5 text-xs font-semibold text-[#F6E3A1] transition hover:bg-[#D9AF35]/25 disabled:opacity-40"><CheckCheck size={14} /> Mark all read</button>
              </div>
              <div className="max-h-[420px] divide-y divide-[#EEF2F7] overflow-y-auto">
                {items.length === 0 && <p className="px-5 py-12 text-center text-sm text-slate-500">You're all caught up.</p>}
                {items.map((item) => (
                  <button key={item._id} onClick={() => markRead(item)} className={`block w-full px-5 py-3.5 text-left transition hover:bg-[#F5F7FB] ${!item.readAt ? 'border-l-[3px] border-l-[#D9AF35] bg-[#FDF7E3]/55' : ''}`}>
                    <div className="flex items-start gap-3">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt ? 'bg-slate-300' : 'bg-[#D9AF35] ring-4 ring-[#D9AF35]/20'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#0B1B36]">{item.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{item.message}</span>
                        <span className="mt-1.5 block text-[11px] font-medium text-slate-400">{new Date(item.createdAt).toLocaleString()}</span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
              <div className="border-t border-[#EEF2F7] bg-[#FAFBFD] px-5 py-3 text-center">
                <Link href="/notifications" onClick={() => setOpen(false)} className="text-xs font-bold text-[#14213D] hover:text-[#9E7412]">
                  View full history & alert preferences →
                </Link>
              </div>
            </div>
          )}
        </div>

        <span className="hidden h-7 w-px bg-[#DDE3EE] sm:block" />

        <Link href="/profile" title="Profile & Password Settings" className="flex items-center gap-3 rounded-2xl border border-[#DDE3EE] bg-[#F7F9FC] py-1.5 pl-1.5 pr-1.5 shadow-sm transition hover:border-[#D4AF37] hover:bg-[#FDF7E3]/40 sm:pl-4">
          <div className="hidden text-right sm:block">
            <p className="text-[13px] font-bold leading-tight text-[#0B1B36]">{user?.name}</p>
            <p className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#FDF7E3] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9E7412] ring-1 ring-[#D9AF35]/30">
              {user?.roleLabel} <KeyRound size={9} />
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#14305B] to-[#060D1A] text-xs font-bold text-[#F6E3A1] ring-1 ring-[#D9AF35]/50 shadow-sm">{initials}</div>
        </Link>
        <button onClick={logout} className="btn-outline px-3 py-2 text-xs sm:text-sm" title="Logout"><LogOut size={16} /><span className="hidden sm:inline">Logout</span></button>
      </div>
    </header>
  );
}
