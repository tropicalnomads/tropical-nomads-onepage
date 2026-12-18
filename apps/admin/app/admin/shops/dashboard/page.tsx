import { adminActor } from '@web/admin/actions';
import { loadAdminShopProducts } from '@web/admin/shop-actions';
import { shopDashboard } from '@web/admin/shop-workspace';
import { AdminDenied } from '@web/components/AdminEventList';
import { loadAllOrders } from '@web/orders/load';
import { adminOrderCards } from '@web/orders/present';
import { redirect } from 'next/navigation';
import { ShopDashboard } from '../../../../src/components/ShopDashboard';
import { readStaff } from '../../../../src/staff';

export default async function ShopDashboardPage() {
  const staff = await readStaff();
  if (staff === 'signed-out') redirect('/account/sign-in');
  if (staff === 'denied' || staff.role === 'door') redirect('/');
  if (!(await adminActor())) return <AdminDenied />;
  const [products, orders] = await Promise.all([loadAdminShopProducts(), loadAllOrders()]);
  return <ShopDashboard data={shopDashboard(products, adminOrderCards(orders))} />;
}
