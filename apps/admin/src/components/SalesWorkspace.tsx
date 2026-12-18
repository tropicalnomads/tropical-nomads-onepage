'use client';

import { CircleDollarSign, Ticket, TrendingUp, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import type { EventDashboardModel } from '@web/admin/event-dashboard';
import type { ParticipantRow } from '@web/admin/event-participants';
import { EventDashboard } from '@web/components/admin/EventDashboard';
import { EventParticipants } from '@web/components/admin/EventParticipants';
import { useLanguage } from '@web/i18n/provider';

const salesCopy = {
  en: {
    eyebrow: 'Sales workspace',
    title: 'Sales and attendance',
    description: 'Track online ticket performance, inventory, orders, and the people expected at this event.',
    onlineRevenue: 'Online order revenue',
    ticketsSold: 'Online tickets sold',
    remaining: 'Available now',
    occupancy: 'Capacity sold',
    noCapacity: 'Not configured',
    onlineTitle: 'Online ticket sales',
    onlineDescription: 'Revenue and orders below come only from the online ticket system.',
    rosterTitle: 'Participant roster',
    rosterDescription: 'Search ticket holders and guests, then follow arrival and payment status.',
  },
  pt: {
    eyebrow: 'Área de vendas',
    title: 'Vendas e participantes',
    description: 'Acompanha o desempenho dos ingressos online, o inventário, os pedidos e as pessoas esperadas neste evento.',
    onlineRevenue: 'Receita de pedidos online',
    ticketsSold: 'Ingressos vendidos online',
    remaining: 'Disponíveis agora',
    occupancy: 'Capacidade vendida',
    noCapacity: 'Não configurada',
    onlineTitle: 'Venda de ingressos online',
    onlineDescription: 'A receita e os pedidos abaixo vêm apenas do sistema de ingressos online.',
    rosterTitle: 'Lista de participantes',
    rosterDescription: 'Pesquisa compradores e convidados e acompanha o estado de chegada e pagamento.',
  },
} as const;

function euro(amount: number, language: 'en' | 'pt'): string {
  return new Intl.NumberFormat(language === 'pt' ? 'pt-PT' : 'en-IE', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

export function SalesWorkspace({
  model,
  participants,
  eventId,
  slug,
  when,
  timeZone,
  breakEven,
  ticketing,
}: {
  model: EventDashboardModel;
  participants: readonly ParticipantRow[];
  eventId: string;
  slug: string;
  when: string;
  timeZone: string;
  breakEven?: ReactNode;
  ticketing?: ReactNode;
}) {
  const { language } = useLanguage();
  const text = salesCopy[language];
  const remaining = model.tickets.reduce((total, tier) =>
    tier.status === 'on-sale' ? total + Math.max(0, tier.capacity - tier.sold) : total, 0);
  const occupancy = model.capacity > 0 ? Math.min(100, Math.round((model.sold / model.capacity) * 100)) : undefined;
  const kpis = [
    { label: text.onlineRevenue, value: euro(model.netSales, language), Icon: CircleDollarSign, tone: 'text-ozora-turquoise' },
    { label: text.ticketsSold, value: model.sold.toLocaleString(language === 'pt' ? 'pt-PT' : 'en-IE'), Icon: Ticket, tone: 'text-ozora-yellow' },
    { label: text.remaining, value: remaining.toLocaleString(language === 'pt' ? 'pt-PT' : 'en-IE'), Icon: Users, tone: 'text-ozora-cream' },
    { label: text.occupancy, value: occupancy === undefined ? text.noCapacity : `${occupancy}%`, Icon: TrendingUp, tone: 'text-ozora-coral' },
  ];

  const showOnline = model.sold > 0 || model.tickets.length > 0;
  return (
    <div className="space-y-8">
      {ticketing}
      {showOnline ? (
      <>
      <header className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,rgba(17,94,89,0.22),rgba(4,12,24,0.72)_58%)] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.18)] md:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise">{text.eyebrow}</p>
        <div className="mt-2 max-w-3xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ozora-cream md:text-3xl">{text.title}</h2>
          <p className="mt-1 text-sm leading-6 text-ozora-cream/55">{text.description}</p>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-2 xl:grid-cols-4 md:gap-3">
          {kpis.map(({ label, value, Icon, tone }) => (
            <div key={label} className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-black/20 p-3.5">
              <Icon size={16} className={`absolute right-3.5 top-3.5 ${tone}`} aria-hidden="true" />
              <dt className="pr-6 text-[0.68rem] font-bold uppercase tracking-wider text-ozora-cream/45">{label}</dt>
              <dd className={`mt-2 break-words font-display text-2xl font-bold tabular-nums ${tone}`}>{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section aria-labelledby="online-sales-title">
        <div className="mb-4 px-1">
          <h2 id="online-sales-title" className="font-display text-xl font-bold text-ozora-cream">{text.onlineTitle}</h2>
          <p className="mt-1 text-sm text-ozora-cream/55">{text.onlineDescription}</p>
        </div>
        <EventDashboard model={model} slug={slug} when={when} timeZone={timeZone} showOverview={false} embedded />
      </section>
      {breakEven}
      </>
      ) : null}

      <section aria-labelledby="sales-roster-title">
        <div className="mb-4 px-1">
          <h2 id="sales-roster-title" className="font-display text-xl font-bold text-ozora-cream">{text.rosterTitle}</h2>
          <p className="mt-1 text-sm text-ozora-cream/55">{text.rosterDescription}</p>
        </div>
        <EventParticipants rows={participants} eventId={eventId} embedded />
      </section>
    </div>
  );
}
