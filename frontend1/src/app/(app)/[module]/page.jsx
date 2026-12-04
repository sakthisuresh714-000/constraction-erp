'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Download, Inbox, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="page-title">{cfg.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{loading ? 'Loading…' : `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`}</p>
        </div>
        <div className="ml-auto flex w-full flex-wrap gap-3 sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search size={16} strokeWidth={1.75} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={`Search ${cfg.title.toLowerCase()}`} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
          </div>
          {canCreate && <button className="btn-primary" onClick={() => openForm()}><Plus size={16} strokeWidth={2.25} /> Add {cfg.singular.toLowerCase()}</button>}
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {cfg.columns.map((c) => <th key={c.key} className="th">{c.label}</th>)}
                {hasActionsCol && <th className="th text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF0F5]">
              {loading && <tr><td className="td py-12 text-center text-slate-500" colSpan={colSpan}>Loading…</td></tr>}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="flex flex-col items-center px-4 py-16 text-center">
                      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF3FB] text-[#12315F] ring-1 ring-[#12315F]/15"><Inbox size={24} strokeWidth={1.5} /></span>
                      <p className="font-display text-xl font-semibold text-navy">{search ? `Nothing matches “${search}”` : `No ${cfg.title.toLowerCase()} yet`}</p>
                      <p className="mt-1 max-w-sm text-sm text-slate-500">
                        {search ? 'Try a different spelling or clear the search.' : canCreate ? `Add the first ${cfg.singular.toLowerCase()} to get started.` : 'Records will show up here once they are added.'}
                      </p>
                      {!search && canCreate && <button className="btn-primary mt-5" onClick={() => openForm()}><Plus size={16} strokeWidth={2.25} /> Add {cfg.singular.toLowerCase()}</button>}
                    </div>
                  </td>
                </tr>
              )}
              {!loading && rows.map((row) => (
                <tr key={row._id}>
                  {cfg.columns.map((c) => <td key={c.key} className="td"><Cell col={c} row={row} /></td>)}
                  {hasActionsCol && (
                    <td className="td">
                      <div className="flex items-center justify-end gap-1.5">
                        {visibleActions(row).map((a) => (
                          <button key={a.label} onClick={() => runAction(a, row)}
                            className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition ${a.danger
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              : 'border-[#12315F]/25 bg-[#EEF3FB] text-[#12315F] hover:bg-[#E0E9F7]'}`}>{a.label}</button>
                        ))}
                        {cfg.download && <button onClick={() => download(row)} className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy" title="Download" aria-label="Download"><Download size={16} strokeWidth={1.75} /></button>}
                        {canEdit && <button onClick={() => openForm(row)} className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy" title="Edit" aria-label="Edit"><Pencil size={16} strokeWidth={1.75} /></button>}
                        {canDelete && <button onClick={() => remove(row)} className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600" title="Delete" aria-label="Delete"><Trash2 size={16} strokeWidth={1.75} /></button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && <FormModal cfg={cfg} record={modal.record} onClose={() => setModal(null)} onSaved={(m) => { setModal(null); notify(m); load(); }} />}

      {toast && (
        <div role="status" className={`fixed bottom-6 right-6 z-[60] flex items-center gap-3 overflow-hidden rounded-xl py-3 pl-5 pr-6 text-sm font-medium text-white shadow-[0_20px_50px_-15px_rgba(6,21,43,.6)] ${toast.type === 'error' ? 'bg-[#8F2F28]' : 'bg-[#0A2142]'}`}>
          <span className={`absolute inset-y-0 left-0 w-1 ${toast.type === 'error' ? 'bg-red-300' : 'bg-white/50'}`} />
          {toast.msg}
        </div>
      )}
    </div>
  );
}
