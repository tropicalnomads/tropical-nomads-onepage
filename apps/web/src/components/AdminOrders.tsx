'use client';

import { ChevronDown, ClipboardList, Package, Search, Ticket } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from 'tropical-nomads-shared';
import { markOrderPaidAction, type MarkPaidResult } from '../admin/order-actions';
import { matchesSearch } from '../admin/shop-workspace';
import { adminText, orderText } from '../i18n/copy';
import { shopText } from '../i18n/shop-copy';
import { useLanguage } from '../i18n/provider';
import { orderSizeLabel, orderWhen } from '../orders/format';
import type { AdminOrderCardView, OrderLineView } from '../orders/types';
import { shopAmountLabel } from '../shop/catalog';
import { PendingLabel, useDelayedPending } from './admin/RequestPending';
import { Button } from './ui/Button';
import { SelectField } from './ui/Select';

const copy = {
  en: {
    intro: 'Find orders and review their payment status.',
    search: 'Search orders, buyers or items', placeholder: 'Search orders',
    allTypes: 'All order types', shop: 'Shop', tickets: 'Tickets',
    allStatuses: 'All payment statuses', orderType: 'Order type', payment: 'Payment status',
    empty: 'No orders match these filters.', clear: 'Clear filters',
    details: 'Order details', noItems: 'No items listed.', refreshing: 'Refreshing orders…',
    results: (shown: number, total: number) => `${shown} of ${total} ${total === 1 ? 'order' : 'orders'}`,
    confirm: 'Confirm that you received payment for this order?',
  },
  pt: {
    intro: 'Encontre pedidos e veja o status dos pagamentos.',
    search: 'Buscar pedidos, clientes ou itens', placeholder: 'Buscar pedidos',
    allTypes: 'Todos os tipos', shop: 'Loja', tickets: 'Ingressos',
    allStatuses: 'Todos os pagamentos', orderType: 'Tipo de pedido', payment: 'Status do pagamento',
    empty: 'Nenhum pedido corresponde aos filtros.', clear: 'Limpar filtros',
    details: 'Detalhes do pedido', noItems: 'Nenhum item listado.', refreshing: 'Atualizando pedidos…',
    results: (shown: number, total: number) => `${shown} de ${total} ${total === 1 ? 'pedido' : 'pedidos'}`,
    confirm: 'Confirma que recebeu o pagamento deste pedido?',
  },
};

const selectClass = 'min-w-0 [&>button]:scroll-mt-20 max-md:[&>button]:h-full';

function statusClass(status: AdminOrderCardView['status']): string {
  switch (status) {
    case 'pending_provider':
      return 'bg-ozora-yellow/10 text-ozora-yellow';
    case 'confirmed':
      return 'bg-emerald-400/10 text-emerald-300';
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function statusLabel(status: AdminOrderCardView['status'], language: Locale): string {
  switch (status) {
    case 'pending_provider':
      return shopText(language, 'unpaid');
    case 'confirmed':
      return shopText(language, 'paid');
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function failureText(reason: Exclude<MarkPaidResult, { ok: true }>['reason'], language: Locale): string {
  switch (reason) {
    case 'sold-out':
      return orderText(language, 'soldOut');
    case 'denied':
    case 'unavailable':
      return orderText(language, 'markFailed');
    default: {
      const unexpected: never = reason;
      return unexpected;
    }
  }
}

function LineThumb({ line }: { line: OrderLineView }) {
  switch (line.kind) {
    case 'shop':
      return line.image
        ? <img src={line.image} alt="" className="h-full w-full object-contain" />
        : <Package className="text-ozora-cream/55" size={24} aria-hidden="true" />;
    case 'ticket':
      return <Ticket className="text-ozora-yellow" size={28} aria-hidden="true" />;
    default: {
      const unexpected: never = line.kind;
      return unexpected;
    }
  }
}

function OrderLine({ line }: { line: OrderLineView }) {
  const { language } = useLanguage();
  const size = line.kind === 'shop' ? orderSizeLabel(line.detail, language) : undefined;
  return (
    <li className="flex items-start gap-3 md:gap-4">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-ozora-cream/[0.04] p-1 md:h-24 md:w-20 md:rounded-2xl">
        <LineThumb line={line} />
      </div>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="font-display font-bold text-ozora-cream md:text-lg">{line.name}</p>
        {size ? (
          <p className="text-sm text-ozora-cream/65">
            {shopText(language, 'size')} {size}
          </p>
        ) : null}
        {line.kind === 'ticket' && line.detail !== '' ? <p className="text-sm text-ozora-cream/65">{line.detail}</p> : null}
        <p className="text-sm text-ozora-cream/65">
          {shopText(language, 'quantity')} {line.quantity}
        </p>
      </div>
    </li>
  );
}

function OrderCard({
  order,
  pending,
  busy,
  expanded,
  failure,
  onMark,
}: {
  order: AdminOrderCardView;
  pending: boolean;
  busy: boolean;
  expanded: boolean;
  failure?: Exclude<MarkPaidResult, { ok: true }>['reason'];
  onMark: (orderId: string) => void;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const place = [order.city, order.country].filter((part) => part.trim() !== '').join(' · ');
  const buyer = order.buyer.trim();
  const quantity = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <article className="min-w-0 rounded-2xl border border-white/10 bg-ozora-navy/55 p-3.5 md:rounded-3xl md:p-5">
      <header className="grid gap-2.5 md:grid-cols-[minmax(0,1fr)_auto] md:gap-4">
        <div className="min-w-0">
          <h3 className="font-semibold text-ozora-cream [overflow-wrap:anywhere]">{buyer || order.id}</h3>
          <p className="mt-1 text-xs text-ozora-cream/70 [overflow-wrap:anywhere]">
            {text[order.purpose]}{buyer ? ` · ${order.id}` : ''}
          </p>
          <time dateTime={order.createdAt} className="mt-1 block text-sm text-ozora-cream/65 [overflow-wrap:anywhere]">
            {orderWhen(order.createdAt, language)}
          </time>
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 md:block md:max-w-[18rem] md:text-right">
          <span className={`inline-block rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.12em] ${statusClass(order.status)}`}>
            {statusLabel(order.status, language)}
          </span>
          <p className="ml-auto min-w-0 text-right font-bold tabular-nums text-ozora-yellow [overflow-wrap:anywhere] md:mt-1">
            {shopAmountLabel(order.amount, order.currency)}
          </p>
        </div>
      </header>
      <details className="group mt-3 border-t border-white/10" open={expanded || undefined}>
        <summary className="flex min-h-11 scroll-mt-20 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-1 py-2 text-sm font-medium hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow md:w-fit [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 [overflow-wrap:anywhere]">{text.details} · {quantity}</span>
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-ozora-cream/70 group-open:rotate-180" />
        </summary>
        {place !== '' ? <p className="mt-1 text-sm text-ozora-cream/70 [overflow-wrap:anywhere]">{place}</p> : null}
        {order.lines.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {order.lines.map((line, index) => (
              <OrderLine key={`${order.id}-${index}`} line={line} />
            ))}
          </ul>
        ) : <p className="mt-1 text-sm text-ozora-cream/70">{text.noItems}</p>}
      </details>
      {order.status === 'pending_provider' ? (
        <footer className="mt-2 flex flex-wrap items-center gap-2 md:mt-3 md:gap-3">
          <Button type="button" size="sm" className="w-full min-w-0 scroll-mt-20 max-md:h-auto max-md:min-h-11 max-md:py-2 md:w-auto" disabled={busy} onClick={() => onMark(order.id)}>
            <PendingLabel pending={pending} label={orderText(language, 'markingPaid')}>{orderText(language, 'markPaid')}</PendingLabel>
          </Button>
          {failure ? <p role="alert" className="text-sm text-ozora-coral">{failureText(failure, language)}</p> : null}
        </footer>
      ) : null}
    </article>
  );
}

function OrderGroup({ title, orders, pendingId, refreshing, failure, onMark, selectedId }: { title: string; orders: readonly AdminOrderCardView[]; pendingId?: string; refreshing: boolean; failure?: { id: string; reason: Exclude<MarkPaidResult, { ok: true }>['reason'] }; onMark: (orderId: string) => void; selectedId?: string }) {
  if (orders.length === 0) {
    return null;
  }
  return (
    <section className="mt-5 md:mt-8">
      <h2 className="font-display text-xl font-bold text-ozora-cream md:text-2xl">{title}</h2>
      <ul className="mt-2.5 space-y-3 md:mt-4 md:space-y-4">
        {orders.map((order) => (
          <li key={order.id}>
            <OrderCard order={order} expanded={selectedId === order.id} busy={pendingId !== undefined || refreshing} pending={pendingId === order.id} failure={failure?.id === order.id ? failure.reason : undefined} onMark={onMark} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AdminOrders({ orders, initial }: { orders: readonly AdminOrderCardView[]; initial: { id?: string; type?: string; status?: string } }) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initial.id ?? '');
  const [type, setType] = useState(initial.type === 'shop' || initial.type === 'tickets' ? initial.type : 'all');
  const [status, setStatus] = useState(initial.status === 'paid' || initial.status === 'unpaid' ? initial.status : 'all');
  const [pendingId, setPendingId] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const showRefreshing = useDelayedPending(refreshing);
  const marking = useRef(false);
  const [failure, setFailure] = useState<{ id: string; reason: Exclude<MarkPaidResult, { ok: true }>['reason'] }>();
  const hasFilters = query !== '' || type !== 'all' || status !== 'all';
  const filtered = orders.filter((order) => (type === 'all' || type === order.purpose)
    && (status === 'all' || (status === 'paid') === (order.status === 'confirmed'))
    && matchesSearch(query, [order.id, order.buyer, order.city, order.country, ...order.lines.map((line) => line.name)]));
  const unpaid = filtered.filter((order) => order.status === 'pending_provider');
  const paid = filtered.filter((order) => order.status === 'confirmed');

  function clearFilters() {
    setQuery('');
    setStatus('all');
    setType('all');
    search.current?.focus();
  }

  async function mark(orderId: string): Promise<void> {
    if (marking.current || refreshing || !window.confirm(text.confirm)) {
      return;
    }
    marking.current = true;
    setPendingId(orderId);
    setFailure(undefined);
    try {
      const result = await markOrderPaidAction(orderId);
      if (!result.ok) {
        setFailure({ id: orderId, reason: result.reason });
        return;
      }
      startRefresh(() => router.refresh());
    } catch {
      setFailure({ id: orderId, reason: 'unavailable' });
    } finally {
      marking.current = false;
      setPendingId(undefined);
    }
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-8 pt-4 md:px-8 md:py-14">
      <header className="border-b border-white/10 pb-3.5 md:pb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-ozora-coral">{text.shop}</p>
        <h1 className="mt-0.5 font-display text-3xl font-bold tracking-tight text-ozora-cream md:text-5xl">
          {adminText(language, 'ordersTab')}
        </h1>
        <p className="mt-1 text-sm text-ozora-cream/75">{text.intro}</p>
      </header>
      <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-6 md:grid-cols-[minmax(0,1fr)_11rem_13rem] md:gap-3">
        <div className="relative col-span-2 min-w-0 md:col-span-1">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ozora-cream/65" />
          <input ref={search} type="search" aria-label={text.search} placeholder={text.placeholder} value={query} onChange={(event) => setQuery(event.target.value)}
            className="min-h-11 w-full min-w-0 scroll-mt-20 rounded-xl border border-white/15 bg-ozora-navy py-2 pl-9 pr-3 text-base placeholder:text-ozora-cream/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow md:text-sm" />
        </div>
        <SelectField ariaLabel={text.orderType} className={selectClass} wrapOnMobile value={type} onChange={setType} options={[
          { value: 'all', label: text.allTypes }, { value: 'shop', label: text.shop }, { value: 'tickets', label: text.tickets },
        ]} />
        <SelectField ariaLabel={text.payment} className={selectClass} wrapOnMobile value={status} onChange={setStatus} options={[
          { value: 'all', label: text.allStatuses }, { value: 'unpaid', label: shopText(language, 'unpaid') }, { value: 'paid', label: shopText(language, 'paid') },
        ]} />
      </div>
      <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p role="status" className="text-sm tabular-nums text-ozora-cream/75">
          {showRefreshing ? text.refreshing : text.results(filtered.length, orders.length)}
        </p>
        {hasFilters ? <Button type="button" tone="ghost" size="sm" className="min-h-11 scroll-mt-20" onClick={clearFilters}>{text.clear}</Button> : null}
      </div>
      {filtered.length === 0 ? (
        <div className="mt-3 flex items-start gap-3 rounded-2xl border border-dashed border-white/15 p-4 text-sm text-ozora-cream/75 md:p-5">
          <ClipboardList size={18} aria-hidden="true" className="shrink-0 text-ozora-coral" />
          <p>{orders.length === 0 ? orderText(language, 'emptyAdmin') : text.empty}</p>
        </div>
      ) : (
        <>
          <OrderGroup title={shopText(language, 'unpaid')} orders={unpaid} pendingId={pendingId} refreshing={refreshing} failure={failure} selectedId={initial.id} onMark={(orderId) => void mark(orderId)} />
          <OrderGroup title={shopText(language, 'paid')} orders={paid} pendingId={pendingId} refreshing={refreshing} failure={failure} selectedId={initial.id} onMark={(orderId) => void mark(orderId)} />
        </>
      )}
    </main>
  );
}
