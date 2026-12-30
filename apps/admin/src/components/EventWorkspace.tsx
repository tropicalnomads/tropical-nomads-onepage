'use client';

import { ArrowLeft, ChevronDown, PanelLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { adminText } from '@web/i18n/copy';
import { useLanguage } from '@web/i18n/provider';
import { type EventPart } from '../event-parts';
import { startYear } from '../year-board';
import { AdminLink } from './AdminLink';

export type { EventPart };

const labels: Record<Locale, Record<EventPart | 'event' | 'tickets' | 'money' | 'logistics', string>> = {
  en: {
    dashboard: 'Dashboard',
    event: 'Event',
    details: 'Details',
    lineup: 'Lineup',
    social: 'Social',
    tickets: 'Tickets',
    offers: 'Offers',
    sales: 'Sales',
    lists: 'Lists',
    door: 'Door',
    money: 'Money',
    costs: 'Costs',
    balances: 'Balances',
    tasks: 'Tasks',
    logistics: 'Logistics',
  },
  pt: {
    dashboard: 'Painel',
    event: 'Evento',
    details: 'Detalhes',
    lineup: 'Lineup',
    social: 'Social',
    tickets: 'Bilhetes',
    offers: 'Ofertas',
    sales: 'Vendas',
    lists: 'Listas',
    door: 'Portaria',
    money: 'Dinheiro',
    costs: 'Custos',
    balances: 'Balanços',
    tasks: 'Tarefas',
    logistics: 'Logística',
  },
};

const groups: { id: 'dashboard' | 'event' | 'tickets' | 'money' | 'tasks' | 'logistics'; parts: readonly EventPart[] }[] = [
  { id: 'dashboard', parts: ['dashboard'] },
  { id: 'event', parts: ['details', 'lineup', 'social'] },
  { id: 'tickets', parts: ['offers', 'sales', 'lists', 'door'] },
  { id: 'money', parts: ['costs', 'balances'] },
  { id: 'tasks', parts: ['tasks'] },
  { id: 'logistics', parts: ['logistics'] },
];

function prettyDate(value: string, language: Locale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) {
    return value;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-IE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function EventWorkspace({
  part,
  base,
  title,
  when,
  place,
  partySections,
  promoted = false,
  status,
  draftSetup = false,
  newDraft = false,
  actions,
  children,
}: {
  part: EventPart;
  base: string;
  title: string;
  when: string;
  place: string;
  partySections: boolean;
  promoted?: boolean;
  status?: 'draft' | 'published';
  draftSetup?: boolean;
  newDraft?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const compact = part === 'dashboard' || draftSetup;
  const href = (next: EventPart) => `${base}?part=${next}`;
  const year = startYear(when);
  const back = year === undefined ? '/events' : `/events?year=${year}`;
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      parts: group.parts.filter((item) => {
        if (promoted) {
          return item === 'details';
        }
        return partySections || !['offers', 'sales', 'lists', 'door', 'details'].includes(item);
      }),
    }))
    .filter((group) => group.parts.length > 0);
  const sectionName = language === 'pt' ? 'Seções do evento' : 'Event sections';
  const navigation = (
    <nav aria-label={sectionName} className="space-y-3">
      {visibleGroups.map((group) => (
        <div key={group.id}>
          {group.parts.length > 1 && <p className="mb-1 px-3 text-xs font-bold uppercase tracking-wider text-ozora-cream/60">{text[group.id]}</p>}
          <ul className="space-y-0.5">
            {group.parts.map((item) => (
              <li key={item}>
                <AdminLink href={href(item)} aria-current={part === item ? 'page' : undefined}
                  onClick={(event) => {
                    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    const picker = event.currentTarget.closest('details');
                    if (!picker) return;
                    picker.open = false;
                    picker.querySelector('summary')?.focus({ preventScroll: true });
                  }}
                  className={`block rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow max-md:flex max-md:min-h-11 max-md:items-center ${part === item ? 'bg-ozora-turquoise/15 text-ozora-turquoise' : 'text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream'}`}>
                  {text[item]}
                </AdminLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  const backLink = (
    <AdminLink href={back} className="mb-5 inline-flex min-w-0 items-center gap-2 rounded text-sm font-semibold text-ozora-turquoise hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow max-md:mb-0 max-md:min-h-11 max-md:gap-1.5 max-md:leading-tight">
      <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />{language === 'pt' ? 'Visão geral de eventos' : 'Events overview'}
    </AdminLink>
  );
  const mobileSections = (
    <details key={part} className="group relative shrink-0 rounded-xl border border-white/10 bg-ozora-navy md:hidden" onKeyDown={(event) => {
      if (event.key !== 'Escape' || !event.currentTarget.open) return;
      event.preventDefault();
      event.currentTarget.open = false;
      event.currentTarget.querySelector('summary')?.focus();
    }}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2.5 text-sm font-semibold text-ozora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow [&::-webkit-details-marker]:hidden">
        <PanelLeft size={17} className="shrink-0" aria-hidden="true" />
        <span><span className={compact ? 'sr-only' : 'block text-xs leading-tight'}>{sectionName}<span className="sr-only">: </span></span><span className="text-ozora-turquoise">{text[part]}</span></span>
        <ChevronDown size={16} className="ml-auto shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className={`absolute right-0 top-full z-20 mt-1 max-h-[60dvh] overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-ozora-navy p-3 shadow-xl ${compact ? 'w-48' : 'w-56'}`}>{navigation}</div>
    </details>
  );
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 max-md:pt-1 sm:px-7 lg:py-9">
      <div className="max-md:mb-2 max-md:flex max-md:items-center max-md:justify-between max-md:gap-2">{backLink}{mobileSections}</div>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6 max-md:mb-2 max-md:gap-2 max-md:pb-2">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold leading-tight text-ozora-cream max-md:break-words max-md:text-2xl max-md:leading-tight sm:text-4xl">
            {newDraft && language === 'pt' ? <><span className="md:hidden">{adminText(language, 'newEvent')}</span><span className="hidden md:inline">{title}</span></> : title}
          </h1>
          <p className={`mt-2 text-sm text-ozora-cream/70 max-md:mt-1 max-md:break-words ${newDraft ? 'max-md:hidden' : ''}`}>{[place, prettyDate(when, language)].filter((item) => item !== '').join(' · ')}</p>
          {promoted ? (
            <>
              <p className="mt-3 inline-flex rounded-full bg-ozora-turquoise/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-ozora-turquoise max-md:mt-1.5">{adminText(language, 'promotedSection')}</p>
              <p className="mt-3 max-w-2xl text-sm text-ozora-cream/70 max-md:mt-1.5">{adminText(language, 'promotedHelp')}</p>
            </>
          ) : status ? (
            <p className="mt-3 inline-flex rounded-full bg-ozora-yellow/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-ozora-yellow max-md:mt-1.5 max-md:px-2 max-md:py-0.5">{adminText(language, status)}</p>
          ) : null}
        </div>
        {actions}
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-5 lg:gap-8">
        <aside className="hidden rounded-2xl border border-white/10 bg-ozora-navy/70 p-3 md:block">
          <p className="mb-3 px-3 pt-1 text-sm font-bold text-ozora-cream">{sectionName}</p>
          {navigation}
        </aside>
        <div className="min-w-0" data-mobile-event-controls={!compact && part !== 'details' ? '' : undefined}>
          {!partySections && part === 'social' ? (
            <section className="rounded-2xl border border-white/10 bg-ozora-navy/50 p-4 sm:p-5">
              <h2 className="font-display text-xl font-bold text-ozora-cream">{text.social}</h2>
              <p className="mt-1 text-sm text-ozora-cream/75">{language === 'pt' ? 'Esta produção não está ligada a um evento com campanha.' : 'This production isn’t linked to an event with a campaign.'}</p>
              <AdminLink href="/social" className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-white/15 px-3 text-sm font-semibold text-ozora-turquoise">
                {language === 'pt' ? 'Abrir área Social' : 'Open Social workspace'}
              </AdminLink>
            </section>
          ) : children}
        </div>
      </div>
    </main>
  );
}
