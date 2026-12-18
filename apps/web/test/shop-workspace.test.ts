import assert from 'node:assert/strict';
import { it } from 'node:test';
import { matchesSearch, shopDashboard, stockState } from '../src/admin/shop-workspace.ts';
import type { AdminOrderCardView } from '../src/orders/types.ts';
import type { ShopCatalogProduct } from '../src/shop/catalog.ts';

function product(id: string, count: number, hidden = false): ShopCatalogProduct {
  return { id, name: id, amount: 10, currency: 'EUR', image: '', imageAlt: '', description: { en: '', pt: '' }, stock: [{ code: 'M', count }], hidden };
}

function order(id: string, status: AdminOrderCardView['status'], currency: string, purpose: AdminOrderCardView['purpose'] = 'shop'): AdminOrderCardView {
  return { id, status, purpose, currency, amount: 10.11, createdAt: `2026-12-${id}T12:00:00Z`, buyer: '', city: '', country: '', lines: [] };
}

it('counts shop orders and confirmed sales by currency, excluding ticket orders', () => {
  const data = shopDashboard([], [
    order('10', 'confirmed', 'EUR'), order('11', 'confirmed', 'EUR'),
    order('12', 'confirmed', 'BRL'), order('13', 'pending_provider', 'EUR'),
    order('14', 'confirmed', 'EUR', 'tickets'),
  ]);
  assert.equal(data.paid, 3);
  assert.equal(data.pending, 1);
  assert.deepEqual(data.revenue, [['BRL', 1011], ['EUR', 2022]]);
  assert.deepEqual(data.recent.map(({ id }) => id), ['13', '12', '11', '10']);
});

it('prioritizes sold-out and low stock visible products without counting hidden products', () => {
  const products = [product('enough', 6), product('low', 5), product('hidden', 0, true), product('out', 0)];
  assert.deepEqual(products.map(stockState), ['available', 'low', 'out', 'out']);
  const data = shopDashboard(products, []);
  assert.equal(data.visible, 3);
  assert.deepEqual(data.attention.map(({ id }) => id), ['out', 'low']);
});

it('matches search words across fields regardless of accents or case', () => {
  assert.equal(matchesSearch('  sao   tropical ', ['Tropical Nomads', 'São Paulo']), true);
  assert.equal(matchesSearch('sao xl', ['São Paulo']), false);
  assert.equal(matchesSearch(' ', []), true);
});
