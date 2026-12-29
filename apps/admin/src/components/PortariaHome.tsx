'use client';

import type { Locale } from 'tropical-nomads-shared';
import { eventWhenLabel } from '@web/admin/event-board';
import { useLanguage } from '@web/i18n/provider';
import { AdminLink } from './AdminLink';

export interface PortariaEventRow {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string;
  timezone?: string;
  place: string;
}

const labels: Record<Locale, { title: string; open: string; empty: string }> = {
  en: {
    title: 'Your events',
    open: 'Scan',
    empty: 'No events are assigned to you yet.',
  },
  pt: {
    title: 'Seus eventos',
    open: 'Validar',
    empty: 'Nenhum evento foi atribuído a você ainda.',
  },
};

export function PortariaHome({ events }: { events: readonly PortariaEventRow[] }) {
  const { language } = useLanguage();
  const text = labels[language];
  return (
    <main className="px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-display text-4xl font-bold text-ozora-cream">{text.title}</h1>
        {events.length === 0 ? <p className="mt-6 text-ozora-cream/70">{text.empty}</p> : null}
        <ul className="mt-8 flex flex-col gap-4">
          {events.map((event) => {
            const when = eventWhenLabel(
              {
                dateStart: event.dateStart,
                ...(event.dateEnd ? { dateEnd: event.dateEnd } : {}),
                ...(event.timezone ? { timezone: event.timezone } : {}),
              },
              language,
            );
            return (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-ozora-cream">{event.title}</h2>
                  {when !== '' ? <p className="mt-1 text-sm text-ozora-cream/75">{when}</p> : null}
                  {event.place !== '' ? <p className="text-sm text-ozora-cream/75">{event.place}</p> : null}
                </div>
                <AdminLink href={`/check-in?event=${encodeURIComponent(event.id)}`} className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">
                  {text.open}
                </AdminLink>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
