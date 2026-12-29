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
    recent: 'Recent shop orders', allOrders: 'Shop orders', catalog: 'Product catalog', units: 'units left',
  },
  pt: {
    title: 'Painel da loja', intro: 'Acompanhe pagamentos e veja o que precisa de reposição.',
    paid: 'Pedidos pagos', pending: 'Aguardando pagamento', sales: 'Vendas pagas', visible: 'Produtos visíveis',
    inventory: 'Alertas de estoque', inventoryHint: 'Produtos visíveis com cinco unidades ou menos em todos os tamanhos.',
    noStock: 'Nenhum produto visível precisa de reposição.', noOrders: 'Ainda não há pedidos da loja.',
    recent: 'Pedidos recentes da loja', allOrders: 'Pedidos da loja', catalog: 'Catálogo de produtos', units: 'unidades restantes',
  },
};

const panel = 'rounded-2xl border border-white/10 bg-ozora-navy/55 p-5';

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
    <main className="mx-auto w-full max-w-7xl px-5 py-8 md:px-8 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ozora-coral">{shopText(language, 'productsLabel')}</p>
          <h1 className="mt-2 font-display text-4xl font-bold text-ozora-cream">{text.title}</h1>
          <p className="mt-2 text-sm text-ozora-cream/70">{text.intro}</p>
        </div>
        <AdminLink href="/admin/shop/new" className={buttonClass()}><Plus size={18} aria-hidden="true" />{shopText(language, 'addProduct')}</AdminLink>
      </header>
      <dl className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, values, icon: Icon, href }) => (
          <div className={panel} key={label}>
            <dt className="flex items-center gap-2 text-sm text-ozora-cream/75"><Icon size={17} className="shrink-0 text-ozora-coral" aria-hidden="true" />{label}</dt>
            <dd className="mt-3 break-words text-xl font-bold tabular-nums sm:text-2xl">
              {href ? <AdminLink href={href} className="inline-flex items-center gap-2 hover:underline">{values[0]} <ArrowRight size={15} aria-hidden="true" /></AdminLink>
                : values.map((value) => <span className="block" key={value}>{value}</span>)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className={panel}>
          <h2 className="text-xl font-bold">{text.recent}</h2>
          {data.recent.length === 0 ? <p className="mt-4 text-sm text-ozora-cream/70">{text.noOrders}</p> : (
            <ul className="mt-3 divide-y divide-white/10">
              {data.recent.map((order) => (
                <li key={order.id}>
                  <AdminLink href={`/admin/orders?type=shop&id=${encodeURIComponent(order.id)}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg py-3 hover:bg-white/5">
                    <span className="min-w-0 break-words"><span className="block font-semibold">{order.buyer || order.id}</span><time dateTime={order.createdAt} className="text-xs text-ozora-cream/65">{orderWhen(order.createdAt, language)}</time></span>
                    <span className="text-right text-sm">{shopAmountLabel(order.amount, order.currency)}<span className="block text-xs text-ozora-cream/70">{shopText(language, order.status === 'confirmed' ? 'paid' : 'unpaid')}</span></span>
                  </AdminLink>
                </li>
              ))}
            </ul>
          )}
          <AdminLink href="/admin/orders?type=shop" className={buttonClass('ghost', 'sm', 'mt-4')}>{text.allOrders}</AdminLink>
        </section>
        <section className={panel}>
          <h2 className="text-xl font-bold">{text.inventory} <span className="text-ozora-coral">{data.attention.length}</span></h2>
          <p className="mt-1 text-sm text-ozora-cream/70">{text.inventoryHint}</p>
          {data.attention.length === 0 ? <p className="mt-4 text-sm">{text.noStock}</p> : (
            <ul className="mt-3 divide-y divide-white/10">
              {data.attention.slice(0, 5).map((product) => (
                <li key={product.id}>
                  <AdminLink href={`/admin/shop/${encodeURIComponent(product.id)}`} className="flex flex-wrap justify-between gap-2 rounded-lg py-3 hover:bg-white/5">
                    <span className="font-semibold">{product.name}</span>
                    <span className="text-sm text-ozora-yellow">{product.units} {text.units}</span>
                  </AdminLink>
                </li>
              ))}
            </ul>
          )}
          <AdminLink href="/admin/shops" className={buttonClass('ghost', 'sm', 'mt-4')}>{text.catalog}</AdminLink>
        </section>
      </div>
    </main>
  );
}
