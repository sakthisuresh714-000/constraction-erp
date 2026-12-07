'use client';
import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  danger = false,
  promptLabel,
  promptDefault = '',
  promptType = 'number',
  onConfirm,
  onCancel,
}) {
  const [inputVal, setInputVal] = useState(String(promptDefault ?? ''));

  useEffect(() => {
    if (open) setInputVal(String(promptDefault ?? ''));
  }, [open, promptDefault]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const submit = (e) => {
    e.preventDefault();
    onConfirm(promptLabel ? inputVal : true);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#040A14]/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <form onSubmit={submit} className="card animate-modal w-full max-w-md overflow-hidden border-[#D9AF35]/35 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.8)]">
        <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] px-5 py-4 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
          <div className="flex items-center gap-2.5">
            {danger && <AlertTriangle size={18} className="text-red-300" />}
            <h2 id="confirm-dialog-title" className="text-lg font-bold text-white">{title}</h2>
          </div>
          <button type="button" onClick={onCancel} className="rounded-lg p-1 text-[#F6E3A1] hover:bg-white/15" aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {message && <p className="text-sm leading-relaxed text-slate-600">{message}</p>}
          {promptLabel && (
            <div>
              <label htmlFor="confirm-prompt-input" className="label">{promptLabel}</label>
              <input
                id="confirm-prompt-input"
                type={promptType}
                step={promptType === 'number' ? 'any' : undefined}
                min={promptType === 'number' ? '0.0001' : undefined}
                required
                autoFocus
                className="input"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-[#DDE3EE] bg-[#F7F9FC] px-5 py-3.5">
          <button type="button" onClick={onCancel} className="btn-outline">Cancel</button>
          <button type="submit" className={danger ? 'btn-danger' : 'btn-gold'}>{confirmLabel}</button>
        </div>
      </form>
    </div>
  );
}
