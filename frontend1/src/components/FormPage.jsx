'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Briefcase, Building2, Calendar, Check, FileText, FolderKanban, Hash, IndianRupee, Landmark, Lock,
  Mail, MapPin, Package, Percent, Phone, Plus, Tag, Trash2, Upload, User, Wrench,
} from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { money, pretty } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { usesFormPage, FLASH_KEY } from '@/lib/formPages';
import { groupFields, iconKeyFor, placeholderFor } from '@/lib/formFields';
import { buildPayload, initialValues, loadRefOptions } from '@/lib/formHelpers';

const ICONS = {
  mail: Mail, phone: Phone, lock: Lock, landmark: Landmark, pin: MapPin, rupee: IndianRupee, calendar: Calendar,
  percent: Percent, text: FileText, project: FolderKanban, building: Building2, user: User, package: Package,
  briefcase: Briefcase, hash: Hash, tag: Tag, wrench: Wrench,
};

/** Full-page Add / Edit form for any module in lib/modules.js */
export default function FormPage({ moduleKey, cfg, id }) {
  const { can } = useAuth();
  const isEdit = !!id;
  const [record, setRecord] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/${cfg.endpoint}/${id}`).then((r) => setRecord(r.data.data)).catch((e) => setLoadError(errMsg(e)));
  }, [cfg, id, isEdit]);

  const listHref = `/${moduleKey}`;
  const back = <Link href={listHref} className="btn-outline mt-4 inline-flex"><ArrowLeft size={16} /> Back to {cfg.title}</Link>;

  if (!usesFormPage(moduleKey, cfg)) return <div className="card p-6"><p className="text-slate-600">This form opens as a pop-up on the {cfg.title} page.</p>{back}</div>;
  if (!can(cfg.perm, isEdit ? 'u' : 'c') || (isEdit && cfg.noEdit)) return <div className="card p-6"><p className="text-red-600">You do not have permission to {isEdit ? 'edit' : 'add'} {cfg.title.toLowerCase()}.</p>{back}</div>;
  if (loadError) return <div className="card p-6"><p className="text-red-600">{loadError}</p>{back}</div>;
  if (isEdit && !record) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="skeleton h-32 w-full rounded-2xl" />
        <div className="card space-y-4 p-6">
          <div className="skeleton h-6 w-44 rounded-lg" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="skeleton h-11 w-full rounded-xl" />
            <div className="skeleton h-11 w-full rounded-xl" />
            <div className="skeleton h-11 w-full rounded-xl" />
            <div className="skeleton h-11 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return <FormBody moduleKey={moduleKey} cfg={cfg} record={record} listHref={listHref} />;
}

function FormBody({ moduleKey, cfg, record, listHref }) {
  const { can } = useAuth();
  const router = useRouter();
  const isEdit = !!record?._id;

  const fields = useMemo(() => cfg.fields.filter((f) =>
    !(isEdit && f.hideOnEdit) && !(!isEdit && f.hideOnCreate) && !(f.ref?.perm && !can(f.ref.perm, 'r'))), [cfg, isEdit, can]);
  const groups = useMemo(() => groupFields(fields), [fields]);

  const [values, setValues] = useState(() => initialValues(fields, record, cfg.defaults));
  const [options, setOptions] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadRefOptions(fields, setOptions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name, val) => setValues((v) => ({ ...v, [name]: val }));
  const isReq = (f) => f.required || (!isEdit && f.requiredOnCreate);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      const payload = buildPayload(fields, values, cfg.defaults, isEdit);
      const res = isEdit ? await api.put(`/${cfg.endpoint}/${record._id}`, payload) : await api.post(`/${cfg.endpoint}`, payload);
      try { sessionStorage.setItem(FLASH_KEY, res.data.message || `${cfg.singular} ${isEdit ? 'updated' : 'created'}`); } catch { /* storage blocked */ }
      router.push(listHref);
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const renderInput = (f) => {
    const Icon = ICONS[iconKeyFor(f, moduleKey)] || FileText;
    const req = isReq(f);
    const wrap = (child, top) => (
      <div className="group relative">
        <Icon size={17} strokeWidth={1.75} className={`pointer-events-none absolute left-3.5 text-slate-400 transition group-focus-within:text-[#12315F] ${top ? 'top-3.5' : 'top-1/2 -translate-y-1/2'}`} />
        {child}
      </div>
    );
    const common = { id: f.name, className: 'input pl-11', value: values[f.name] ?? '', onChange: (e) => set(f.name, e.target.value), required: req };
    switch (f.type) {
      case 'textarea': return wrap(<textarea {...common} rows={4} placeholder={placeholderFor(f)} />, true);
      case 'select':
        return wrap(
          <select {...common}>{f.options.map((o) => { const val = o.value ?? o; return <option key={val} value={val}>{o.label ?? pretty(val)}</option>; })}</select>,
        );
      case 'ref':
        return wrap(
          <select {...common}>
            <option value="">Select {f.label.toLowerCase()}</option>
            {(options[f.name] || []).map((o) => <option key={o._id} value={o._id}>{o[f.ref.label]}</option>)}
          </select>,
        );
      case 'date': return wrap(<input {...common} type="date" />);
      case 'number': return wrap(<input {...common} type="number" step="any" min="0" placeholder={placeholderFor(f)} />);
      case 'multiref': {
        const sel = values[f.name] || [];
        const list = options[f.name] || [];
        return (
          <div className="flex flex-wrap gap-2 rounded-xl border border-[#D2DAE6] bg-[#F8FAFD] p-3.5" role="group" aria-label={f.label}>
            {list.length === 0 && <p className="text-sm text-slate-500">Nothing to select yet.</p>}
            {list.map((o) => {
              const on = sel.includes(o._id);
              return (
                <button key={o._id} type="button" aria-pressed={on}
                  onClick={() => set(f.name, on ? sel.filter((x) => x !== o._id) : [...sel, o._id])}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${on ? 'border-[#D9AF35]/60 bg-[#0A2142] text-white shadow-sm' : 'border-[#D2DAE6] bg-white text-[#33445E] hover:border-[#0A2142]'}`}>
                  {on && <Check size={14} strokeWidth={2.5} style={{ color: '#F3DC8D' }} />}{o[f.ref.label]}
                </button>
              );
            })}
          </div>
        );
      }
      case 'checkbox':
        return (
          <label htmlFor={f.name} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#D2DAE6] bg-[#FAFBFD] px-4 py-3.5 transition hover:border-[#0A2142]">
            <input id={f.name} type="checkbox" className="h-5 w-5 accent-[#0A2142]" checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
            <span className="text-sm font-medium text-[#2D3F5B]">{f.label}</span>
          </label>
        );
      case 'file':
        return (
          <>
            <label htmlFor={f.name} className="flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed border-[#C7D2E2] bg-[#F8FAFD] px-5 py-5 transition hover:border-[#D9AF35] hover:bg-[#FDF6DF]/35">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0A2142] text-[#F3DC8D] ring-1 ring-[#D9AF35]/35"><Upload size={19} /></span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[#0A2142]">
                  {values[f.name]?.name || (isEdit && record?.originalName ? `Current: ${record.originalName} (click to replace)` : 'Click to choose a file')}
                </span>
                <span className="block text-xs text-slate-500">{f.label}</span>
              </span>
            </label>
            <input id={f.name} type="file" className="sr-only" required={req} onChange={(e) => set(f.name, e.target.files[0] || null)} />
          </>
        );
      case 'items': {
        const list = Array.isArray(values[f.name]) ? values[f.name] : [];
        const mats = options[f.name] || [];
        const upd = (idx, patch) => set(f.name, list.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
        const addRow = () => set(f.name, [...list, {
          material: '', description: '', unit: '', quantity: '',
          ...(f.hasPricing ? { rate: '', gstPercent: 18, discountPercent: 0 } : {}),
          note: '',
        }]);
        const delRow = (idx) => set(f.name, list.filter((_, i) => i !== idx));
        const grand = f.hasPricing
          ? list.reduce((s, it) => {
              const base = Number(it.quantity || 0) * Number(it.rate || 0);
              const taxable = Math.max(0, base * (1 - Number(it.discountPercent || 0) / 100));
              return s + taxable * (1 + Number(it.gstPercent || 0) / 100);
            }, 0)
          : 0;
        return (
          <div className="space-y-3 rounded-2xl border border-[#D2DAE6] bg-[#F8FAFD] p-4">
            {list.map((it, idx) => (
              <div key={idx} className="grid gap-2.5 rounded-xl border border-[#E2E8F2] bg-white p-3 sm:grid-cols-12">
                {f.freeText ? (
                  <>
                    <div className="sm:col-span-4">
                      <label className="label text-[11px]">Item / Work Description</label>
                      <input className="input py-2 text-xs" placeholder="e.g. PCC M15 Foundation" value={it.description || ''} onChange={(e) => upd(idx, { description: e.target.value })} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="label text-[11px]">Unit</label>
                      <input className="input py-2 text-xs" placeholder="cum / sqft" value={it.unit || ''} onChange={(e) => upd(idx, { unit: e.target.value })} />
                    </div>
                  </>
                ) : (
                  <div className={f.hasPricing ? 'sm:col-span-4' : 'sm:col-span-6'}>
                    <label className="label text-[11px]">Material</label>
                    <select className="input py-2 text-xs" value={it.material || ''} onChange={(e) => {
                      const m = mats.find((x) => x._id === e.target.value);
                      upd(idx, { material: e.target.value, ...(f.hasPricing && m?.rate && !it.rate ? { rate: m.rate } : {}) });
                    }}>
                      <option value="">— Select material —</option>
                      {mats.map((m) => <option key={m._id} value={m._id}>{m.name} ({m.unit})</option>)}
                    </select>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="label text-[11px]">Qty</label>
                  <input type="number" step="any" min="0" className="input py-2 text-xs" value={it.quantity ?? ''} onChange={(e) => upd(idx, { quantity: e.target.value })} />
                </div>
                {f.hasPricing ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="label text-[11px]">Rate (₹)</label>
                      <input type="number" step="any" min="0" className="input py-2 text-xs" value={it.rate ?? ''} onChange={(e) => upd(idx, { rate: e.target.value })} />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="label text-[11px]">Disc%</label>
                      <input type="number" step="any" min="0" max="100" className="input px-2 py-2 text-xs" value={it.discountPercent ?? 0} onChange={(e) => upd(idx, { discountPercent: e.target.value })} />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="label text-[11px]">GST%</label>
                      <input type="number" step="any" min="0" max="100" className="input px-2 py-2 text-xs" value={it.gstPercent ?? 0} onChange={(e) => upd(idx, { gstPercent: e.target.value })} />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-3">
                    <label className="label text-[11px]">Item Note</label>
                    <input className="input py-2 text-xs" value={it.note || ''} onChange={(e) => upd(idx, { note: e.target.value })} placeholder="Optional" />
                  </div>
                )}
                <div className="flex items-end justify-end sm:col-span-1">
                  {list.length > 1 && (
                    <button type="button" onClick={() => delRow(idx)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Remove item">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button type="button" onClick={addRow} className="btn-outline px-3 py-1.5 text-xs">
                <Plus size={14} /> Add Line Item
              </button>
              {f.hasPricing && (
                <p className="text-xs font-bold text-[#14213D]">
                  Items Subtotal (incl. Disc & GST): <span className="font-display text-sm text-[#9E7412]">{money(grand)}</span>
                </p>
              )}
            </div>
          </div>
        );
      }
      case 'checklist': {
        const list = Array.isArray(values[f.name]) ? values[f.name] : [];
        const upd = (idx, patch) => set(f.name, list.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
        return (
          <div className="space-y-2.5 rounded-2xl border border-[#D2DAE6] bg-[#F8FAFD] p-4">
            {list.map((c, idx) => (
              <div key={idx} className="grid gap-2.5 rounded-xl border border-[#E2E8F2] bg-white p-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <input className="input py-2 text-xs" placeholder="Inspection check item..." value={c.item} onChange={(e) => upd(idx, { item: e.target.value })} />
                </div>
                <div className="flex items-center sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#14213D]">
                    <input type="checkbox" className="h-4 w-4 accent-[#14213D]" checked={c.passed !== false} onChange={(e) => upd(idx, { passed: e.target.checked })} />
                    {c.passed !== false ? 'Passed' : 'Failed'}
                  </label>
                </div>
                <div className="sm:col-span-4">
                  <input className="input py-2 text-xs" placeholder="Remarks" value={c.remarks || ''} onChange={(e) => upd(idx, { remarks: e.target.value })} />
                </div>
                <div className="flex justify-end sm:col-span-1">
                  <button type="button" onClick={() => set(f.name, list.filter((_, i) => i !== idx))} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Remove check">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            <button type="button" onClick={() => set(f.name, [...list, { item: '', passed: true, remarks: '' }])} className="btn-outline px-3 py-1.5 text-xs">
              <Plus size={14} /> Add Checklist Item
            </button>
          </div>
        );
      }
      default: {
        const type = f.type || 'text';
        return wrap(<input {...common} type={type} placeholder={placeholderFor(f)} autoComplete={type === 'password' ? 'new-password' : undefined} />);
      }
    }
  };

  const showTitles = groups.length > 1;

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-6">
      <div className="card relative overflow-hidden border-[#0B1B36]/15 bg-gradient-to-r from-[#060D1A] via-[#0B1B36] to-[#132B52] p-6 text-white shadow-[0_22px_50px_-22px_rgba(4,10,20,0.75)] sm:p-7">
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D9AF35]" />
        <Link href={listHref} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#F6E3A1] backdrop-blur-sm transition hover:border-[#D9AF35]/50 hover:bg-white/15">
          <ArrowLeft size={14} /> {cfg.title}
        </Link>
        <h1 className="font-display mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">{isEdit ? 'Edit' : 'Add'} {cfg.singular.toLowerCase()}</h1>
        <p className="mt-1 text-sm text-[#B8C6DC]">Fields marked <span className="text-[#F6E3A1]">*</span> are required</p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      {groups.map((g, gi) => (
        <section key={g.id} className="card animate-card overflow-hidden border-t-[3px] border-t-[#D9AF35]" style={{ animationDelay: `${gi * 45}ms` }}>
          {showTitles && (
            <div className="flex items-center gap-3 border-b border-[#EDF1F7] bg-[#FAFBFD] px-6 py-4">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B1B36] text-xs font-bold text-[#F6E3A1]">{gi + 1}</span>
              <h2 className="text-lg font-bold text-[#0B1B36]">{g.title}</h2>
            </div>
          )}
          <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2 sm:p-7">
            {g.fields.map((f) => (
              <div key={f.name} className={f.full || ['textarea', 'multiref', 'file', 'items', 'checklist'].includes(f.type) ? 'sm:col-span-2' : ''}>
                {f.type !== 'checkbox' && (
                  <label htmlFor={f.name} className="label">{f.label}{isReq(f) && <span className="text-red-500"> *</span>}</label>
                )}
                {renderInput(f)}
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="flex justify-end gap-3 pb-6">
        <Link href={listHref} className="btn-outline">Cancel</Link>
        <button type="submit" disabled={saving} className="btn-primary min-w-[9rem]">{saving ? 'Saving…' : isEdit ? 'Save changes' : `Save ${cfg.singular.toLowerCase()}`}</button>
      </div>
    </form>
  );
}
