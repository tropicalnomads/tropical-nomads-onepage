import type { ReactNode } from 'react';
import { ShopProductsProvider } from '../../src/shop/product-context';
import { loadShopCatalogState } from '../../src/shop/load-products';

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const { products } = await loadShopCatalogState();
  return <ShopProductsProvider products={products}>{children}</ShopProductsProvider>;
}
