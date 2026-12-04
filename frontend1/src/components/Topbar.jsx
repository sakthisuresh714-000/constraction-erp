'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, LogOut, Menu, CheckCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { io } from 'socket.io-client';

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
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
    const raw = typeof window !== 'undefined' ? localStorage.getItem('erp_auth') : null;
    let token = null;
    try { token = raw ? JSON.parse(raw)?.token : null; } catch {}
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
    const socket = token ? io(apiBase.replace(/\/api\/?$/, ''), { auth: { token }, transports: ['websocket', 'polling'] }) : null;
    socket?.on('notification:new', (item) => {
      setItems((old) => [item, ...old.filter((n) => n._id !== item._id)].slice(0, 30));
      if (!item.readAt) setUnread((count) => count + 1);
    });
    // Fallback refresh also recovers events missed while the browser was offline.
    const timer = setInterval(loadNotifications, 60000);
    const onFocus = () => loadNotifications();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(timer); window.removeEventListener('focus', onFocus); socket?.disconnect(); };
  }, [loadNotifications, user?._id]);

  useEffect(() => {
    const close = (event) => { if (panelRef.current && !panelRef.current.contains(event.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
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

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-[#E3E7EE] bg-white/85 px-4 backdrop-blur-md sm:px-8">
      <button className="rounded-lg p-2 text-navy hover:bg-slate-100 lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu size={22} /></button>
      {/* <p className="hidden text-sm text-slate-500 md:block">{today}</p> */}

      <div className="ml-auto flex items-center gap-3">
        <div className="relative" ref={panelRef}>
          <button onClick={() => { setOpen((v) => !v); loadNotifications(); }}
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#D9AF35] bg-white text-navy transition hover:border-[#12315F] hover:text-[#12315F]"
            aria-label="Notifications" aria-expanded={open}>
            <Bell size={18} strokeWidth={1.75} />
            {unread > 0 && <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#D9AF35] px-1 text-[10px] font-bold text-navy ring-2 ring-white">{unread > 99 ? '99+' : unread}</span>}
          </button>
          {open && (
            <div className="absolute right-0 top-14 z-50 w-[min(92vw,400px)] overflow-hidden rounded-2xl border border-[#E3E7EE] bg-white shadow-[0_24px_60px_-20px_rgba(10,33,66,.35)]">
              <div className="flex items-center justify-between border-b border-[#E3E7EE] px-5 py-4">
                <div><p className="font-display text-lg font-semibold text-navy">Notifications</p><p className="text-xs text-slate-500">{unread} unread</p></div>
                <button onClick={markAllRead} disabled={!unread || loading} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#12315F] hover:text-[#0A2142] disabled:opacity-40"><CheckCheck size={14} /> Mark all read</button>
              </div>
              <div className="max-h-[420px] overflow-y-auto">
                {items.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-500">You're all caught up.</p>}
                {items.map((item) => (
                  <button key={item._id} onClick={() => markRead(item)} className={`block w-full border-b border-slate-100 px-5 py-3.5 text-left transition hover:bg-slate-50 ${!item.readAt ? 'bg-[#FBF3D9]/60' : ''}`}>
                    <div className="flex items-start gap-3">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt ? 'bg-slate-300' : 'bg-[#3B6FB6]'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-navy">{item.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{item.message}</span>
                        <span className="mt-1 block text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <span className="hidden h-8 w-px bg-[#E3E7EE] sm:block" />

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold leading-tight text-navy">{user?.name}</p>
            <p className="text-xs text-slate-500">{user?.roleLabel}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#12315F] to-[#06152B] text-sm font-semibold text-white ring-2 ring-[#12315F]/20">{initials}</div>
        </div>
        <button onClick={logout} className="btn-outline px-3 py-2" title="Logout"><LogOut size={16} /><span className="hidden sm:inline">Logout</span></button>
      </div>
    </header>
  );
}
