'use client';

import { ArrowDownRight, ArrowUpRight, CalendarDays, MapPin, Plus, Search, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { foldName, type Locale } from 'tropical-nomads-shared';
import type { RosterGig } from '../bookings-gigs';
import { tourDateRange } from '../bookings-format';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    kicker: 'Bookings / Overview', title: 'Gig agenda', intro: 'See where your roster and tour partners are playing, from published lineups to confirmed bookings.',
    tours: 'View tours', newTour: 'New tour', upcoming: 'Upcoming', history: 'Past', all: 'All gigs', upcomingTotal: 'Upcoming gigs',
    playing: 'Artists with upcoming gigs', places: 'Countries with upcoming gigs', agenda: 'Confirmed gigs', roster: 'View roster',
    artist: 'Artist', allArtists: 'All artists', country: 'Country', allCountries: 'All countries', year: 'Year', allYears: 'All years',
    search: 'Search event, artist or city', reset: 'Clear filters', empty: 'No gigs in this view',
    emptyHelp: 'Try other filters or switch to All gigs. Confirmed bookings and published lineups appear here automatically.',
    lineup: 'Published lineup', booked: 'Confirmed booking', both: 'Lineup + booking', today: 'Today',
    gig: 'gig', gigs: 'gigs', period: 'Gig period', playingShort: 'Artists', placesShort: 'Countries',
  },
  pt: {
    kicker: 'Bookings / Visão geral', title: 'Agenda de gigs', intro: 'Veja onde o roster e os artistas parceiros vão tocar, dos line-ups publicados aos bookings fechados.',
    tours: 'Ver tours', newTour: 'Nova tour', upcoming: 'Próximas', history: 'Histórico', all: 'Todas', upcomingTotal: 'Próximas gigs',
    playing: 'Artistas com próximas gigs', places: 'Países com próximas gigs', agenda: 'Gigs confirmadas', roster: 'Ver roster',
    artist: 'Artista', allArtists: 'Todos os artistas', country: 'País', allCountries: 'Todos os países', year: 'Ano', allYears: 'Todos os anos',
    search: 'Buscar festa, artista ou cidade', reset: 'Limpar filtros', empty: 'Nenhuma gig nesta visão',
    emptyHelp: 'Experimente outros filtros ou abra Todas. Bookings fechados e line-ups publicados entram na agenda automaticamente.',
    lineup: 'Line-up publicado', booked: 'Booking confirmado', both: 'Line-up + booking', today: 'Hoje',
    gig: 'gig', gigs: 'gigs', period: 'Período das gigs', playingShort: 'Artistas', placesShort: 'Países',
  },
} as const;

const periods = ['upcoming', 'history', 'all'] as const;
const fieldClass = 'min-h-11 w-full rounded-xl border border-white/15 bg-ozora-navy px-3 text-sm text-ozora-cream';
const dateLabel = (iso: string, language: Locale, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language === 'pt' ? 'pt-BR' : 'en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

export function GigsOverview({ gigs, today, initialYear, initialArtist }: { gigs: readonly RosterGig[]; today: string; initialYear?: string; initialArtist?: string }) {
  const { language } = useLanguage();
  const t = copy[language];
  const [period, setPeriod] = useState<(typeof periods)[number]>(initialYear || initialArtist ? 'all' : 'upcoming');
  const [artistId, setArtist] = useState(initialArtist ?? '');
  const [country, setCountry] = useState('');
  const [year, setYear] = useState(initialYear ?? '');
  const [search, setSearch] = useState('');
  const upcoming = gigs.filter((gig) => gig.endsOn >= today);
  const counts = { upcoming: upcoming.length, history: gigs.length - upcoming.length, all: gigs.length };
  const artists = [...new Map(gigs.flatMap((gig) => gig.artists.map((artist) => [artist.id, artist] as const))).values()]
    .sort((left, right) => left.name.localeCompare(right.name));
  const countries = [...new Set(gigs.map((gig) => gig.country).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const years = [...new Set([...gigs.flatMap((gig) => {
    const start = Number(gig.startsOn.slice(0, 4));
    const end = Number(gig.endsOn.slice(0, 4));
    return Array.from({ length: end - start + 1 }, (_, index) => String(start + index));
  }), ...(initialYear ? [initialYear] : [])])].sort().reverse();
  const query = foldName(search);
  const visible = gigs.filter((gig) =>
    (period === 'all' || (gig.endsOn >= today) === (period === 'upcoming')) &&
    (!artistId || gig.artists.some((artist) => artist.id === artistId)) &&
    (!country || gig.country === country) &&
    (!year || (gig.startsOn <= `${year}-12-31` && gig.endsOn >= `${year}-01-01`)) &&
    (!query || foldName([gig.title, gig.city, gig.country, ...gig.artists.map((artist) => artist.name)].join(' ')).includes(query)),
  );
  const groups = new Map<string, RosterGig[]>();
  const ordered = period === 'upcoming' ? visible : [...visible].reverse();
  for (const gig of ordered) {
    const month = (year && gig.startsOn < `${year}-01-01` ? `${year}-01` : gig.startsOn.slice(0, 7));
    const group = groups.get(month) ?? [];
    group.push(gig);
    groups.set(month, group);
  }
  const filtered = Boolean(artistId || country || year || search);
  function clearFilters() {
    setArtist('');
    setCountry('');
    setYear('');
    setSearch('');
  }

  return (
    <main className="bookings-page mx-auto w-full max-w-6xl space-y-6 px-4 py-6 max-sm:space-y-3 md:px-8">
      <header className="bookings-hero flex flex-wrap items-end justify-between gap-5 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/15 via-ozora-navy/70 to-ozora-navy p-6 sm:p-8">
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ozora-turquoise max-sm:mb-1">{t.kicker}</p>
          <h1 className="font-display text-4xl font-bold text-ozora-cream md:text-5xl">{t.title}</h1>
          <p className="mt-2 max-w-xl text-sm text-ozora-cream/75">{t.intro}</p>
        </div>
        <div className="bookings-actions flex flex-wrap gap-2 [--bookings-actions:2]">
          <AdminLink href="/bookings/tours" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-bold hover:bg-white/10">{t.tours}<ArrowUpRight size={16} aria-hidden="true" /></AdminLink>
          <AdminLink href="/bookings/tours/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink"><Plus size={16} aria-hidden="true" />{t.newTour}</AdminLink>
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-3 max-sm:gap-1.5">
        {[
          { icon: CalendarDays, label: t.upcomingTotal, short: t.upcomingTotal, value: upcoming.length },
          { icon: UsersRound, label: t.playing, short: t.playingShort, value: new Set(upcoming.flatMap((gig) => gig.artists.map((a) => a.id))).size },
          { icon: MapPin, label: t.places, short: t.placesShort, value: new Set(upcoming.map((gig) => gig.country).filter(Boolean)).size },
        ].map(({ icon: Icon, label, short, value }) => (
          <div key={label} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-ozora-navy/70 p-4 max-sm:items-start max-sm:rounded-xl max-sm:p-2">
            <Icon className="size-10 shrink-0 rounded-xl bg-ozora-turquoise/10 p-2.5 text-ozora-turquoise max-sm:hidden" aria-hidden="true" />
            <div className="flex flex-col-reverse"><dt className="text-sm text-ozora-cream/75 max-sm:text-xs max-sm:leading-tight"><span className="max-sm:sr-only">{label}</span><span className="sm:hidden" aria-hidden="true">{short}</span></dt><dd className="text-2xl font-bold tabular-nums max-sm:text-xl">{value}</dd></div>
          </div>
        ))}
      </dl>

      <section aria-labelledby="gig-agenda" className="bookings-card rounded-3xl border border-white/10 bg-ozora-navy/60 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0">
          <h2 id="gig-agenda" className="font-display text-2xl font-bold max-sm:text-lg">{t.agenda}</h2>
          <AdminLink href="/bookings/artists" className="inline-flex items-center gap-1 py-2 text-sm font-semibold text-ozora-turquoise hover:underline">{t.roster}<ArrowUpRight size={16} aria-hidden="true" /></AdminLink>
        </div>
        <div role="group" aria-label={t.period} className="bookings-actions mt-4 flex flex-wrap gap-2 [--bookings-actions:3] max-sm:mt-1">
          {periods.map((item) => <button key={item} type="button" aria-pressed={period === item} onClick={() => setPeriod(item)}
            className={`min-h-10 rounded-full px-3 text-sm font-bold ${period === item ? 'bg-ozora-turquoise text-ozora-ink' : 'bg-white/5 hover:bg-white/10'}`}>
            <span>{t[item]} <span className="ml-1 tabular-nums opacity-75 max-sm:ml-0">{counts[item]}</span></span>
          </button>)}
        </div>
        <div className="mt-4 grid gap-2.5 max-sm:mt-2 max-sm:grid-cols-2 max-sm:gap-1.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_.7fr]">
          <label className="relative max-sm:col-span-full">
            <span className="sr-only">{t.search}</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-ozora-cream/60" aria-hidden="true" />
            <input type="search" className={`${fieldClass} pl-9`} placeholder={t.search} value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <NativeSelect aria-label={t.artist} className={`${fieldClass} max-sm:col-span-full`} value={artistId} onChange={(event) => setArtist(event.target.value)}>
            <option value="">{t.allArtists}</option>{artists.map((artist) => <option value={artist.id} key={artist.id}>{artist.name}</option>)}
          </NativeSelect>
          <NativeSelect aria-label={t.country} className={fieldClass} value={country} onChange={(event) => setCountry(event.target.value)}>
            <option value="">{t.allCountries}</option>{countries.map((item) => <option value={item} key={item}>{item}</option>)}
          </NativeSelect>
          <NativeSelect aria-label={t.year} className={fieldClass} value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="">{t.allYears}</option>{years.map((item) => <option value={item} key={item}>{item}</option>)}
          </NativeSelect>
        </div>
        <div className="mt-3 flex min-h-8 flex-wrap items-center gap-x-4 text-sm text-ozora-cream/70">
          <p role="status">{visible.length} {visible.length === 1 ? t.gig : t.gigs}</p>
          {filtered && <button type="button" onClick={clearFilters} className="py-2 font-semibold text-ozora-turquoise hover:underline">{t.reset}</button>}
        </div>
        {groups.size ? <div className="mt-4 space-y-6">
          {[...groups].map(([month, group]) => <section key={month} className="space-y-2">
            <h3 className="font-display text-lg font-bold capitalize">{dateLabel(`${month}-01`, language, { month: 'long', year: 'numeric' })}</h3>
            <ul className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10">
              {group.map((gig) => <GigRow key={gig.id} gig={gig} today={today} language={language} />)}
            </ul>
          </section>)}
        </div> : <div className="mt-4 rounded-2xl border border-dashed border-white/20 p-6 text-center">
          <CalendarDays className="mx-auto mb-2 text-ozora-turquoise" aria-hidden="true" />
          <p className="font-bold">{t.empty}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ozora-cream/70">{t.emptyHelp}</p>
          {period !== 'all' && gigs.length > 0 && <button type="button" onClick={() => { clearFilters(); setPeriod('all'); }}
            className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-ozora-turquoise hover:underline">{t.all}<ArrowDownRight size={16} aria-hidden="true" /></button>}
        </div>}
      </section>
    </main>
  );
}

function GigRow({ gig, today, language }: { gig: RosterGig; today: string; language: Locale }) {
  const t = copy[language];
  const hasLineup = gig.artists.some((artist) => artist.onLineup);
  const hasBooking = gig.artists.some((artist) => artist.booked);
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-white/[0.025] p-3 sm:gap-4 sm:p-4">
      <div aria-hidden="true" className="min-w-14 rounded-xl bg-ozora-turquoise/10 px-2 py-1.5 text-center text-ozora-turquoise">
        <span className="block text-xl font-bold tabular-nums">{gig.startsOn.slice(8, 10)}</span>
        <span className="block text-[11px] font-bold uppercase">{dateLabel(gig.startsOn, language, { month: 'short' })}</span>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <AdminLink href={gig.href} className="inline-flex min-w-0 items-center gap-1.5 font-bold hover:text-ozora-turquoise hover:underline">
            <span className="min-w-0">{gig.title}</span><ArrowUpRight size={16} className="shrink-0" aria-hidden="true" />
          </AdminLink>
          <span className="text-xs font-semibold text-ozora-cream/65">{hasLineup && hasBooking ? t.both : hasLineup ? t.lineup : t.booked}</span>
        </div>
        <p className="mt-1 text-xs text-ozora-cream/75">
          {tourDateRange(gig.startsOn, gig.endsOn, 'dates', language)}
          {[gig.city, gig.country].some(Boolean) ? ` · ${[gig.city, gig.country].filter(Boolean).join(', ')}` : ''}
          {gig.startsOn <= today && today <= gig.endsOn ? ` · ${t.today}` : ''}
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5">{gig.artists.map((artist) => (
          <li key={artist.id} className="min-w-0"><AdminLink href={`/bookings/artists/${encodeURIComponent(artist.id)}`} className="inline-block rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-ozora-turquoise/20 max-sm:rounded-lg">{artist.name}</AdminLink></li>
        ))}</ul>
      </div>
    </li>
  );
}
