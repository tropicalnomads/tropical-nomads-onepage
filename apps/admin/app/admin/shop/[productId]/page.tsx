import { adminActor } from '@web/admin/actions';
import { loadAdminShopProduct } from '@web/admin/shop-actions';
import { shopProductValues } from '@web/admin/shop-values';
import { AdminDenied } from '@web/components/AdminEventList';
import { AdminShopForm, AdminShopProductMissing } from '@web/components/AdminShopForm';
import { productImageSrc } from '@web/shop/load-images';
import { redirect } from 'next/navigation';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function EditShopProductPage({ params }: { params: Promise<{ productId: string }> }) {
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
  const { productId } = await params;
  const product = await loadAdminShopProduct(productId);
  return (
    <main className="min-w-0 px-3 py-4 sm:px-5 sm:py-6 md:px-8 md:py-8">
      {product ? <AdminShopForm values={shopProductValues(product, productImageSrc(product.image))} /> : <AdminShopProductMissing />}
    </main>
  );
}
