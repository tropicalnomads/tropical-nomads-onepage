'use client';

import { ArrowRight, CalendarRange, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { tourWindow, type Tour } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { tourDateRange } from '../bookings-format';
import { ToursTimeline } from './ToursTimeline';
import { AdminLink } from './AdminLink';

const copy = {
  en: { title: 'Tours', intro: 'Plan an artist’s travel window and follow each booking from first contact to confirmation.', create: 'New Tour', active: 'Current & upcoming', past: 'Past', search: 'Search by artist', empty: 'No tours yet', start: 'Choose an artist and their dates in Europe to start finding parties.', noMatches: 'No tours in this view.', open: 'Available', closed: 'Dates locked', month: 'Month estimate', dates: 'Exact dates', talking: 'contacted', booked: 'booked', manage: 'Open tour', deleted: 'Tour deleted.' },
  pt: { title: 'Tours', intro: 'Planeje as datas de viagem de cada artista e acompanhe os bookings do primeiro contato à confirmação.', create: 'Nova tour', active: 'Em andamento e futuras', past: 'Encerradas', search: 'Buscar por artista', empty: 'Nenhuma tour criada', start: 'Escolha o artista e as datas na Europa para começar a encontrar festas.', noMatches: 'Nenhuma tour nesta visualização.', open: 'Disponível', closed: 'Datas fechadas', month: 'Meses aproximados', dates: 'Datas exatas', talking: 'contatadas', booked: 'fechadas', manage: 'Abrir tour', deleted: 'Tour apagada.' },
};

const viewCopy = {
  en: { list: 'List', timeline: 'Timeline', view: 'Tour view', timelineHelp: 'All tour windows by year, including past tours. Scroll sideways to see every month.' },
  pt: { list: 'Lista', timeline: 'Linha do tempo', view: 'Visualização de tours', timelineHelp: 'Todas as tours por ano, incluindo as encerradas. Role para o lado para ver todos os meses.' },
};

interface TourRow {
  tour: Tour;
  artist: string;
  talking: number;
  booked: number;
}

export function ToursWorkspace({ rows, today, notice }: { rows: TourRow[]; today: string; notice?: string }) {
  const { language } = useLanguage();
  const t = copy[language];
  const views = viewCopy[language];
  const [past, setPast] = useState(false);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'list' | 'timeline'>('timeline');
  const active = rows.filter(({ tour }) => tourWindow(tour).endsOn >= today).length;
  const matches = rows.filter(({ artist }) => artist.toLowerCase().includes(query.trim().toLowerCase()));
  const visible = view === 'timeline' ? matches : matches.filter(({ tour }) => (tourWindow(tour).endsOn < today) === past)
    .sort((a, b) => (past ? -1 : 1) * tourWindow(a.tour).startsOn.localeCompare(tourWindow(b.tour).startsOn));

  return (
    <main className="bookings-page mx-auto max-w-6xl space-y-6 p-4 max-sm:space-y-3 sm:p-8">
      <header className="bookings-hero flex flex-wrap items-end justify-between gap-5 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/10 to-ozora-navy p-6 sm:p-8">
        <div>
          <div className="max-sm:flex max-sm:items-center max-sm:gap-2">
            <CalendarRange aria-hidden="true" className="mb-3 text-ozora-yellow max-sm:mb-0 max-sm:size-5" />
            <h1 className="font-display text-4xl font-bold text-ozora-cream">{t.title}</h1>
          </div>
          <p className="mt-2 max-w-xl text-sm text-ozora-cream/75">{t.intro}</p>
        </div>
        <AdminLink href="/bookings/tours/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ozora-yellow px-5 font-bold text-ozora-ink max-sm:justify-center max-sm:rounded-xl"><Plus size={18} aria-hidden="true" />{t.create}</AdminLink>
      </header>
      {notice === 'deleted' ? <p role="status" className="text-sm text-ozora-turquoise">{t.deleted}</p> : null}
      {rows.length === 0 ? (
        <section className="bookings-card rounded-3xl border border-dashed border-white/20 p-10 text-center">
          <h2 className="text-xl font-bold">{t.empty}</h2><p className="mt-2 text-sm text-ozora-cream/70">{t.start}</p>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 max-sm:grid max-sm:grid-cols-1 max-sm:gap-2">
            <div role="group" aria-label={views.view} className="bookings-actions flex gap-1 rounded-full border border-white/10 bg-black/20 p-1 [--bookings-actions:2] max-sm:rounded-2xl">
              {(['list', 'timeline'] as const).map((value) => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)} className={`min-h-10 rounded-full px-4 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow ${view === value ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/75 hover:bg-white/10'}`}>{views[value]}</button>)}
            </div>
            <label className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-white/15 px-3">
              <Search size={16} className="shrink-0" aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t.search} placeholder={t.search} className="min-w-0 bg-transparent text-sm max-sm:w-full" />
            </label>
          </div>
          {view === 'list' ? (
            <div className="bookings-actions flex flex-wrap gap-2 [--bookings-actions:2]">
              {[false, true].map((value) => <button key={String(value)} type="button" aria-pressed={past === value} onClick={() => setPast(value)} className={`min-h-11 rounded-full px-4 text-sm font-bold ${past === value ? 'bg-ozora-yellow text-ozora-ink' : 'bg-white/10'}`}>{value ? t.past : t.active} · {value ? rows.length - active : active}</button>)}
            </div>
          ) : <p className="text-sm text-ozora-cream/70">{views.timelineHelp}</p>}
          {visible.length === 0 ? <p className="rounded-2xl border border-white/10 p-5 text-sm text-ozora-cream/70">{t.noMatches}</p> : view === 'timeline' ? (
            <ToursTimeline rows={visible} language={language} labels={{ ...t, timeline: views.timeline }} />
          ) : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map(({ tour, artist, talking, booked }) => {
              const { startsOn, endsOn } = tourWindow(tour);
              return <li key={tour.id}>
                <AdminLink href={`/bookings/tours/${tour.id}`} className="bookings-card block h-full rounded-2xl border border-white/10 bg-ozora-navy/60 p-5 hover:border-ozora-yellow/60">
                  <div className="flex flex-wrap justify-between gap-2"><h2 className="min-w-0 text-xl font-bold max-sm:text-lg">{artist}</h2><span className={`text-xs font-semibold ${tour.availability === 'closed' ? 'text-ozora-yellow' : 'text-ozora-turquoise'}`}>{t[tour.availability]}</span></div>
                  <p className="mt-2 text-sm">{tourDateRange(startsOn, endsOn, tour.precision, language)}</p>
                  <p className="text-xs text-ozora-cream/65">{t[tour.precision]}</p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm"><span>{talking} {t.talking} · {booked} {t.booked}</span><span className="inline-flex items-center gap-1 text-ozora-yellow">{t.manage}<ArrowRight size={14} aria-hidden="true" /></span></div>
                </AdminLink>
              </li>;
            })}
          </ul>}
        </>
      )}
    </main>
  );
}
