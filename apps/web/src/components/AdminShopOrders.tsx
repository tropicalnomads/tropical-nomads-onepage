'use client';

import { Eye, EyeOff, Pencil, Search } from 'lucide-react';
import { useState } from 'react';
import { matchesSearch, stockState } from '../admin/shop-workspace';
import { shopText } from '../i18n/shop-copy';
import { useLanguage } from '../i18n/provider';
import { catalogSizes, shopAmountLabel, stockCount, type ShopCatalogProduct } from '../shop/catalog';
import { orderSizeLabel } from '../orders/format';
import type { ShopImageSources } from '../shop/images';
import { ShopImagePlaceholder } from './ShopImagePlaceholder';
import { Button } from './ui/Button';

const copy = {
  en: { search: 'Search products', all: 'All products', low: 'Low stock (1–5)', out: 'Out of stock', hidden: 'Hidden', units: 'units in stock', empty: 'No products match these filters.', clear: 'Clear filters' },
  pt: { search: 'Buscar produtos', all: 'Todos os produtos', low: 'Estoque baixo (1–5)', out: 'Sem estoque', hidden: 'Ocultos', units: 'unidades em estoque', empty: 'Nenhum produto corresponde aos filtros.', clear: 'Limpar filtros' },
};

export function AdminShopOrders({ products, imageSources }: { products: readonly ShopCatalogProduct[]; imageSources: ShopImageSources }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const filtered = products.filter((product) => matchesSearch(query, [product.name, product.id]) &&
    (filter === 'all' || (filter === 'hidden' ? product.hidden === true : stockState(product) === filter)));
  return (
      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-ozora-cream">{shopText(language, 'productsLabel')}</h2>
          <span aria-live="polite" className="text-sm tabular-nums text-ozora-cream/70">{filtered.length} / {products.length}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 focus-within:ring-2 focus-within:ring-ozora-yellow">
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label={text.search} placeholder={text.search} value={query} onChange={(event) => setQuery(event.target.value)} className="min-h-11 w-full min-w-0 bg-transparent outline-none" />
          </label>
          <select aria-label={language === 'pt' ? 'Filtrar produtos' : 'Filter products'} value={filter} onChange={(event) => setFilter(event.target.value)} className="min-h-11 rounded-xl border border-white/15 bg-ozora-navy px-3">
            <option value="all">{text.all}</option><option value="low">{text.low}</option><option value="out">{text.out}</option><option value="hidden">{text.hidden}</option>
          </select>
        </div>
        {filtered.length === 0 ? <div className="mt-4 rounded-xl border border-dashed border-white/15 p-5 text-sm">
          {products.length === 0 ? shopText(language, 'noProducts') : text.empty}
          {products.length > 0 ? <Button type="button" tone="ghost" size="sm" onClick={() => { setQuery(''); setFilter('all'); }}>{text.clear}</Button> : null}
        </div> : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {filtered.map((product) => {
            const source = imageSources[product.id];
            const state = stockState(product);
            return (
              <article key={product.id} className="flex gap-4 rounded-3xl border border-white/10 bg-ozora-navy/55 p-3">
                <div className="flex aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-2xl bg-black/25 p-2">
                  {source ? <img src={source} alt="" className="h-full w-full object-contain" /> : <ShopImagePlaceholder />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col py-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="break-words font-bold text-ozora-cream">{product.name}</h3>
                      <p className="mt-1 text-sm font-bold text-ozora-yellow">{shopAmountLabel(product.amount, product.currency)}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.65rem] font-bold ${
                        product.hidden ? 'bg-ozora-coral/10 text-ozora-coral' : 'bg-emerald-400/10 text-emerald-300'
                      }`}
                    >
                      {product.hidden ? <EyeOff size={12} aria-hidden="true" /> : <Eye size={12} aria-hidden="true" />}
                      {shopText(language, product.hidden ? 'hiddenProduct' : 'visibleProduct')}
                    </span>
                  </div>
                  <p className={`mt-3 text-sm font-medium ${state === 'available' ? 'text-ozora-cream/75' : 'text-ozora-yellow'}`}>
                    {state === 'out' ? text.out : `${stockCount(product.stock)} ${text.units}`}
                  </p>
                  <dl className="my-2 flex flex-wrap gap-1">
                    {catalogSizes(product.stock).map(({ code, count }) => <div key={code} className="flex gap-1 rounded bg-white/5 px-2 py-1 text-xs"><dt>{orderSizeLabel(code, language) ?? code}</dt><dd className="tabular-nums text-ozora-cream/75">{count}</dd></div>)}
                  </dl>
                  <Button href={`/admin/shop/${product.id}`} tone="ghost" size="sm" className="mt-auto w-fit px-3 text-xs" icon={<Pencil size={13} aria-hidden="true" />}>
                    {shopText(language, 'editProduct')}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
  );
}
