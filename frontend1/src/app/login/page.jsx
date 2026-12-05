'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { errMsg } from '@/lib/api';
import Logo from '@/components/Logo';

const showcaseBg = {
  backgroundColor: '#060D1A',
  backgroundImage: `
    radial-gradient(circle at 25% 25%, rgba(217,175,53,0.18) 0%, transparent 50%),
    linear-gradient(135deg, rgba(6,13,26,0.72) 0%, rgba(11,27,54,0.88) 100%),
    url('/images/login-bg.jpg')
  `,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
};

const field = 'w-full rounded-xl border border-white/15 bg-[#060D1A]/70 py-3.5 pl-11 text-[15px] text-white outline-none transition duration-200 placeholder:text-white/35 hover:border-white/30 focus:border-[#F6E3A1] focus:bg-[#060D1A]/90 focus:ring-4 focus:ring-[#D9AF35]/20';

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
    <main className="grid min-h-screen bg-[#060D1A] lg:grid-cols-12">
      {/* Left Architectural Showcase Panel (Desktop) */}
      <section className="relative hidden overflow-hidden border-r border-[#D9AF35]/20 p-12 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7" style={showcaseBg}>
        <div className="pointer-events-none absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(217,175,53,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(217,175,53,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }} />
        <span className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full border border-[#D9AF35]/20" />
        <span className="pointer-events-none absolute -bottom-48 -right-48 h-[32rem] w-[32rem] rounded-full border border-white/10" />

        <div className="relative flex items-center gap-4">
          <div className="rounded-2xl p-1 ring-1 ring-[#D9AF35]/45 shadow-[0_0_32px_rgba(217,175,53,0.28)]">
            <Logo size={48} />
          </div>
          <div className="h-px w-16 bg-gradient-to-r from-[#D9AF35] to-transparent" />
        </div>

        <div className="relative max-w-xl">
          <h1 className="font-display text-5xl font-extrabold leading-[1.06] tracking-tight text-white xl:text-6xl">
            Construction ERP
          </h1>
          <div className="mt-5 h-1 w-20 rounded-full bg-gradient-to-r from-[#F6E3A1] to-[#D9AF35]" />
          <p className="mt-6 text-lg leading-relaxed text-[#CBD6E8]">
            Projects, site work, stores and accounts in one place.
          </p>
        </div>

        <div className="relative h-px w-full bg-gradient-to-r from-[#D9AF35]/40 via-white/15 to-transparent" />
      </section>

      {/* Right Authentication Panel */}
      <section className="relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#081221] via-[#0B182D] to-[#050B16] px-4 py-10 sm:px-8 lg:col-span-6 xl:col-span-5">
        <span className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#D9AF35]/10 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#1D3E73]/25 blur-3xl" />

        <div className="animate-page relative w-full max-w-[440px]">
          {/* Mobile/Tablet Brand Header */}
          <div className="mb-8 flex flex-col items-center text-center text-white lg:hidden">
            <div className="rounded-2xl p-1.5 ring-1 ring-[#D9AF35]/45 shadow-[0_0_34px_rgba(217,175,53,0.28)]">
              <Logo size={54} />
            </div>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight">Construction ERP</h1>
            <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-[#CBD6E8]">Projects, site work, stores and accounts in one place.</p>
          </div>

          <form onSubmit={submit} className="relative overflow-hidden rounded-[26px] border border-white/15 bg-[#111927]/75 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
            <div className="h-[3px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D9AF35]" />
            <div className="space-y-6 p-7 sm:p-9">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-white">Sign in</h2>
                <p className="mt-1.5 text-sm text-[#A9B9D1]">Use the account your administrator gave you.</p>
              </div>

              <div>
                <label htmlFor="email" className="mb-2 block text-[13px] font-semibold text-white/90">Email</label>
                <div className="relative">
                  <Mail size={17} strokeWidth={1.85} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#F6E3A1]" />
                  <input id="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={`${field} pr-4`} placeholder="you@company.com" />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-[13px] font-semibold text-white/90">Password</label>
                <div className="relative">
                  <Lock size={17} strokeWidth={1.85} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#F6E3A1]" />
                  <input id="password" type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} pr-12`} placeholder="Enter your password" />
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 transition hover:text-[#F6E3A1]" aria-label={show ? 'Hide password' : 'Show password'}>
                    {show ? <EyeOff size={17} strokeWidth={1.85} /> : <Eye size={17} strokeWidth={1.85} />}
                  </button>
                </div>
              </div>

              {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/15 px-3.5 py-2.5 text-sm text-red-100">{error}</p>}

              <button type="submit" disabled={loading}
                className="w-full rounded-xl border border-[#F6E3A1]/70 py-3.5 text-[15px] font-bold text-[#060D1A] shadow-[0_12px_30px_-8px_rgba(217,175,53,0.55),inset_0_1px_0_rgba(255,255,255,0.6)] transition duration-200 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_18px_36px_-8px_rgba(217,175,53,0.68)] active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: 'linear-gradient(180deg, #F6E3A1 0%, #DFB53D 55%, #C8971C 100%)' }}>
                {loading ? 'Signing in…' : 'Sign in'}
              </button>

              <p className="border-t border-white/10 pt-4 text-center text-xs text-[#91A3BF]">Forgot your password? Ask your administrator to reset it.</p>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
