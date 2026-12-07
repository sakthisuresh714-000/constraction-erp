'use client';
import { MODULES } from '@/lib/modules';
import FormPage from '@/components/FormPage';

// Static route so "/projects/new" is NOT swallowed by "/projects/[id]" (which treated "new" as an ID).
export default function NewProjectPage() {
  const cfg = MODULES['projects'];
  return <FormPage key="projects" moduleKey="projects" cfg={cfg} />;
}
