'use client';

import { ArrowRight, ClipboardList, CreditCard, Package, Plus, Wallet } from 'lucide-react';
import type { shopDashboard } from '@web/admin/shop-workspace';
import { buttonClass } from '@web/components/ui/Button';
import { useLanguage } from '@web/i18n/provider';
import { shopText } from '@web/i18n/shop-copy';
import { orderWhen } from '@web/orders/format';
import { shopAmountLabel } from '@web/shop/catalog';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    title: 'Shop dashboard', intro: 'Review payment activity and see what needs restocking.',
    paid: 'Paid shop orders', pending: 'Awaiting payment', sales: 'Paid sales', visible: 'Visible products',
    inventory: 'Stock alerts', inventoryHint: 'Visible products with five or fewer units across all sizes.',
    noStock: 'No visible products need restocking.', noOrders: 'No shop orders yet.',
    recent: 'Recent shop orders', allOrders: 'Shop orders', catalog: 'Product catalog',
    units: (count: number) => `${count} ${count === 1 ? 'unit' : 'units'} left`,
  },
  pt: {
    title: 'Painel da loja', intro: 'Acompanhe pagamentos e veja o que precisa de reposição.',
    paid: 'Pedidos pagos', pending: 'Aguardando pagamento', sales: 'Vendas pagas', visible: 'Produtos visíveis',
    inventory: 'Alertas de estoque', inventoryHint: 'Produtos visíveis com cinco unidades ou menos em todos os tamanhos.',
    noStock: 'Nenhum produto visível precisa de reposição.', noOrders: 'Ainda não há pedidos da loja.',
    recent: 'Pedidos recentes da loja', allOrders: 'Pedidos da loja', catalog: 'Catálogo de produtos',
    units: (count: number) => `${count} ${count === 1 ? 'unidade restante' : 'unidades restantes'}`,
  },
};

const panel = 'min-w-0 rounded-2xl border border-white/10 bg-ozora-navy/55';
const linkFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-turquoise';
const row = `group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-2 py-3 hover:bg-white/5 sm:px-3 ${linkFocus}`;
const empty = 'mt-3 rounded-xl border border-dashed border-white/20 px-3 py-4 text-sm text-ozora-cream/75';
const panelAction = buttonClass('ghost', 'sm', 'mt-4 min-h-11 w-full justify-between sm:w-fit');

export function ShopDashboard({ data }: { data: ReturnType<typeof shopDashboard> }) {
  const { language } = useLanguage();
  const text = copy[language];
  const metrics = [
    { label: text.pending, values: [String(data.pending)], icon: CreditCard, href: '/admin/orders?type=shop&status=unpaid' },
    { label: text.paid, values: [String(data.paid)], icon: ClipboardList, href: '/admin/orders?type=shop&status=paid' },
    { label: text.sales, values: data.revenue.length ? data.revenue.map(([currency, cents]) => shopAmountLabel(cents / 100, currency)) : ['—'], icon: Wallet },
    { label: text.visible, values: [String(data.visible)], icon: Package, href: '/admin/shops' },
  ];
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4 md:px-8 md:py-12">
      <header className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between md:gap-5 md:pb-6">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-ozora-coral">{shopText(language, 'title')}</p>
          <h1 className="mt-1 font-display text-2xl font-bold leading-tight tracking-tight text-ozora-cream md:text-5xl">{text.title}</h1>
          <p className="mt-1.5 text-sm text-ozora-cream/75 md:mt-2">{text.intro}</p>
        </div>
        <AdminLink href="/admin/shop/new" className={buttonClass('primary', 'md', 'w-full sm:w-auto')}>
          <Plus size={18} className="shrink-0" aria-hidden="true" />{shopText(language, 'addProduct')}
        </AdminLink>
      </header>
      <ul className="mt-4 grid grid-cols-2 gap-2.5 md:mt-6 md:gap-3 lg:grid-cols-4">
        {metrics.map(({ label, values, icon: Icon, href }) => {
          const metric = (
            <>
              <span className="flex items-start gap-1.5 text-xs font-semibold leading-snug text-ozora-cream/80 [overflow-wrap:anywhere] sm:gap-2 sm:text-sm">
                <Icon size={16} className="shrink-0 text-ozora-coral" aria-hidden="true" />{label}
              </span>
              <span className="mt-2 block text-xl font-bold leading-tight tabular-nums text-ozora-cream [overflow-wrap:anywhere] sm:text-2xl">
                {values.map((value) => <span className="block" key={value}>{value}</span>)}
              </span>
            </>
          );
          return (
            <li className={panel} key={label}>
              {href ? (
                <AdminLink href={href} className={`group flex h-full min-h-11 flex-col rounded-2xl p-3 pr-7 hover:bg-white/5 sm:p-4 sm:pr-9 ${linkFocus}`}>
                  {metric}
                  <ArrowRight size={15} className="absolute bottom-3 right-2.5 text-ozora-turquoise sm:bottom-4 sm:right-4" aria-hidden="true" />
                </AdminLink>
              ) : <div className="p-3 sm:p-4">{metric}</div>}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 grid items-start gap-4 md:mt-6 lg:grid-cols-2">
        <section className={`${panel} p-3.5 md:p-5`}>
          <h2 className="font-display text-lg font-bold md:text-xl">{text.recent}</h2>
          {data.recent.length === 0 ? <p className={empty}>{text.noOrders}</p> : (
            <ul className="mt-2 divide-y divide-white/10">
              {data.recent.map((order) => {
                const paid = order.status === 'confirmed';
                return (
                  <li key={order.id}>
                    <AdminLink href={`/admin/orders?type=shop&id=${encodeURIComponent(order.id)}`} className={row}>
                      <span className="min-w-0 [overflow-wrap:anywhere] sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,8rem)] sm:items-center sm:gap-3">
                        <span className="min-w-0">
                          <span className="block font-semibold leading-snug group-hover:text-ozora-turquoise">{order.buyer || order.id}</span>
                          <time dateTime={order.createdAt} className="mt-1 block text-xs text-ozora-cream/70">{orderWhen(order.createdAt, language)}</time>
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold tabular-nums sm:mt-0 sm:justify-end sm:text-right">
                          <span className="min-w-0">{shopAmountLabel(order.amount, order.currency)}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs ${paid ? 'bg-emerald-400/10 text-emerald-300' : 'bg-ozora-yellow/10 text-ozora-yellow'}`}>
                            {shopText(language, paid ? 'paid' : 'unpaid')}
                          </span>
                        </span>
                      </span>
                      <ArrowRight size={17} className="text-ozora-turquoise" aria-hidden="true" />
                    </AdminLink>
                  </li>
                );
              })}
            </ul>
          )}
          <AdminLink href="/admin/orders?type=shop" className={panelAction}>{text.allOrders}<ArrowRight size={16} aria-hidden="true" /></AdminLink>
        </section>
        <section className={`${panel} p-3.5 md:p-5`}>
          <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-bold md:text-xl">
            {text.inventory}<span className="rounded-full bg-ozora-coral/10 px-2 py-0.5 text-xs tabular-nums text-ozora-coral">{data.attention.length}</span>
          </h2>
          <p className="mt-1 text-sm text-ozora-cream/70">{text.inventoryHint}</p>
          {data.attention.length === 0 ? <p className={empty}>{text.noStock}</p> : (
            <ul className="mt-2 divide-y divide-white/10">
              {data.attention.slice(0, 5).map((product) => (
                <li key={product.id}>
                  <AdminLink href={`/admin/shop/${encodeURIComponent(product.id)}`} className={row}>
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="block font-semibold leading-snug group-hover:text-ozora-turquoise">{product.name}</span>
                      <span className={`mt-1 block text-sm tabular-nums ${product.units === 0 ? 'text-ozora-coral' : 'text-ozora-yellow'}`}>{text.units(product.units)}</span>
                    </span>
                    <ArrowRight size={17} className="text-ozora-turquoise" aria-hidden="true" />
                  </AdminLink>
                </li>
              ))}
            </ul>
          )}
          <AdminLink href="/admin/shops" className={panelAction}>{text.catalog}<ArrowRight size={16} aria-hidden="true" /></AdminLink>
        </section>
      </div>
    </main>
  );
}
