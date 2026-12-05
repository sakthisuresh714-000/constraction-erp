'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, Inbox, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import api, { errMsg } from '@/lib/api';
import { MODULES } from '@/lib/modules';
import { useAuth } from '@/context/AuthContext';
import FormModal from '@/components/FormModal';
import Cell from '@/components/Cell';
import { usesFormPage, FLASH_KEY } from '@/lib/formPages';

export default function ModulePage() {
  const { module } = useParams();
  const cfg = MODULES[module];
  if (!cfg) return <p className="card p-6 text-slate-600">Page not found.</p>;
  return <ModuleView key={module} moduleKey={module} cfg={cfg} />;
}

function ModuleView({ moduleKey, cfg }) {
  const { can } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [modal, setModal] = useState(null); // { record } | {}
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

  const pageForm = usesFormPage(moduleKey, cfg);
  const openForm = (record) => {
    if (pageForm) router.push(record ? `/${moduleKey}/${record._id}/edit` : `/${moduleKey}/new`);
    else setModal(record ? { record } : {});
  };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get(`/${cfg.endpoint}`, { params: { ...(cfg.query || {}), search: search || undefined, limit: 300 } });
      setRows(r.data.data);
      setPage(1);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, [cfg, search]);

  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  if (!can(cfg.perm, 'r')) return <p className="card p-6 text-red-600">You do not have access to this module.</p>;

  const canCreate = can(cfg.perm, 'c') && cfg.fields.length > 0;
  const canEdit = can(cfg.perm, 'u') && !cfg.noEdit;
  const canDelete = can(cfg.perm, 'd') && !cfg.noDelete;

  const remove = async (row) => {
    if (!window.confirm('Delete this record? This cannot be undone.')) return;
    try { await api.delete(`/${cfg.endpoint}/${row._id}`); notify('Deleted'); load(); }
    catch (e) { notify(errMsg(e), 'error'); }
  };

  const runAction = async (a, row) => {
    const body = a.body ? { ...a.body } : {};
    if (a.prompt) {
      const v = window.prompt(a.prompt, a.promptDefault ? a.promptDefault(row) : '');
      if (v === null) return;
      body[a.promptKey] = Number(v);
    }
    try {
      const r = await api[a.method || 'put'](a.url ? a.url(row) : `/${cfg.endpoint}/${row._id}`, body);
      notify(r.data.message || 'Done'); load();
    } catch (e) { notify(errMsg(e), 'error'); }
  };

  const download = async (row) => {
    try {
      const r = await api.get(`/${cfg.endpoint}/${row._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = row.originalName || 'file'; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { notify('Download failed', 'error'); }
  };

  const visibleActions = (row) => (cfg.actions || []).filter((a) => (!a.show || a.show(row)) && can(a.perm || cfg.perm, a.act || 'u'));
  const hasActionsCol = canEdit || canDelete || cfg.download || (cfg.actions || []).length > 0;
  const colSpan = cfg.columns.length + (hasActionsCol ? 1 : 0);

  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pagedRows = rows.slice((safePage - 1) * perPage, safePage * perPage);

  return (
    <div className="space-y-6">
      {/* Module Command Header */}
      <div className="card flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-t-[#D9AF35] p-5 sm:px-6">
        <div>
          <h1 className="page-title">{cfg.title}</h1>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D9AF35]" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {loading ? 'Loading…' : `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`}
            </p>
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="group relative flex-1 sm:w-72">
            <Search size={16} strokeWidth={1.9} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition group-focus-within:text-[#0B1B36]" />
            <input className="input pl-10 pr-9" placeholder={`Search ${cfg.title.toLowerCase()}`} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1B36]">
                <X size={14} />
              </button>
            )}
          </div>
          {canCreate && (
            <button className="btn-gold" onClick={() => openForm()}>
              <Plus size={16} strokeWidth={2.5} /> Add {cfg.singular.toLowerCase()}
            </button>
          )}
        </div>
      </div>

      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      {/* Enterprise Data Table */}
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
                      <p className="font-display text-xl font-bold text-[#0B1B36]">{search ? `Nothing matches “${search}”` : `No ${cfg.title.toLowerCase()} yet`}</p>
                      <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                        {search ? 'Try a different spelling or clear the search.' : canCreate ? `Add the first ${cfg.singular.toLowerCase()} to get started.` : 'Records will show up here once they are added.'}
                      </p>
                      {!search && canCreate && (
                        <button className="btn-gold mt-5" onClick={() => openForm()}>
                          <Plus size={16} strokeWidth={2.5} /> Add {cfg.singular.toLowerCase()}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {!loading && pagedRows.map((row) => (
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

        {/* Interactive Pagination Footer */}
        {!loading && rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E7F0] bg-[#F7F9FC] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                {rows.length} {rows.length === 1 ? 'record' : 'records'}
              </p>
              <select
                aria-label="Rows per page"
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                className="rounded-lg border border-[#CFD7E5] bg-white px-2 py-1 text-xs font-semibold text-[#0B1B36] outline-none focus:border-[#0B1B36]"
              >
                {[10, 15, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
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

      {modal && <FormModal cfg={cfg} record={modal.record} onClose={() => setModal(null)} onSaved={(m) => { setModal(null); notify(m); load(); }} />}

      {toast && (
        <div role="status" className={`animate-toast fixed bottom-6 right-6 z-[60] flex items-center gap-3 overflow-hidden rounded-2xl border border-white/15 py-3.5 pl-5 pr-6 text-sm font-semibold text-white shadow-[0_24px_60px_-15px_rgba(4,10,20,0.75)] ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#060D1A]'}`}>
          <span className={`absolute inset-y-0 left-0 w-1.5 ${toast.type === 'error' ? 'bg-red-300' : 'bg-[#D9AF35]'}`} />
          {toast.msg}
        </div>
      )}
    </div>
  );
}
