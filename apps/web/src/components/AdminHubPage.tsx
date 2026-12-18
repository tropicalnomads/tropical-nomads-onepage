import { adminActor, loadAdminEventList } from '../admin/actions';
import { loadAdminShopProducts } from '../admin/shop-actions';
import { loadShopImages } from '../shop/load-images';
import type { AdminTab } from './AdminFrame';
import { AdminDenied, type ArchiveShow } from './AdminEventList';
import { AdminHub } from './AdminHub';

export async function AdminHubPage({ tab, archive = [] }: { tab: AdminTab; archive?: readonly ArchiveShow[] }) {
  const actor = await adminActor();
  if (!actor) {
    return <AdminDenied />;
  }
  const [parties, products] = await Promise.all([
    tab === 'events' ? loadAdminEventList() : [],
    tab === 'shop' ? loadAdminShopProducts() : [],
  ]);
  return <AdminHub tab={tab} parties={parties} products={products} archive={archive} imageSources={loadShopImages(products)} />;
}
