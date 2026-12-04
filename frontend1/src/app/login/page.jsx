'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { errMsg } from '@/lib/api';
import Logo from '@/components/Logo';

const bg = {
  backgroundColor: '#26374A',
  backgroundImage: `
    linear-gradient(rgba(19,36,58,.45), rgba(19,36,58,.65)),
    url('/images/login-bg.jpg'),
    linear-gradient(rgba(217,175,53,.09) 1px, transparent 1px),
    linear-gradient(90deg, rgba(217,175,53,.09) 1px, transparent 1px)
  `,
  backgroundSize: 'cover, cover, 44px 44px, 44px 44px',
  backgroundPosition: 'center',
};

const field = 'w-full rounded-xl border border-white/20 bg-[#06152B]/35 py-3 pl-11 text-[15px] text-white outline-none transition placeholder:text-white/40 focus:border-[#F0D477] focus:bg-[#06152B]/50 focus:ring-4 focus:ring-[#F0D477]/15';

export default function LoginPage() {
  const router = useRouter();
  const { login, auth, ready } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (ready && auth?.token) router.replace('/dashboard'); }, [ready, auth, router]);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try { await login(email, password); router.replace('/dashboard'); }
    catch (err) { setError(errMsg(err)); }
    finally { setLoading(false); }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10" style={bg}>
      <div className="w-full max-w-[440px]">
        <div className="mb-8 flex flex-col items-center text-center text-white">
          <Logo size={56} />
          <h1 className="mt-5 font-display text-[44px] font-semibold leading-none tracking-tight">Construction ERP</h1>
          <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-white/70">Projects, site work, stores and accounts in one place.</p>
        </div>

        <form onSubmit={submit} className="overflow-hidden rounded-[22px] border border-white/20 bg-[#0A2142]/40 shadow-[0_30px_80px_-20px_rgba(0,0,0,.65)] backdrop-blur-2xl">
          <div className="h-px bg-gradient-to-r from-transparent via-[#F0D477] to-transparent" />
          <div className="space-y-5 p-8">
            <div>
              <h2 className="font-display text-3xl font-semibold text-white">Sign in</h2>
              <p className="mt-1 text-sm text-white/65">Use the account your administrator gave you.</p>
            </div>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-white/85">Email</label>
              <div className="relative">
                <Mail size={17} strokeWidth={1.75} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#F0D477]" />
                <input id="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={`${field} pr-4`} placeholder="you@company.com" />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-white/85">Password</label>
              <div className="relative">
                <Lock size={17} strokeWidth={1.75} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#F0D477]" />
                <input id="password" type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} pr-12`} placeholder="Enter your password" />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/55 transition hover:text-[#F0D477]" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={17} strokeWidth={1.75} /> : <Eye size={17} strokeWidth={1.75} />}
                </button>
              </div>
            </div>

            {error && <p role="alert" className="rounded-lg border border-red-300/30 bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>}

            <button type="submit" disabled={loading}
              className="w-full rounded-xl py-3.5 text-base font-semibold text-[#1B1503] shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              style={{ background: 'linear-gradient(180deg, #F4DC8A 0%, #D9AF35 100%)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.5)' }}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>

            <p className="border-t border-white/10 pt-4 text-center text-xs text-white/55">Forgot your password? Ask your administrator to reset it.</p>
          </div>
        </form>
      </div>
    </main>
  );
}
