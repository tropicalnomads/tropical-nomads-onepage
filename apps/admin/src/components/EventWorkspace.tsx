'use client';

import type { ReactNode } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { type EventPart } from '../event-parts';

export type { EventPart };

const labels: Record<Locale, Record<EventPart | 'event' | 'tickets' | 'money' | 'logistics', string>> = {
  en: {
    dashboard: 'Dashboard',
    event: 'Event',
    details: 'Details',
    lineup: 'Lineup',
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
    event: 'Festa',
    details: 'Detalhes',
    lineup: 'Lineup',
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
  { id: 'event', parts: ['details', 'lineup'] },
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
  status,
  children,
}: {
  part: EventPart;
  base: string;
  title: string;
  when: string;
  place: string;
  partySections: boolean;
  status?: string;
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const href = (next: EventPart) => `${base}?part=${next}`;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row md:px-8">
      <aside className="md:w-52 md:shrink-0">
        <nav aria-label={title}>
          <div className="flex gap-2 overflow-x-auto md:hidden">
            {groups.map((group) => {
              const visible = group.parts.filter((item) => partySections || !['offers', 'sales', 'lists', 'door', 'details'].includes(item));
              const first = visible[0];
              const open = group.parts.includes(part);
              const className = `block min-w-fit rounded-2xl px-3 py-2 text-sm font-bold ${open ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/80 hover:bg-white/10'}`;
              if (!first) {
                return (
                  <span key={group.id} className={className}>
                    {text[group.id]}
                  </span>
                );
              }
              return (
                <a
                  key={group.id}
                  href={href(open ? part : first)}
                  aria-current={open ? 'page' : undefined}
                  className={className}
                >
                  {text[group.id]}
                </a>
              );
            })}
          </div>
          {groups.map((group) => {
            const visible = group.parts.filter((item) => partySections || !['offers', 'sales', 'lists', 'door', 'details'].includes(item));
            const open = group.parts.includes(part);
            if (!open || group.parts.length === 1 || visible.length === 0) {
              return null;
            }
            return (
              <ul key={group.id} className="mt-2 flex gap-1 overflow-x-auto md:hidden">
                {visible.map((item) => (
                  <li key={item} className="min-w-fit">
                    <a
                      href={href(item)}
                      aria-current={part === item ? 'page' : undefined}
                      className={`block rounded-xl px-3 py-1.5 text-sm font-bold ${part === item ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/75 hover:bg-white/10'}`}
                    >
                      {text[item]}
                    </a>
                  </li>
                ))}
              </ul>
            );
          })}
          <div className="hidden flex-col gap-2 md:flex">
            {groups.map((group) => {
              const visible = group.parts.filter((item) => partySections || !['offers', 'sales', 'lists', 'door', 'details'].includes(item));
              const first = visible[0];
              return (
                <div key={group.id}>
                  {group.parts.length === 1 && first ? (
                    <a
                      href={href(first)}
                      aria-current={part === first ? 'page' : undefined}
                      className={`block rounded-2xl px-3 py-2 text-sm font-bold ${part === first ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/80 hover:bg-white/10'}`}
                    >
                      {text[group.id]}
                    </a>
                  ) : (
                    <div>
                      <p className="px-3 pt-2 text-xs font-bold uppercase tracking-wide text-ozora-cream/45">{text[group.id]}</p>
                      {visible.length > 0 ? (
                        <ul className="mt-1 flex flex-col gap-1">
                          {visible.map((item) => (
                            <li key={item}>
                              <a
                                href={href(item)}
                                aria-current={part === item ? 'page' : undefined}
                                className={`block rounded-xl px-3 py-1.5 text-sm font-bold ${part === item ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/75 hover:bg-white/10'}`}
                              >
                                {text[item]}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="mb-6">
          <h1 className="font-display text-4xl font-bold leading-tight text-ozora-yellow">{title}</h1>
          <p className="mt-2 text-sm text-ozora-cream/70">{[place, prettyDate(when, language)].filter((item) => item !== '').join(' · ')}</p>
          {status ? (
            <p className="mt-3 inline-flex rounded-full bg-ozora-yellow/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-ozora-yellow">{status}</p>
          ) : null}
        </header>
        {children}
      </div>
    </div>
  );
}
