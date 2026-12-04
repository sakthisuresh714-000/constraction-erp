'use client';
import { useParams } from 'next/navigation';
import { MODULES } from '@/lib/modules';
import FormPage from '@/components/FormPage';

export default function EditRecordPage() {
  const { module, id } = useParams();
  const cfg = MODULES[module];
  if (!cfg) return <p className="card p-6 text-slate-600">Page not found.</p>;
  return <FormPage key={`${module}-${id}`} moduleKey={module} cfg={cfg} id={id} />;
}
