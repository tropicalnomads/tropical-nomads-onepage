'use client';

import { ChevronDown, Eye, EyeOff, ImageIcon, Package, Pencil, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { matchesSearch, stockState } from '../admin/shop-workspace';
import { shopText } from '../i18n/shop-copy';
import { useLanguage } from '../i18n/provider';
import { orderSizeLabel } from '../orders/format';
import { catalogSizes, shopAmountLabel, stockCount, type ShopCatalogProduct } from '../shop/catalog';
import type { ShopImageSources } from '../shop/images';
import { Button } from './ui/Button';

const copy = {
  en: {
    search: 'Search products', placeholder: 'Name or product ID', filter: 'Filter products',
    all: 'All products', low: 'Low stock (1–5)', out: 'Out of stock', hidden: 'Hidden',
    units: (count: number) => `${count} ${count === 1 ? 'unit' : 'units'} in stock`,
    shown: (matched: number, total: number) => `${matched} of ${total} ${total === 1 ? 'product' : 'products'}`,
    empty: 'No products match these filters.', clear: 'Clear filters', first: 'Add a product to start your catalog.',
  },
  pt: {
    search: 'Buscar produtos', placeholder: 'Nome ou ID do produto', filter: 'Filtrar produtos',
    all: 'Todos os produtos', low: 'Estoque baixo (1–5)', out: 'Sem estoque', hidden: 'Ocultos',
    units: (count: number) => `${count} ${count === 1 ? 'unidade' : 'unidades'} em estoque`,
    shown: (matched: number, total: number) => `${matched} de ${total} ${total === 1 ? 'produto' : 'produtos'}`,
    empty: 'Nenhum produto corresponde aos filtros.', clear: 'Limpar filtros', first: 'Adicione um produto para começar seu catálogo.',
  },
};

const filters = ['all', 'low', 'out', 'hidden'] as const;
const control = 'h-11 w-full min-w-0 appearance-none rounded-xl border border-white/15 bg-ozora-navy text-base text-ozora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-turquoise sm:text-sm';
const controlLabel = 'block min-w-0 text-xs font-semibold text-ozora-cream/75';

function ProductThumbnail({ source, language }: { source?: string; language: Locale }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex aspect-[4/5] w-16 items-center justify-center self-start overflow-hidden rounded-xl border border-white/10 bg-black/20 md:w-20">
      {source && !failed ? (
        <img src={source} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-contain" />
      ) : (
        <>
          <ImageIcon size={20} className="text-ozora-cream/55" aria-hidden="true" />
          <span className="sr-only">{shopText(language, 'noImage')}</span>
        </>
      )}
    </div>
  );
}

function ProductCard({ product, source, language }: { product: ShopCatalogProduct; source?: string; language: Locale }) {
  const text = copy[language];
  const state = stockState(product);
  const stock = stockCount(product.stock);
  const VisibilityIcon = product.hidden ? EyeOff : Eye;
  const edit = shopText(language, 'editProduct');
  return (
    <article className="flex h-full min-w-0 flex-col gap-3 rounded-2xl border border-white/10 bg-ozora-navy/55 p-3.5 md:p-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 md:gap-4">
        <ProductThumbnail key={source} source={source} language={language} />
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold leading-tight text-ozora-cream [overflow-wrap:anywhere]">{product.name}</h3>
          <p className="mt-1 text-sm font-bold tabular-nums text-ozora-yellow [overflow-wrap:anywhere]">{shopAmountLabel(product.amount, product.currency)}</p>
          <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold ${
            product.hidden ? 'bg-white/10 text-ozora-cream/80' : 'bg-emerald-400/10 text-emerald-300'
          }`}>
            <VisibilityIcon size={13} className="shrink-0" aria-hidden="true" />
            {shopText(language, product.hidden ? 'hiddenProduct' : 'visibleProduct')}
          </span>
        </div>
      </div>
      <div className="border-t border-white/10 pt-3">
        <p className={`text-sm font-semibold tabular-nums ${state === 'available' ? 'text-ozora-cream/80' : state === 'out' ? 'text-ozora-coral' : 'text-ozora-yellow'}`}>
          {state === 'out' ? text.out : text.units(stock)}
        </p>
        <dl aria-label={shopText(language, 'stockLabel')} className="mt-2 grid grid-cols-5 gap-1.5">
          {catalogSizes(product.stock).map(({ code, count }) => (
            <div key={code} className="min-w-0 rounded-lg bg-white/5 px-1 py-1.5 text-center text-xs">
              <dt className="font-semibold text-ozora-cream/70">{orderSizeLabel(code, language) ?? code}</dt>
              <dd className="mt-0.5 tabular-nums text-ozora-cream [overflow-wrap:anywhere]">{count}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Button href={`/admin/shop/${encodeURIComponent(product.id)}`} tone="ghost" size="sm"
        className="mt-auto min-h-11 w-full sm:w-fit" aria-label={`${edit}: ${product.name}`} icon={<Pencil size={14} aria-hidden="true" />}>
        {edit}
      </Button>
    </article>
  );
}

export function AdminShopOrders({ products, imageSources }: { products: readonly ShopCatalogProduct[]; imageSources: ShopImageSources }) {
  const { language } = useLanguage();
  const text = copy[language];
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof filters)[number]>('all');
  const filtered = products.filter((product) => matchesSearch(query, [product.name, product.id]) &&
    (filter === 'all' || (filter === 'hidden' ? product.hidden === true : stockState(product) === filter)));
  const isEmpty = products.length === 0;
  const isFiltered = query.length > 0 || filter !== 'all';

  function clearFilters() {
    setQuery('');
    setFilter('all');
    search.current?.focus();
  }

  return (
    <section className="mt-4 md:mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-display text-xl font-bold text-ozora-cream md:text-2xl">{shopText(language, 'productsLabel')}</h2>
        {!isEmpty ? <p role="status" className="text-sm tabular-nums text-ozora-cream/70">{text.shown(filtered.length, products.length)}</p> : null}
      </div>
      {!isEmpty ? (
        <div className="mt-3 grid items-end gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)] md:p-4">
          <label className={controlLabel}>
            {text.search}
            <span className="relative mt-1 block">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ozora-turquoise" aria-hidden="true" />
              <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                placeholder={text.placeholder} className={`${control} pl-9 pr-3 placeholder:text-ozora-cream/55`} />
            </span>
          </label>
          <label className={controlLabel}>
            {text.filter}
            <span className="relative mt-1 block">
              <select value={filter} onChange={(event) => setFilter(filters.find((value) => value === event.target.value) ?? 'all')}
                className={`${control} pl-3 pr-9 [color-scheme:dark]`}>
                {filters.map((value) => <option key={value} value={value}>{text[value]}</option>)}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ozora-turquoise" aria-hidden="true" />
            </span>
          </label>
          {isFiltered ? (
            <Button type="button" tone="ghost" size="sm" className="min-h-11 sm:col-span-2 sm:justify-self-start" onClick={clearFilters}>{text.clear}</Button>
          ) : null}
        </div>
      ) : null}
      {filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-white/20 p-5 text-sm">
          <Package size={20} className="mb-2 text-ozora-turquoise" aria-hidden="true" />
          <p className="font-semibold text-ozora-cream">{isEmpty ? shopText(language, 'noProducts') : text.empty}</p>
          {isEmpty ? <p className="mt-1 text-ozora-cream/70">{text.first}</p> : null}
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4">
          {filtered.map((product) => (
            <li key={product.id} className="min-w-0">
              <ProductCard product={product} source={typeof imageSources[product.id] === 'string' ? imageSources[product.id] : undefined} language={language} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
