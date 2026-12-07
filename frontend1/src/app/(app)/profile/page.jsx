'use client';
import { useState } from 'react';
import { Download, Eye, EyeOff, FolderKanban, KeyRound, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Badge from '@/components/Badge';

export default function ProfilePage() {
  const { user, updateToken } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [msg, setMsg] = useState(null);

  const downloadBackup = async () => {
    setBackingUp(true);
    try {
      const r = await api.get('/dashboard/backup', { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `construction-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMsg({ type: 'error', text: errMsg(err) });
    } finally {
      setBackingUp(false);
    }
  };

  const initials = (user?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (newPassword.length < 6) {
      setMsg({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put('/auth/change-password', { currentPassword, newPassword });
      if (data.token) updateToken(data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg({ type: 'ok', text: 'Password updated. All other active sessions have been signed out.' });
    } catch (err) {
      setMsg({ type: 'error', text: errMsg(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="card relative overflow-hidden border-t-[3px] border-t-[#D4AF37] bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] p-6 text-white sm:p-7">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D4AF37] font-display text-2xl font-extrabold text-[#14213D] shadow-md">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">{user?.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-[#CBD6E8]">
              <span className="rounded-full bg-[#D4AF37]/20 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-[#F6E3A1] ring-1 ring-[#D4AF37]/40">
                {user?.roleLabel}
              </span>
              {user?.email && <span className="inline-flex items-center gap-1.5"><Mail size={14} className="text-[#D4AF37]" /> {user.email}</span>}
              {user?.phone && <span className="inline-flex items-center gap-1.5"><Phone size={14} className="text-[#D4AF37]" /> {user.phone}</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card border-t-[3px] border-t-[#14213D] p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-[#EDF1F7] pb-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14213D] text-[#F6E3A1]"><User size={18} /></span>
            <h2 className="text-lg font-bold text-[#14213D]">Account & Project Scope</h2>
          </div>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] px-4 py-3">
              <dt className="font-medium text-slate-500">Full Name</dt>
              <dd className="font-semibold text-[#14213D]">{user?.name}</dd>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] px-4 py-3">
              <dt className="font-medium text-slate-500">Role</dt>
              <dd className="font-semibold text-[#14213D]">{user?.roleLabel}</dd>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] px-4 py-3">
              <dt className="font-medium text-slate-500">Session Security</dt>
              <dd className="inline-flex items-center gap-1.5 font-semibold text-emerald-700"><ShieldCheck size={15} /> Token-version protected</dd>
            </div>
          </dl>

          <div className="mt-5">
            <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <FolderKanban size={14} className="text-[#D4AF37]" /> Assigned Projects
            </h3>
            {(!user?.assignedProjects || user.assignedProjects.length === 0) ? (
              <p className="rounded-xl border border-dashed border-[#D8E0ED] bg-[#FAFBFD] px-4 py-3 text-xs text-slate-500">
                {['super_admin', 'owner', 'general_manager', 'accountant', 'finance_manager', 'hr_manager', 'store_manager', 'purchase_manager', 'auditor'].includes(user?.role)
                  ? 'Your role has organization-wide access across projects.'
                  : 'No specific projects assigned yet. Contact your administrator.'}
              </p>
            ) : (
              <div className="space-y-2">
                {user.assignedProjects.map((p) => (
                  <div key={p._id || p} className="flex items-center justify-between rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm">
                    <span className="font-semibold text-[#14213D]">{p.name ? `${p.code} · ${p.name}` : String(p)}</span>
                    {p.status && <Badge value={p.status} />}
                  </div>
                ))}
              </div>
            )}
          </div>
          {user?.role === 'super_admin' && (
            <div className="mt-5 border-t border-[#EDF1F7] pt-4">
              <button type="button" onClick={downloadBackup} disabled={backingUp} className="btn-outline w-full text-xs">
                <Download size={15} /> {backingUp ? 'Generating Snapshot…' : 'Download Database JSON Backup'}
              </button>
            </div>
          )}
        </section>

        <section className="card border-t-[3px] border-t-[#D4AF37] p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-[#EDF1F7] pb-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF7E3] text-[#9E7412] ring-1 ring-[#D4AF37]/40"><KeyRound size={18} /></span>
            <div>
              <h2 className="text-lg font-bold text-[#14213D]">Change Password</h2>
              <p className="text-xs text-slate-500">Updating your password invalidates all older login sessions.</p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="cur-pw" className="label">Current password <span className="text-red-500">*</span></label>
              <div className="relative">
                <input id="cur-pw" type={showCurrent ? 'text' : 'password'} required autoComplete="current-password" className="input pr-11" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                <button type="button" onClick={() => setShowCurrent((s) => !s)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#14213D]" aria-label="Toggle current password">
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="new-pw" className="label">New password <span className="text-red-500">*</span></label>
              <div className="relative">
                <input id="new-pw" type={showNew ? 'text' : 'password'} required minLength={6} autoComplete="new-password" className="input pr-11" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimum 6 characters" />
                <button type="button" onClick={() => setShowNew((s) => !s)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#14213D]" aria-label="Toggle new password">
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="conf-pw" className="label">Confirm new password <span className="text-red-500">*</span></label>
              <input id="conf-pw" type="password" required minLength={6} autoComplete="new-password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>

            {msg && (
              <p role="alert" className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${msg.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                {msg.text}
              </p>
            )}

            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? 'Updating password…' : 'Update password'}
            </button>
          </form>
          {user?.role === 'super_admin' && (
            <div className="mt-5 border-t border-[#EDF1F7] pt-4">
              <button type="button" onClick={downloadBackup} disabled={backingUp} className="btn-outline w-full text-xs">
                <Download size={15} /> {backingUp ? 'Generating Snapshot…' : 'Download Database JSON Backup'}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
