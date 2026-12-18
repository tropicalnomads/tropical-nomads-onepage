import type { AdminOrderCardView } from '../orders/types.ts';
import { stockCount, type ShopCatalogProduct } from '../shop/catalog.ts';

export type StockState = 'available' | 'low' | 'out';

export function stockState(product: ShopCatalogProduct): StockState {
  const units = stockCount(product.stock);
  return units === 0 ? 'out' : units <= 5 ? 'low' : 'available';
}

export function matchesSearch(query: string, fields: readonly string[]): boolean {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const text = normalize(fields.join(' '));
  return normalize(query).trim().split(/\s+/).every((word) => text.includes(word));
}

export function shopDashboard(products: readonly ShopCatalogProduct[], orders: readonly AdminOrderCardView[]) {
  const shop = orders.filter((order) => order.purpose === 'shop');
  const pending = shop.filter((order) => order.status === 'pending_provider');
  const paid = shop.filter((order) => order.status === 'confirmed');
  const revenue = new Map<string, number>();
  for (const order of paid) {
    revenue.set(order.currency, (revenue.get(order.currency) ?? 0) + Math.round(order.amount * 100));
  }
  const visible = products.filter((product) => !product.hidden);
  return {
    pending: pending.length,
    paid: paid.length,
    revenue: [...revenue].sort(([a], [b]) => a.localeCompare(b)),
    visible: visible.length,
    attention: visible.filter((product) => stockState(product) !== 'available')
      .map(({ id, name, stock }) => ({ id, name, units: stockCount(stock) }))
      .sort((a, b) => a.units - b.units),
    recent: [...shop].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5)
      .map(({ id, buyer, createdAt, amount, currency, status }) => ({ id, buyer, createdAt, amount, currency, status })),
  };
}
