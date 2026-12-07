import api from '@/lib/api';

const today = () => new Date().toISOString().slice(0, 10);

export function initialValues(fields, record, defaults) {
  const v = {};
  fields.forEach((f) => {
    const raw = record ? record[f.name] : undefined;
    if (f.type === 'ref') v[f.name] = raw?._id || raw || '';
    else if (f.type === 'multiref') v[f.name] = Array.isArray(raw) ? raw.map((x) => x?._id || x) : [];
    else if (f.type === 'date') v[f.name] = raw ? String(raw).slice(0, 10) : !record && f.today ? today() : '';
    else if (f.type === 'checkbox') v[f.name] = raw ?? f.default ?? false;
    else if (f.type === 'file') v[f.name] = null;
    else if (f.type === 'items') {
      if (Array.isArray(raw) && raw.length > 0) {
        v[f.name] = raw.map((it) => ({
          material: it.material?._id || it.material || '',
          description: it.description || '',
          unit: it.unit || '',
          quantity: it.quantity ?? '',
          rate: it.rate ?? '',
          gstPercent: it.gstPercent ?? 0,
          discountPercent: it.discountPercent ?? 0,
          note: it.note || '',
        }));
      } else if (record?.material) {
        v[f.name] = [{
          material: record.material?._id || record.material || '',
          quantity: record.quantity ?? '',
          rate: record.rate ?? '',
          gstPercent: record.gstPercent ?? 0,
          discountPercent: record.discountPercent ?? 0,
          note: '',
        }];
      } else {
        v[f.name] = [{
          material: '',
          description: '',
          unit: '',
          quantity: '',
          rate: f.hasPricing ? '' : undefined,
          gstPercent: f.hasPricing ? 18 : undefined,
          discountPercent: f.hasPricing ? 0 : undefined,
          note: '',
        }];
      }
    } else if (f.type === 'checklist') {
      v[f.name] = Array.isArray(raw) ? raw.map((c) => ({ item: c.item || '', passed: c.passed !== false, remarks: c.remarks || '' })) : [];
    } else v[f.name] = raw ?? f.default ?? '';
  });
  return { ...v, ...(record ? {} : defaults || {}) };
}

export function buildPayload(fields, values, defaults, isEdit) {
  const hasFile = fields.some((f) => f.type === 'file');
  if (hasFile) {
    const payload = new FormData();
    Object.entries({ ...(defaults || {}), ...values }).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined) return;
      payload.append(k, v);
    });
    return payload;
  }
  const payload = { ...(defaults || {}) };
  fields.forEach((f) => {
    let v = values[f.name];
    if (f.type === 'items') {
      const cleaned = (Array.isArray(v) ? v : [])
        .filter((it) => (f.freeText ? it.description?.trim() : it.material) && Number(it.quantity) > 0)
        .map((it) => ({
          ...(it.material ? { material: it.material } : {}),
          ...(it.description ? { description: it.description.trim() } : {}),
          ...(it.unit ? { unit: it.unit.trim() } : {}),
          quantity: Number(it.quantity),
          ...(f.hasPricing ? {
            rate: Number(it.rate || 0),
            gstPercent: Number(it.gstPercent || 0),
            discountPercent: Number(it.discountPercent || 0),
          } : {}),
          ...(it.note ? { note: it.note } : {}),
        }));
      if (cleaned.length > 0) {
        payload[f.name] = cleaned;
        if (!f.freeText && !payload.material) payload.material = cleaned[0].material;
        if (!f.freeText && !payload.quantity) payload.quantity = cleaned.reduce((s, x) => s + x.quantity, 0);
        if (f.hasPricing && !payload.rate && cleaned[0].rate > 0) payload.rate = cleaned[0].rate;
      }
      return;
    }
    if (f.type === 'checklist') {
      payload[f.name] = (Array.isArray(v) ? v : [])
        .filter((c) => c.item && c.item.trim())
        .map((c) => ({ item: c.item.trim(), passed: c.passed !== false, remarks: c.remarks || '' }));
      return;
    }
    if (f.type === 'number') v = v === '' ? (isEdit ? null : undefined) : Number(v);
    else if (v === '') v = isEdit ? null : undefined;
    if (v !== undefined) payload[f.name] = v;
  });
  return payload;
}

export function loadRefOptions(fields, setOptions) {
  fields
    .filter((f) => ['ref', 'multiref'].includes(f.type) || (f.type === 'items' && f.ref))
    .forEach((f) => {
      const refCfg = f.ref;
      api
        .get(`/${refCfg.endpoint}`, { params: { ...(refCfg.query || {}), limit: 500 } })
        .then((r) => setOptions((o) => ({ ...o, [f.name]: r.data.data || [] })))
        .catch(() => setOptions((o) => ({ ...o, [f.name]: [] })));
    });
}
