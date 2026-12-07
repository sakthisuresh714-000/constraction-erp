'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CalendarRange, ChevronLeft, ChevronRight, CreditCard, Download, Eye, Filter, Inbox, LayoutList, Pencil, Plus, Printer, Scale, Search, Trash2, Warehouse, Wrench, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { MODULES } from '@/lib/modules';
import { fmtDate, pretty } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import FormModal from '@/components/FormModal';
import ConfirmDialog from '@/components/ConfirmDialog';
import Badge from '@/components/Badge';
import Cell from '@/components/Cell';
import GanttChart from '@/components/GanttChart';
import QuotationCompareModal from '@/components/QuotationCompareModal';
import PaymentModal from '@/components/PaymentModal';
import PayslipModal from '@/components/PayslipModal';
import EquipmentServiceModal from '@/components/EquipmentServiceModal';
import SiteInventoryPanel from '@/components/SiteInventoryPanel';
import { usesFormPage, FLASH_KEY } from '@/lib/formPages';

export default function ModulePage() {
  const { module } = useParams();
  const cfg = MODULES[module];
  if (!cfg) return <p className="card p-6 text-slate-600">Page not found.</p>;
  return <ModuleView key={module} moduleKey={module} cfg={cfg} />;
}

function AuditDetailModal({ row, onClose }) {
  useEffect(() => {
    if (!row) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [row, onClose]);

  if (!row) return null;
  const entries = Object.entries(row.changes || {});

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#040A14]/70 p-4 backdrop-blur-md sm:py-12"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-detail-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card animate-modal w-full max-w-2xl overflow-hidden border-[#D9AF35]/30 shadow-[0_36px_95px_-20px_rgba(4,10,20,0.75)]">
        <div className="relative flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#060D1A] via-[#14213D] to-[#1D325B] px-6 py-4 text-white">
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#9E7412] via-[#F6E3A1] to-[#D4AF37]" />
          <div>
            <h2 id="audit-detail-title" className="text-xl font-bold text-white">Audit Log Details</h2>
            <p className="mt-0.5 text-xs text-[#CBD6E8]">{row.module} · {row.recordLabel || row.recordId}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-[#F6E3A1] hover:bg-white/20" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Actor</p>
              <p className="mt-1 text-sm font-bold text-[#14213D]">{row.actor?.name || 'System'}</p>
              <p className="text-xs text-slate-500">{row.actor?.email || ''}</p>
            </div>
            <div className="rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Action</p>
              <div className="mt-1"><Badge value={row.action} /></div>
            </div>
            <div className="rounded-xl border border-[#E7ECF4] bg-[#FAFBFD] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Timestamp & IP</p>
              <p className="mt-1 text-xs font-semibold text-[#14213D]">{fmtDate(row.createdAt)}</p>
              <p className="font-mono text-[11px] text-slate-500">{row.ip || '—'}</p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#DDE3EE]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="th">Field</th>
                  <th className="th">Before</th>
                  <th className="th">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F7]">
                {entries.length === 0 ? (
                  <tr><td colSpan={3} className="td py-6 text-center text-slate-500">No field-level diff recorded for this entry.</td></tr>
                ) : entries.map(([field, diff]) => (
                  <tr key={field}>
                    <td className="td font-mono text-xs font-bold text-[#14213D]">{field}</td>
                    <td className="td max-w-[220px] break-all text-xs text-red-700">{diff?.from == null ? '—' : typeof diff.from === 'object' ? JSON.stringify(diff.from) : String(diff.from)}</td>
                    <td className="td max-w-[220px] break-all text-xs text-emerald-700">{diff?.to == null ? '—' : typeof diff.to === 'object' ? JSON.stringify(diff.to) : String(diff.to)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#DDE3EE] bg-[#F7F9FC] px-6 py-3.5">
          <button type="button" onClick={onClose} className="btn-outline">Close</button>
        </div>
      </div>
    </div>
  );
}

function ModuleView({ moduleKey, cfg }) {
  const { can } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState({});
  const [filterOptions, setFilterOptions] = useState({});
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [modal, setModal] = useState(null); // { record } | {}
  const [auditView, setAuditView] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [payTx, setPayTx] = useState(null);
  const [payslipRow, setPayslipRow] = useState(null);
  const [serviceEqp, setServiceEqp] = useState(null);
  const [taskView, setTaskView] = useState('table'); // 'table' | 'gantt'
  const [stockView, setStockView] = useState('ledger'); // 'ledger' | 'site'
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');

  const notify = (msg, type = 'ok') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  // message left by the Add / Edit page after saving
  useEffect(() => {
    try {
      const m = sessionStorage.getItem(FLASH_KEY);
      if (m) { sessionStorage.removeItem(FLASH_KEY); notify(m); }
    } catch { /* storage blocked */ }
  }, []);

  // Load reference dropdown options for configured filterFields
  useEffect(() => {
    (cfg.filters || [])
      .filter((f) => f.type === 'ref' && (!f.perm || can(f.perm, 'r')))
      .forEach((f) => {
        api
          .get(`/${f.endpoint}`, { params: { ...(f.query || {}), limit: 500 } })
          .then((r) => setFilterOptions((o) => ({ ...o, [f.name]: r.data.data || [] })))
          .catch(() => setFilterOptions((o) => ({ ...o, [f.name]: [] })));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleKey]);

  const pageForm = usesFormPage(moduleKey, cfg);
  const openForm = (record) => {
    if (pageForm) router.push(record ? `/${moduleKey}/${record._id}/edit` : `/${moduleKey}/new`);
    else setModal(record ? { record } : {});
  };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const cleanFilters = Object.fromEntries(Object.entries(filterValues).filter(([, v]) => v !== '' && v != null));
      const r = await api.get(`/${cfg.endpoint}`, {
        params: {
          ...(cfg.query || {}),
          ...cleanFilters,
          search: search || undefined,
          page,
          limit: perPage,
        },
      });
      setRows(r.data.data || []);
      setTotal(r.data.total ?? (r.data.data || []).length);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [cfg, search, filterValues, page, perPage]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  if (!can(cfg.perm, 'r')) return <p className="card p-6 text-red-600">You do not have access to this module.</p>;

  const canCreate = can(cfg.perm, 'c') && cfg.fields.length > 0;
  const canEdit = can(cfg.perm, 'u') && !cfg.noEdit;
  const canDelete = can(cfg.perm, 'd') && !cfg.noDelete;

  const remove = (row) => {
    setDialog({
      title: `Delete ${cfg.singular}`,
      message: `Are you sure you want to delete this ${cfg.singular.toLowerCase()}? This action cannot be undone.`,
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        setDialog(null);
        try { await api.delete(`/${cfg.endpoint}/${row._id}`); notify('Deleted'); load(); }
        catch (e) { notify(errMsg(e), 'error'); }
      },
    });
  };

  const runAction = (a, row) => {
    if (a.prompt) {
      setDialog({
        title: a.label,
        message: `${cfg.singular}: ${row.code || row.name || row.title || ''}`,
        promptLabel: a.prompt,
        promptDefault: a.promptDefault ? a.promptDefault(row) : '',
        confirmLabel: 'Submit',
        onConfirm: async (val) => {
          setDialog(null);
          const body = { ...(a.body || {}), [a.promptKey]: Number(val) };
          try {
            const r = await api[a.method || 'put'](a.url ? a.url(row) : `/${cfg.endpoint}/${row._id}`, body);
            notify(r.data.message || 'Done'); load();
          } catch (e) { notify(errMsg(e), 'error'); }
        },
      });
      return;
    }
    const exec = async () => {
      try {
        const r = await api[a.method || 'put'](a.url ? a.url(row) : `/${cfg.endpoint}/${row._id}`, a.body ? { ...a.body } : {});
        notify(r.data.message || 'Done'); load();
      } catch (e) { notify(errMsg(e), 'error'); }
    };
    if (a.danger) {
      setDialog({
        title: `${a.label} ${cfg.singular}`,
        message: `Confirm "${a.label}" for ${row.code || row.name || row.title || 'this record'}?`,
        confirmLabel: a.label,
        danger: true,
        onConfirm: async () => { setDialog(null); await exec(); },
      });
      return;
    }
    exec();
  };

  const download = async (row) => {
    try {
      const r = await api.get(`/${cfg.endpoint}/${row._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = row.originalName || 'file'; a.click();
      URL.revokeObjectURL(url);
    } catch { notify('Download failed', 'error'); }
  };

  const isAuditModule = moduleKey === 'audit-logs';
  const isQuotations = moduleKey === 'quotations';
  const isTransactions = moduleKey === 'transactions';
  const isPayroll = moduleKey === 'payroll';
  const isTasks = moduleKey === 'tasks';
  const isStock = moduleKey === 'stock';
  const isEquipment = moduleKey === 'equipment';
  const visibleActions = (row) => (cfg.actions || []).filter((a) => (!a.show || a.show(row)) && can(a.perm || cfg.perm, a.act || 'u'));
  const hasActionsCol = canEdit || canDelete || cfg.download || cfg.detailRoute || isAuditModule || isTransactions || isPayroll || (isEquipment && canEdit) || (cfg.actions || []).length > 0;
  const colSpan = cfg.columns.length + (hasActionsCol ? 1 : 0);

  const visibleFilters = (cfg.filters || []).filter((f) => f.type !== 'ref' || !f.perm || can(f.perm, 'r'));
  const hasActiveFilters = Object.values(filterValues).some((v) => v !== '' && v != null);
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="space-y-6">
      {/* Module Command Header */}
      <div className="card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div>
          <h1 className="page-title">{cfg.title}</h1>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D9AF35]" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {loading ? 'Loading…' : `${total} ${total === 1 ? 'record' : 'records'}`}
            </p>
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="group relative flex-1 sm:w-72">
            <Search size={16} strokeWidth={1.9} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition group-focus-within:text-[#0B1B36]" />
            <input className="input pl-10 pr-9" placeholder={`Search ${cfg.title.toLowerCase()}`} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search" />
            {search && (
              <button type="button" onClick={() => { setSearch(''); setPage(1); }} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1B36]">
                <X size={14} />
              </button>
            )}
          </div>
          {isStock && (
            <div className="inline-flex rounded-xl border border-[#DDE3EE] bg-[#F4F6FA] p-1">
              <button type="button" onClick={() => setStockView('ledger')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${stockView === 'ledger' ? 'bg-[#14213D] text-[#F6E3A1]' : 'text-slate-600'}`}>
                <LayoutList size={14} /> Ledger
              </button>
              <button type="button" onClick={() => setStockView('site')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${stockView === 'site' ? 'bg-[#14213D] text-[#F6E3A1]' : 'text-slate-600'}`}>
                <Warehouse size={14} /> Site Inventory
              </button>
            </div>
          )}
          {isTasks && (
            <div className="inline-flex rounded-xl border border-[#DDE3EE] bg-[#F4F6FA] p-1">
              <button type="button" onClick={() => setTaskView('table')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${taskView === 'table' ? 'bg-[#14213D] text-[#F6E3A1]' : 'text-slate-600'}`}>
                <LayoutList size={14} /> Table
              </button>
              <button type="button" onClick={() => setTaskView('gantt')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${taskView === 'gantt' ? 'bg-[#14213D] text-[#F6E3A1]' : 'text-slate-600'}`}>
                <CalendarRange size={14} /> Gantt
              </button>
            </div>
          )}
          {isQuotations && (
            <button type="button" className="btn-primary" onClick={() => setCompareOpen(true)}>
              <Scale size={16} /> Compare Quotes
            </button>
          )}
          {canCreate && (
            <button className="btn-gold" onClick={() => openForm()}>
              <Plus size={16} strokeWidth={2.5} /> Add {cfg.singular.toLowerCase()}
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      {visibleFilters.length > 0 && (
        <div className="card flex flex-wrap items-end gap-3 border-t-[3px] border-t-[#14213D] p-4 sm:px-5">
          <div className="flex items-center gap-1.5 self-center pr-1 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Filter size={14} className="text-[#D4AF37]" /> Filters
          </div>
          {visibleFilters.map((f) => (
            <div key={f.name} className="min-w-[10rem] flex-1 sm:max-w-[220px]">
              <label htmlFor={`flt-${f.name}`} className="label">{f.label}</label>
              <select
                id={`flt-${f.name}`}
                className="input py-2 text-xs"
                value={filterValues[f.name] || ''}
                onChange={(e) => { setFilterValues((prev) => ({ ...prev, [f.name]: e.target.value })); setPage(1); }}
              >
                <option value="">All {f.label.toLowerCase()}</option>
                {f.type === 'ref'
                  ? (filterOptions[f.name] || []).map((o) => (
                      <option key={o._id} value={o._id}>{o[f.optionLabel || 'name']}</option>
                    ))
                  : (f.options || []).map((o) => {
                      const val = o.value ?? o;
                      return <option key={val} value={val}>{o.label ?? pretty(val)}</option>;
                    })}
              </select>
            </div>
          ))}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => { setFilterValues({}); setPage(1); }}
              className="btn-outline py-2 text-xs"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      {isStock && stockView === 'site' ? (
        <SiteInventoryPanel projectFilter={filterValues.project} />
      ) : isTasks && taskView === 'gantt' ? (
        <div className="card p-5">
          {loading ? <div className="skeleton h-64 w-full rounded-xl" /> : <GanttChart tasks={rows} />}
        </div>
      ) : (
      /* Enterprise Data Table */
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {cfg.columns.map((c) => <th key={c.key} className="th">{c.label}</th>)}
                {hasActionsCol && <th className="th text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F7]">
              {loading && (
                <>
                  <tr className="sr-only"><td colSpan={colSpan}>Loading…</td></tr>
                  {Array.from({ length: 6 }, (_, r) => (
                    <tr key={`sk-${r}`}>
                      {Array.from({ length: colSpan }, (__, c) => (
                        <td key={c} className="td"><div className="skeleton h-4 w-full max-w-[140px] rounded-md" /></td>
                      ))}
                    </tr>
                  ))}
                </>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="flex flex-col items-center px-4 py-16 text-center">
                      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#14305B] to-[#060D1A] text-[#F6E3A1] shadow-[0_14px_30px_-10px_rgba(6,13,26,0.55)] ring-1 ring-[#D9AF35]/40">
                        <Inbox size={26} strokeWidth={1.6} />
                      </span>
                      <p className="font-display text-xl font-bold text-[#0B1B36]">
                        {search || hasActiveFilters ? 'No matching records' : `No ${cfg.title.toLowerCase()} yet`}
                      </p>
                      <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                        {search || hasActiveFilters ? 'Try adjusting your search or filter selections.' : canCreate ? `Add the first ${cfg.singular.toLowerCase()} to get started.` : 'Records will show up here once they are added.'}
                      </p>
                      {!search && !hasActiveFilters && canCreate && (
                        <button className="btn-gold mt-5" onClick={() => openForm()}>
                          <Plus size={16} strokeWidth={2.5} /> Add {cfg.singular.toLowerCase()}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {!loading && rows.map((row) => (
                <tr key={row._id} className="group">
                  {cfg.columns.map((c) => <td key={c.key} className="td"><Cell col={c} row={row} /></td>)}
                  {hasActionsCol && (
                    <td className="td">
                      <div className="flex items-center justify-end gap-1.5">
                        {visibleActions(row).map((a) => (
                          <button key={a.label} onClick={() => runAction(a, row)}
                            className={`whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-semibold transition ${a.danger
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              : 'border-[#D9AF35]/45 bg-[#FDF7E3] text-[#0B1B36] hover:border-[#D9AF35] hover:bg-[#F9EBBE]'}`}>{a.label}</button>
                        ))}
                        {cfg.detailRoute && (
                          <Link href={`/${moduleKey}/${row._id}`} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#EEF2F8] hover:text-[#0B1B36]" title="View details" aria-label="View details">
                            <Eye size={16} strokeWidth={1.85} />
                          </Link>
                        )}
                        {isAuditModule && (
                          <button onClick={() => setAuditView(row)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#EEF2F8] hover:text-[#0B1B36]" title="Inspect changes" aria-label="Inspect changes">
                            <Eye size={16} strokeWidth={1.85} />
                          </button>
                        )}
                        {isTransactions && row.sourceType !== 'payroll' && (
                          <button onClick={() => setPayTx(row)} className="whitespace-nowrap rounded-lg border border-[#D9AF35]/45 bg-[#FDF7E3] px-2.5 py-1 text-xs font-semibold text-[#0B1B36] transition hover:bg-[#F9EBBE]" title="Record payment or view history">
                            <CreditCard size={13} className="mr-1 inline" />{row.paymentStatus === 'paid' ? 'History' : 'Pay'}
                          </button>
                        )}
                        {isPayroll && (
                          <button onClick={() => setPayslipRow(row)} className="whitespace-nowrap rounded-lg border border-[#CFD7E5] bg-white px-2.5 py-1 text-xs font-semibold text-[#0B1B36] transition hover:bg-[#EEF2F8]" title="View & print payslip">
                            <Printer size={13} className="mr-1 inline" />Payslip
                          </button>
                        )}
                        {isEquipment && canEdit && (
                          <button onClick={() => setServiceEqp(row)} className="whitespace-nowrap rounded-lg border border-[#D9AF35]/45 bg-[#FDF7E3] px-2.5 py-1 text-xs font-semibold text-[#0B1B36] transition hover:bg-[#F9EBBE]" title="Log maintenance service">
                            <Wrench size={13} className="mr-1 inline" />Service
                          </button>
                        )}
                        {cfg.download && <button onClick={() => download(row)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#EEF2F8] hover:text-[#0B1B36]" title="Download" aria-label="Download"><Download size={16} strokeWidth={1.85} /></button>}
                        {canEdit && <button onClick={() => openForm(row)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#EEF2F8] hover:text-[#0B1B36]" title="Edit" aria-label="Edit"><Pencil size={16} strokeWidth={1.85} /></button>}
                        {canDelete && <button onClick={() => remove(row)} className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600" title="Delete" aria-label="Delete"><Trash2 size={16} strokeWidth={1.85} /></button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Footer */}
        {!loading && total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E7F0] bg-[#F7F9FC] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                Showing {(safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, total)} of {total}
              </p>
              <select
                aria-label="Rows per page"
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                className="rounded-lg border border-[#CFD7E5] bg-white px-2 py-1 text-xs font-semibold text-[#0B1B36] outline-none focus:border-[#0B1B36]"
              >
                {[10, 15, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  aria-label="Previous page"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CFD7E5] bg-white text-[#0B1B36] transition hover:border-[#0B1B36] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="px-2 text-xs font-bold text-[#0B1B36] tabular-nums">{safePage} / {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  aria-label="Next page"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#CFD7E5] bg-white text-[#0B1B36] transition hover:border-[#0B1B36] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {modal && <FormModal cfg={cfg} record={modal.record} onClose={() => setModal(null)} onSaved={(m) => { setModal(null); notify(m); load(); }} />}
      <AuditDetailModal row={auditView} onClose={() => setAuditView(null)} />
      <QuotationCompareModal open={compareOpen} onClose={() => setCompareOpen(false)} onCreated={(m) => { setCompareOpen(false); notify(m); load(); }} />
      <PaymentModal tx={payTx} onClose={() => setPayTx(null)} onSaved={(m) => { setPayTx(null); notify(m); load(); }} />
      <PayslipModal payroll={payslipRow} onClose={() => setPayslipRow(null)} />
      <EquipmentServiceModal equipment={serviceEqp} onClose={() => setServiceEqp(null)} onSaved={(m) => { setServiceEqp(null); notify(m); load(); }} />
      <ConfirmDialog open={!!dialog} {...(dialog || {})} onCancel={() => setDialog(null)} />

      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] flex items-center gap-3 overflow-hidden rounded-2xl border border-white/15 py-3.5 pl-5 pr-6 text-sm font-semibold text-white shadow-[0_24px_60px_-15px_rgba(4,10,20,0.75)] ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#060D1A]'}`}>
          <span className={`absolute inset-y-0 left-0 w-1.5 ${toast.type === 'error' ? 'bg-red-300' : 'bg-[#D9AF35]'}`} />
          {toast.msg}
        </div>
      )}
    </div>
  );
}
