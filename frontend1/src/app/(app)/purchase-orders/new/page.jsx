'use client';
import { MODULES } from '@/lib/modules';
import FormPage from '@/components/FormPage';

// Static route so "/purchase-orders/new" is NOT swallowed by "/purchase-orders/[id]" (which treated "new" as an ID).
export default function NewPurchaseOrderPage() {
  const cfg = MODULES['purchase-orders'];
  return <FormPage key="purchase-orders" moduleKey="purchase-orders" cfg={cfg} />;
}
