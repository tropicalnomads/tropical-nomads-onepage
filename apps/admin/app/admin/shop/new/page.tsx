import { adminActor } from '@web/admin/actions';
import { emptyShopProduct } from '@web/admin/shop-values';
import { AdminDenied } from '@web/components/AdminEventList';
import { AdminShopForm } from '@web/components/AdminShopForm';
import { redirect } from 'next/navigation';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function NewShopProductPage() {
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
  return (
    <main className="min-w-0 px-3 py-4 sm:px-5 sm:py-6 md:px-8 md:py-8">
      <AdminShopForm values={emptyShopProduct} />
    </main>
  );
}
