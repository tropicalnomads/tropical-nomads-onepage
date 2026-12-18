import { adminActor } from '@web/admin/actions';
import { AdminOrders } from '@web/components/AdminOrders';
import { AdminDenied } from '@web/components/AdminEventList';
import { loadAllOrders } from '@web/orders/load';
import { adminOrderCards } from '@web/orders/present';
import { redirect } from 'next/navigation';
import { readStaff } from '../../../src/staff';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function AdminOrdersPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const actor = await adminActor();
  if (!actor) {
    return <AdminDenied />;
  }
  const orders = adminOrderCards(await loadAllOrders());
  const { id, type, status } = await searchParams;
  const initial = {
    ...(typeof id === 'string' ? { id } : {}),
    ...(typeof type === 'string' ? { type } : {}),
    ...(typeof status === 'string' ? { status } : {}),
  };
  return <AdminOrders key={JSON.stringify(initial)} orders={orders} initial={initial} />;
}
