'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '@/lib/api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(null); // { token, user, permissions }
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('erp_auth');
      if (raw) setAuth(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  // re-sync role + permissions from the server on every app load (admin may have changed the role)
  useEffect(() => {
    if (!auth?.token) return;
    api.get('/auth/me').then((r) => {
      const next = { token: auth.token, user: r.data.user, permissions: r.data.permissions };
      localStorage.setItem('erp_auth', JSON.stringify(next));
      setAuth(next);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.token]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const next = { token: data.token, user: data.user, permissions: data.permissions };
    localStorage.setItem('erp_auth', JSON.stringify(next));
    setAuth(next);
    return next;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('erp_auth');
    setAuth(null);
    window.location.href = '/login';
  }, []);

  // can('projects', 'c') -> does the logged in role have "create" on projects?
  const can = useCallback((mod, act = 'r') => !!auth?.permissions?.[mod]?.includes(act), [auth]);

  return <AuthCtx.Provider value={{ user: auth?.user, auth, ready, login, logout, can }}>{children}</AuthCtx.Provider>;
}
