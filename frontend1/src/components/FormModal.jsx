'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { pretty } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';

const today = () => new Date().toISOString().slice(0, 10);

const initial = (fields, record, defaults) => {
  const v = {};
  fields.forEach((f) => {
    const raw = record ? record[f.name] : undefined;
    if (f.type === 'ref') v[f.name] = raw?._id || raw || '';
    else if (f.type === 'multiref') v[f.name] = Array.isArray(raw) ? raw.map((x) => x?._id || x) : [];
    else if (f.type === 'date') v[f.name] = raw ? String(raw).slice(0, 10) : !record && f.today ? today() : '';
    else if (f.type === 'checkbox') v[f.name] = raw ?? f.default ?? false;
    else if (f.type === 'file') v[f.name] = null;
    else v[f.name] = raw ?? f.default ?? '';
  });
  return { ...v, ...(record ? {} : defaults || {}) };
};

export default function FormModal({ cfg, record, onClose, onSaved }) {
  const { can } = useAuth();
  const isEdit = !!record?._id;

  // only render fields that apply for this mode / role
  const fields = cfg.fields.filter((f) =>
    !(isEdit && f.hideOnEdit) && !(!isEdit && f.hideOnCreate) && !(f.ref?.perm && !can(f.ref.perm, 'r')));

  const [values, setValues] = useState(() => initial(fields, record, cfg.defaults));
  const [options, setOptions] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fields.filter((f) => ['ref', 'multiref'].includes(f.type)).forEach((f) => {
      api.get(`/${f.ref.endpoint}`, { params: { ...(f.ref.query || {}), limit: 500 } })
        .then((r) => setOptions((o) => ({ ...o, [f.name]: r.data.data })))
        .catch(() => setOptions((o) => ({ ...o, [f.name]: [] })));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name, val) => setValues((v) => ({ ...v, [name]: val }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const hasFile = fields.some((f) => f.type === 'file');
      let payload;
      if (hasFile) {
        payload = new FormData();
        Object.entries({ ...(cfg.defaults || {}), ...values }).forEach(([k, v]) => {
          if (v === '' || v === null || v === undefined) return;
          payload.append(k, v);
        });
      } else {
        payload = { ...(cfg.defaults || {}) };
        fields.forEach((f) => {
          let v = values[f.name];
          if (f.type === 'number') v = v === '' ? (isEdit ? null : undefined) : Number(v);
          else if (v === '') v = isEdit ? null : undefined;
          if (v !== undefined) payload[f.name] = v;
        });
      }
      const res = isEdit ? await api.put(`/${cfg.endpoint}/${record._id}`, payload) : await api.post(`/${cfg.endpoint}`, payload);
      onSaved(res.data.message || `${cfg.singular} ${isEdit ? 'updated' : 'created'}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const renderInput = (f) => {
    const common = { id: f.name, className: 'input', value: values[f.name] ?? '', onChange: (e) => set(f.name, e.target.value) };
    const req = f.required || (!isEdit && f.requiredOnCreate);
    switch (f.type) {
      case 'textarea': return <textarea {...common} rows={3} required={req} />;
      case 'select':
        return (
          <select {...common} required={req}>
            {f.options.map((o) => { const val = o.value ?? o; return <option key={val} value={val}>{o.label ?? pretty(val)}</option>; })}
          </select>
        );
      case 'ref':
        return (
          <select {...common} required={req}>
            <option value="">— Select —</option>
            {(options[f.name] || []).map((o) => <option key={o._id} value={o._id}>{o[f.ref.label]}</option>)}
          </select>
        );
      case 'multiref':
        return (
          <select id={f.name} className="input min-h-28" multiple value={values[f.name] || []}
            onChange={(e) => set(f.name, Array.from(e.target.selectedOptions, (o) => o.value))}>
            {(options[f.name] || []).map((o) => <option key={o._id} value={o._id}>{o[f.ref.label]}</option>)}
          </select>
        );
      case 'checkbox':
        return <input id={f.name} type="checkbox" className="h-5 w-5 rounded accent-[#0A2142]" checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />;
      case 'file':
        return <input id={f.name} type="file" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-[#0A2142] file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-[#F3DC8D] hover:file:bg-[#12315F]" required={req} onChange={(e) => set(f.name, e.target.files[0] || null)} />;
      case 'number': return <input {...common} type="number" step="any" min="0" required={req} />;
      default: return <input {...common} type={f.type || 'text'} required={req} autoComplete={f.type === 'password' ? 'new-password' : undefined} />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-12">
      <form onSubmit={submit} className="card animate-modal w-full max-w-2xl overflow-hidden border-[#D9AF35]/30 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.75)]">
        <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] px-6 py-5 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D9AF35]" />
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{isEdit ? 'Edit' : 'Add'} {cfg.singular.toLowerCase()}</h2>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] transition hover:bg-white/20" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-1 gap-5 px-6 py-6 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.name} className={f.full ? 'sm:col-span-2' : ''}>
              <label htmlFor={f.name} className="label">{f.label}{(f.required || (!isEdit && f.requiredOnCreate)) && <span className="text-red-500"> *</span>}</label>
              {renderInput(f)}
            </div>
          ))}
        </div>
        {error && <p role="alert" className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-[#DDE3EE] bg-[#F7F9FC] px-6 py-4">
          <button type="button" onClick={onClose} className="btn-outline">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}
