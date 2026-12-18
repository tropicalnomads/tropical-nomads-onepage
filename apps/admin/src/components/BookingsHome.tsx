'use client';

import { Users } from 'lucide-react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';

const labels: Record<
  Locale,
  {
    title: string;
    body: string;
    emptyTitle: string;
    emptyBody: string;
    notes: readonly { title: string; body: string }[];
  }
> = {
  en: {
    title: 'Bookings',
    body: 'A dedicated workspace for artist bookings.',
    emptyTitle: 'Booking management is coming later',
    emptyBody: 'Artist requests, date holds, and confirmations will appear here once bookings are available.',
    notes: [
      { title: 'Requests', body: 'Who we want, or who asked us.' },
      { title: 'Holds', body: 'A date kept while we decide.' },
      { title: 'Confirmed', body: 'The artist is booked.' },
    ],
  },
  pt: {
    title: 'Bookings',
    body: 'Uma área dedicada às reservas de artistas.',
    emptyTitle: 'O gerenciamento de bookings vem depois',
    emptyBody: 'Pedidos, reservas de datas e confirmações aparecem aqui quando a área estiver disponível.',
    notes: [
      { title: 'Pedidos', body: 'Quem queremos, ou quem nos procurou.' },
      { title: 'Reservas', body: 'Uma data guardada enquanto decidimos.' },
      { title: 'Confirmados', body: 'O artista está fechado.' },
    ],
  },
};

export function BookingsHome() {
  const { language } = useLanguage();
  const text = labels[language];
  return (
    <main className="px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-stretch gap-6">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-ozora-cream md:text-5xl">{text.title}</h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-ozora-cream/70">{text.body}</p>
          </div>
          <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-ozora-yellow/30 bg-ozora-yellow/[0.04] px-6 py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ozora-yellow/15 text-ozora-yellow">
              <Users size={26} aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-bold text-ozora-cream">{text.emptyTitle}</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ozora-cream/60">{text.emptyBody}</p>
          </div>
        </div>
        <ul className="mt-6 grid gap-3 md:grid-cols-3">
          {text.notes.map((note) => (
            <li key={note.title} className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4">
              <h2 className="text-sm font-bold text-ozora-cream">{note.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ozora-cream/55">{note.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
