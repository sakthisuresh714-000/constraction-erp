'use client';
import { useParams } from 'next/navigation';
import { MODULES } from '@/lib/modules';
import FormPage from '@/components/FormPage';

export default function NewRecordPage() {
  const { module } = useParams();
  const cfg = MODULES[module];
  if (!cfg) return <p className="card p-6 text-slate-600">Page not found.</p>;
  return <FormPage key={module} moduleKey={module} cfg={cfg} />;
}
