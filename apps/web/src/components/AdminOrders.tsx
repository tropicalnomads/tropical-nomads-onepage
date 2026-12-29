'use client';

import { Ticket } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from 'tropical-nomads-shared';
import { markOrderPaidAction, type MarkPaidResult } from '../admin/order-actions';
import { matchesSearch } from '../admin/shop-workspace';
import { orderText } from '../i18n/copy';
import { shopText } from '../i18n/shop-copy';
import { useLanguage } from '../i18n/provider';
import { orderSizeLabel, orderWhen } from '../orders/format';
import type { AdminOrderCardView, OrderLineView } from '../orders/types';
import { shopAmountLabel } from '../shop/catalog';
import { AdminFrame } from './AdminFrame';
import { PendingLabel } from './admin/RequestPending';
import { Button } from './ui/Button';
import { SelectField } from './ui/Select';

const copy = {
  en: { search: 'Search orders, buyers or items', allTypes: 'All order types', shop: 'Shop', tickets: 'Tickets', allStatuses: 'All payment statuses', empty: 'No orders match these filters.', clear: 'Clear filters', details: 'Order details', confirm: 'Confirm that you received payment for this order?', orderType: 'Order type', payment: 'Payment status' },
  pt: { search: 'Buscar pedidos, clientes ou itens', allTypes: 'Todos os tipos', shop: 'Loja', tickets: 'Ingressos', allStatuses: 'Todos os pagamentos', empty: 'Nenhum pedido corresponde aos filtros.', clear: 'Limpar filtros', details: 'Detalhes do pedido', confirm: 'Confirma que recebeu o pagamento deste pedido?', orderType: 'Tipo de pedido', payment: 'Status do pagamento' },
};

const filterClass = 'min-h-11 rounded-xl border border-white/15 bg-ozora-navy px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow';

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
      return line.image ? <img src={line.image} alt="" className="h-full w-full object-contain" /> : null;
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
    <li className="flex gap-4">
      <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl bg-ozora-cream/[0.04] p-1">
        <LineThumb line={line} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold text-ozora-cream">{line.name}</p>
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
  const place = [order.city, order.country].filter((part) => part.trim() !== '').join(' · ');
  const buyer = order.buyer.trim();
  return (
    <article className="rounded-3xl border border-white/10 bg-ozora-navy/55 p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-all font-semibold text-ozora-cream">{buyer || order.id}</h2>
          <p className="mt-1 break-all text-xs text-ozora-cream/70">{copy[language][order.purpose]} · {order.id}</p>
          <time dateTime={order.createdAt} className="mt-1 block text-sm text-ozora-cream/65">
            {orderWhen(order.createdAt, language)}
          </time>
        </div>
        <div className="text-right">
          <span className={`inline-block rounded-full px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-[0.12em] ${statusClass(order.status)}`}>
            {statusLabel(order.status, language)}
          </span>
          <p className="mt-1 font-bold tabular-nums text-ozora-yellow">{shopAmountLabel(order.amount, order.currency)}</p>
        </div>
      </header>
      <details className="mt-3 border-t border-white/10 pt-2" open={expanded || undefined}>
        <summary className="w-fit cursor-pointer rounded px-1 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow">{copy[language].details} · {order.lines.reduce((sum, line) => sum + line.quantity, 0)}</summary>
        {place !== '' ? <p className="mt-1 text-sm text-ozora-cream/70">{place}</p> : null}
        <ul className="mt-4 space-y-3">
          {order.lines.map((line, index) => (
            <OrderLine key={`${order.id}-${index}`} line={line} />
          ))}
        </ul>
      </details>
      {order.status === 'pending_provider' ? (
        <footer className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" disabled={busy} onClick={() => onMark(order.id)}>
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
    <section className="mt-8">
      <h2 className="font-display text-2xl font-bold text-ozora-cream">{title}</h2>
      <div className="mt-4 space-y-4">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} expanded={selectedId === order.id} busy={pendingId !== undefined || refreshing} pending={pendingId === order.id} failure={failure?.id === order.id ? failure.reason : undefined} onMark={onMark} />
        ))}
      </div>
    </section>
  );
}

export function AdminOrders({ orders, initial }: { orders: readonly AdminOrderCardView[]; initial: { id?: string; type?: string; status?: string } }) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const [query, setQuery] = useState(initial.id ?? '');
  const [type, setType] = useState(initial.type === 'shop' || initial.type === 'tickets' ? initial.type : 'all');
  const [status, setStatus] = useState(initial.status === 'paid' || initial.status === 'unpaid' ? initial.status : 'all');
  const [pendingId, setPendingId] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const marking = useRef(false);
  const [failure, setFailure] = useState<{ id: string; reason: Exclude<MarkPaidResult, { ok: true }>['reason'] }>();
  const filtered = orders.filter((order) => (type === 'all' || type === order.purpose)
    && (status === 'all' || (status === 'paid') === (order.status === 'confirmed'))
    && matchesSearch(query, [order.id, order.buyer, order.city, order.country, ...order.lines.map((line) => line.name)]));
  const unpaid = filtered.filter((order) => order.status === 'pending_provider');
  const paid = filtered.filter((order) => order.status === 'confirmed');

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
    <AdminFrame tab="orders">
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input type="search" aria-label={text.search} placeholder={text.search} value={query} onChange={(event) => setQuery(event.target.value)} className={`${filterClass} w-full flex-1 basis-64`} />
        <SelectField ariaLabel={text.orderType} className="sm:w-44" value={type} onChange={setType} options={[
          { value: 'all', label: text.allTypes }, { value: 'shop', label: text.shop }, { value: 'tickets', label: text.tickets },
        ]} />
        <SelectField ariaLabel={text.payment} className="sm:w-52" value={status} onChange={setStatus} options={[
          { value: 'all', label: text.allStatuses }, { value: 'unpaid', label: shopText(language, 'unpaid') }, { value: 'paid', label: shopText(language, 'paid') },
        ]} />
        <span className="text-sm tabular-nums text-ozora-cream/70">
          <PendingLabel pending={refreshing} label={language === 'pt' ? 'A atualizar pedidos…' : 'Refreshing orders…'}>{filtered.length} / {orders.length}</PendingLabel>
        </span>
      </div>
      {orders.length === 0 ? (
        <p className="mt-8 text-sm text-ozora-cream/75">{orderText(language, 'emptyAdmin')}</p>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/15 p-5 text-sm">
          {text.empty}
          <Button type="button" tone="ghost" size="sm" onClick={() => { setQuery(''); setStatus('all'); setType('all'); }}>{text.clear}</Button>
        </div>
      ) : (
        <>
          <OrderGroup title={shopText(language, 'unpaid')} orders={unpaid} pendingId={pendingId} refreshing={refreshing} failure={failure} selectedId={initial.id} onMark={(orderId) => void mark(orderId)} />
          <OrderGroup title={shopText(language, 'paid')} orders={paid} pendingId={pendingId} refreshing={refreshing} failure={failure} selectedId={initial.id} onMark={(orderId) => void mark(orderId)} />
        </>
      )}
    </AdminFrame>
  );
}
