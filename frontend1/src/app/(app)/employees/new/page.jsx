'use client';
import { MODULES } from '@/lib/modules';
import FormPage from '@/components/FormPage';

// Static route so "/employees/new" is NOT swallowed by "/employees/[id]" (which treated "new" as an ID).
export default function NewEmployeePage() {
  const cfg = MODULES['employees'];
  return <FormPage key="employees" moduleKey="employees" cfg={cfg} />;
}
