// Modules whose Add / Edit stays as a quick pop-up (tiny forms or special flows).
// Every other module with a form opens a full page: /<module>/new and /<module>/<id>/edit
const MODAL_ONLY = new Set(['stock', 'payroll', 'attendance', 'audit-logs']);

export const usesFormPage = (key, cfg) => !!cfg && (cfg.fields || []).length > 0 && !MODAL_ONLY.has(key);
export const FLASH_KEY = 'erp-flash';
