'use client';

import { barSpan, boardArtists, tourWindow, type BoardArtist, type BookingsDesk, type Locale, type SceneParty, type Tour } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { monthNames, shortRange } from '../bookings-format';

const copy = {
  en: {
    title: 'Who is in Europe',
    body: 'See when your artists are in Europe. Open a date window to work on its bookings.',
    newTour: 'New tour',
    manage: 'View Tours',
    noDates: 'No tour dates in this year yet.',
    coming: 'Coming up',
    earlier: 'Earlier this year',
    undated: 'No dates yet',
    closed: 'Dates locked',
    month: 'Month only',
    open: 'Available',
    booked: 'Booked',
    empty: 'No artists on the roster yet.',
    conflict: 'This board changed while you were editing. Look again and retry.',
    invalid: 'That could not be saved. Check the dates and try again.',
    saved: 'Saved.',
  },
  pt: {
    title: 'Quem está na Europa',
    body: 'Veja quando seus artistas estão na Europa. Abra uma janela para trabalhar os bookings daquela tour.',
    newTour: 'Nova tour',
    manage: 'Ver tours',
    noDates: 'Ainda não há datas de tour neste ano.',
    coming: 'Próximos',
    earlier: 'Já passou neste ano',
    undated: 'Sem data ainda',
    closed: 'Datas fechadas',
    month: 'Só o mês',
    open: 'Crew disponível',
    booked: 'Festa fechada',
    empty: 'Ainda não há artistas no roster.',
    conflict: 'O quadro mudou enquanto você editava. Confira e tente de novo.',
    invalid: 'Não foi possível salvar. Confira as datas e tente de novo.',
    saved: 'Salvo.',
  },
} as const;

export function EuropeBoard({
  scene,
  artists,
  year,
  today,
  notice,
}: {
  scene: { desk: BookingsDesk; parties: readonly SceneParty[] };
  artists: readonly BoardArtist[];
  year: number;
  today: string;
  notice?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const board = boardArtists(artists, scene.desk.tours, today, year);
  const months = monthNames(language);
  const years = [year - 1, year, year + 1];
  const rows = [...board.coming, ...board.earlier].filter((row) => row.tours.length > 0);
  const visibleIds = new Set(rows.map(({ artist }) => artist.id));
  const withoutDates = artists.filter((artist) => !visibleIds.has(artist.id));
  return (
    <main className="px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/10 to-ozora-navy p-6 sm:p-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-ozora-cream md:text-4xl">{text.title}</h1>
          <p className="mt-2 max-w-xl text-sm text-ozora-cream/70">{text.body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a href="/bookings/tours" className="rounded-full border border-white/20 px-4 py-2 text-sm font-bold">{text.manage}</a>
          <a href="/bookings/tours/new" className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.newTour}</a>
        </div>
      </div>
      <Notice notice={notice} text={text} />
      <ul className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-ozora-cream/80">
        <li className="flex items-center gap-2"><span className="h-3 w-8 rounded-full bg-ozora-yellow" />{text.closed}</li>
        <li className="flex items-center gap-2"><span className="h-3 w-8 rounded-full bg-ozora-turquoise" />{text.open}</li>
        <li className="flex items-center gap-2"><span className="h-3 w-8 rounded-full bg-ozora-yellow" style={{ backgroundImage: 'repeating-linear-gradient(-45deg, transparent, transparent 3px, rgba(0,0,0,0.28) 3px, rgba(0,0,0,0.28) 6px)' }} />{text.month}</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-ozora-cream" />{text.booked}</li>
      </ul>
      <div className="mt-4 flex gap-2">
        {years.map((item) => (
          <a key={item} href={`/bookings?year=${item}`} aria-current={item === year ? 'page' : undefined} className={`rounded-full px-3 py-1 text-sm font-bold ${item === year ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/70 hover:bg-white/10'}`}>{item}</a>
        ))}
      </div>
      {rows.length === 0 ? <p className="mt-4 rounded-2xl border border-dashed border-white/20 p-5 text-sm text-ozora-cream/70">{artists.length ? text.noDates : text.empty}</p> : (
        <>
        <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10 sm:hidden">
          {rows.map(({ artist, tours }) => <li key={artist.id} className="space-y-2 p-4">
            <a href={`/bookings/artists/${artist.id}`} className="font-bold">{artist.name}</a>
            <div className="flex flex-wrap gap-2">{tours.map((tour) => {
              const { startsOn, endsOn } = tourWindow(tour);
              return <a key={tour.id} href={`/bookings/tours/${tour.id}`} className="rounded-full bg-white/10 px-3 py-2 text-xs">{shortRange(startsOn, endsOn, language)} · {tour.precision === 'month' ? text.month : text[tour.availability]}</a>;
            })}</div>
          </li>)}
        </ul>
        <div className="mt-4 hidden overflow-x-auto rounded-3xl border border-white/10 bg-ozora-navy/40 sm:block">
          <div className="min-w-[72rem]">
                <div className="grid grid-cols-[16rem_minmax(0,1fr)] border-b border-white/10">
                  <div />
                  <div className="relative grid grid-cols-12 px-2 py-2 text-[11px] font-semibold uppercase text-ozora-cream/45">
                    {months.map((month, index) => <span key={index}>{month}</span>)}
                  </div>
                  {rows.map((row) => (
                    <div key={row.artist.id} className="contents">
                      <a href={`/bookings/artists/${row.artist.id}`} className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-2 hover:bg-white/5">
                        <span className="truncate font-semibold text-ozora-cream">{row.artist.name}</span>
                        <span className="shrink-0 text-xs text-ozora-cream/55">{row.tours.length}</span>
                      </a>
                      <Timeline tours={row.tours} scene={scene} year={year} today={today} language={language} />
                    </div>
                  ))}
                </div>
          </div>
        </div>
        </>
      )}
      {withoutDates.length > 0 && <details className="mt-4 rounded-2xl border border-white/10 p-4">
        <summary className="cursor-pointer text-sm font-semibold">{text.undated} · {withoutDates.length}</summary>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{withoutDates.map((artist) => <li key={artist.id}><a className="block rounded-xl bg-white/5 px-3 py-2 text-sm hover:bg-white/10" href={`/bookings/artists/${artist.id}`}>{artist.name}</a></li>)}</ul>
      </details>}
    </main>
  );
}

function Timeline({ tours, scene, year, today, language }: { tours: readonly Tour[]; scene: { desk: BookingsDesk; parties: readonly SceneParty[] }; year: number; today: string; language: Locale }) {
  const todaySpan = barSpan(today, today, year);
  const booked = scene.desk.pitches.filter((pitch) => pitch.status === 'booked' && tours.some((tour) => tour.id === pitch.tourId));
  return (
    <div className="relative border-t border-white/10" style={{ minHeight: Math.max(40, tours.length * 28 + 8) }}>
      <div className="absolute inset-0 grid grid-cols-12">{Array.from({ length: 12 }, (_, index) => <span key={index} className="border-l border-white/5" />)}</div>
      {todaySpan ? <span className="absolute inset-y-0 w-px bg-ozora-coral" style={{ left: `${todaySpan.left}%` }} /> : null}
      {tours.map((tour, index) => {
        const window = tourWindow(tour);
        const span = barSpan(window.startsOn, window.endsOn, year);
        if (!span) {
          return null;
        }
        return (
          <a
            key={tour.id}
            href={`/bookings/tours/${tour.id}`}
            className={`absolute flex h-6 items-center overflow-hidden rounded-full px-2 text-[11px] font-bold text-ozora-ink ${tour.availability === 'open' ? 'bg-ozora-turquoise' : 'bg-ozora-yellow'}`}
            style={{
              left: `${span.left}%`,
              width: `${Math.max(span.width, 1.4)}%`,
              top: 6 + index * 28,
              backgroundImage: tour.precision === 'month' ? 'repeating-linear-gradient(-45deg, transparent, transparent 3px, rgba(0,0,0,0.28) 3px, rgba(0,0,0,0.28) 6px)' : undefined,
            }}
          >
            <span className="truncate">{shortRange(window.startsOn, window.endsOn, language)}</span>
          </a>
        );
      })}
      {booked.map((pitch) => {
        const party = scene.parties.find((item) => item.id === pitch.scenePartyId);
        if (!party) {
          return null;
        }
        const span = barSpan(party.startsOn, party.startsOn, year);
        if (!span) {
          return null;
        }
        return <a key={pitch.id} href={`/bookings/parties/${party.id}`} title={party.title} className="absolute top-1 size-3 rounded-sm bg-ozora-cream" style={{ left: `${span.left}%` }} />;
      })}
    </div>
  );
}

function Notice({ notice, text }: { notice?: string; text: (typeof copy)[Locale] }) {
  if (notice === 'conflict' || notice === 'invalid') {
    return <p role="alert" className="mt-4 text-sm text-ozora-coral">{text[notice]}</p>;
  }
  if (notice === 'saved') {
    return <p role="status" className="mt-4 text-sm text-ozora-turquoise">{text.saved}</p>;
  }
  return null;
}
