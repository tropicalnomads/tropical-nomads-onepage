'use client';

import { ArrowRight, CalendarPlus, Plus, Search, UsersRound } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArtistEditor } from '@web/components/admin/ArtistEditor';
import { displayedCountryFlag } from '@web/artists/flag';
import type { ArtistProfile } from '@web/artists/profile';
import { useLanguage } from '@web/i18n/provider';
import { CountryMark } from '@web/components/ui/CountryMark';
import { foldName, tourWindow, type Tour } from 'tropical-nomads-shared';
import { artistGroupLabels, artistGroups, type ArtistGroup } from '../artist-groups';
import { tourDateRange } from '../bookings-format';
import { ArtistAvatar } from './ArtistAvatar';
import { AdminLink } from './AdminLink';
import { PendingIcon } from './AdminPending';

const copy = {
  en: {
    title: 'Artists',
    intro: 'One artist catalog for event lineups, profiles and touring.',
    filter: 'Filter artists',
    search: 'Search by artist, country or genre',
    add: 'Add artist',
    empty: 'No artists match that search.',
    noGenres: 'No genres',
    profile: 'Open profile', planning: 'Booking details', newTour: 'New tour', nextTour: 'Next tour',
    network: 'Roster & partners', all: 'Full catalog', events: 'Events view', bookings: 'Bookings view', showAll: 'Search the full catalog',
    groupIntro: {
      roster: 'Artists represented by Tropical Nomads.',
      partner: 'Independent artists we work with on tours and shows.',
      guest: 'Other artists from the shared event catalog. You can plan a tour for any of them.',
    },
  },
  pt: {
    title: 'Artistas',
    intro: 'Um só catálogo de artistas para line-ups, perfis e planejamento de tours.',
    filter: 'Filtrar artistas',
    search: 'Buscar por artista, país ou estilo',
    add: 'Adicionar artista',
    empty: 'Nenhum artista encontrado.',
    noGenres: 'Sem estilos',
    profile: 'Abrir perfil', planning: 'Ver bookings', newTour: 'Nova tour', nextTour: 'Próxima tour',
    network: 'Roster e parceiros', all: 'Catálogo completo', events: 'Visão de Events', bookings: 'Visão de Bookings', showAll: 'Buscar no catálogo completo',
    groupIntro: {
      roster: 'Artistas representados pela Tropical Nomads.',
      partner: 'Artistas independentes com quem trabalhamos em tours e shows.',
      guest: 'Outros artistas do catálogo de eventos. Você também pode planejar tours para eles.',
    },
  },
};

type DirectoryArtist = ArtistProfile & { group: ArtistGroup; nextTour?: Tour };
type Filter = 'network' | 'roster' | 'partner' | 'all';
const filters: readonly Filter[] = ['network', 'roster', 'partner', 'all'];
const mobileFocus = 'max-sm:focus-visible:outline max-sm:focus-visible:outline-2 max-sm:focus-visible:outline-offset-2 max-sm:focus-visible:outline-ozora-yellow';
const mobileHeroAction = `max-sm:justify-center max-sm:gap-1.5 max-sm:rounded-xl max-sm:px-2 max-sm:text-center max-sm:text-xs ${mobileFocus}`;

export function ArtistDirectory({ artists, workspace, startCreating = false, initialName = '' }: {
  artists: readonly DirectoryArtist[]; workspace: 'events' | 'bookings'; startCreating?: boolean; initialName?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>(workspace === 'bookings' ? 'network' : 'all');
  const [creating, setCreating] = useState(startCreating);
  const [openingArtist, startOpeningArtist] = useTransition();
  const events = workspace === 'events';
  const groupLabels = artistGroupLabels[language];
  const tabs = { network: text.network, roster: groupLabels.roster, partner: groupLabels.partner, all: text.all };
  const counts = { network: 0, roster: 0, partner: 0, all: artists.length };
  for (const artist of artists) {
    if (artist.group === 'guest') continue;
    counts.network++;
    counts[artist.group]++;
  }
  const folded = foldName(query);
  const visible = artists
    .filter((artist) => (filter === 'all' || artist.group === filter || (filter === 'network' && artist.group !== 'guest'))
      && foldName(`${artist.name} ${artist.country} ${artist.genres.join(' ')}`).includes(folded))
    .sort((left, right) => left.name.localeCompare(right.name));
  const draft: ArtistProfile | undefined = creating ? { id: '', name: initialName, country: '', genres: [], bio: '', soundcloud: '', instagram: '', website: '' } : undefined;
  return (
    <main className={`mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 ${events ? 'max-sm:gap-3.5 max-sm:px-3 max-sm:py-3' : ''}`}>
      <header className={`flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/15 to-ozora-navy p-6 sm:p-8 ${events ? 'max-sm:grid max-sm:grid-cols-1 max-sm:gap-2.5 max-sm:rounded-2xl max-sm:p-3' : ''}`}>
        <div>
          <div className={events ? 'max-sm:flex max-sm:items-center max-sm:gap-2' : undefined}>
            <UsersRound size={23} className={`mb-3 text-ozora-turquoise ${events ? 'max-sm:mb-0 max-sm:size-5' : ''}`} aria-hidden="true" />
            <h1 className={`font-display text-4xl font-bold text-ozora-cream ${events ? 'max-sm:text-2xl' : ''}`}>{text.title}</h1>
          </div>
          <p className={`mt-2 text-sm text-ozora-cream/75 ${events ? 'max-sm:mt-0.5 max-sm:leading-snug' : ''}`}>{text.intro}</p>
        </div>
        <div className={`flex flex-wrap gap-2 ${events ? 'max-sm:grid max-sm:grid-cols-2' : ''}`}>
          <AdminLink href={events ? '/bookings/artists' : '/admin/artists'} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-bold hover:bg-white/10 ${events ? mobileHeroAction : ''}`}>
            {events ? text.bookings : text.events}<ArrowRight size={16} aria-hidden="true" className={events ? 'max-sm:shrink-0' : undefined} />
          </AdminLink>
          <button type="button" disabled={openingArtist} onClick={() => setCreating(true)} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink disabled:opacity-70 ${events ? mobileHeroAction : ''}`}>
            <PendingIcon pending={openingArtist} label={language === 'pt' ? 'A abrir perfil…' : 'Opening profile…'}><Plus size={16} aria-hidden="true" className={events ? 'max-sm:shrink-0' : undefined} /></PendingIcon>{text.add}
          </button>
        </div>
      </header>
      <div className={`flex flex-wrap items-center gap-3 ${events ? 'max-sm:grid max-sm:grid-cols-1 max-sm:gap-2' : ''}`}>
        <div role={events ? 'group' : undefined} aria-label={events ? text.filter : undefined} className={`flex flex-wrap gap-2 ${events ? 'max-sm:grid max-sm:grid-cols-2 max-sm:gap-1.5' : ''}`}>
          {filters.map((tab) => <button key={tab} type="button" aria-pressed={tab === filter} onClick={() => setFilter(tab)}
            className={`min-h-10 rounded-full px-3 text-sm font-semibold ${filter === tab ? 'bg-ozora-turquoise text-ozora-ink' : 'bg-white/5 hover:bg-white/10'} ${events ? `max-sm:flex max-sm:min-h-11 max-sm:items-center max-sm:justify-between max-sm:gap-1.5 max-sm:rounded-xl max-sm:px-2.5 max-sm:text-left max-sm:text-xs ${mobileFocus}` : ''}`}>
            <span>{tabs[tab]}</span>{' '}<span className={`ml-1 tabular-nums opacity-75 ${events ? `max-sm:ml-0 max-sm:rounded-full max-sm:px-1.5 max-sm:font-bold max-sm:opacity-100 ${filter === tab ? 'max-sm:bg-ozora-ink/10' : 'max-sm:bg-white/10'}` : ''}`}>{counts[tab]}</span>
          </button>)}
        </div>
        <label className={`flex min-h-11 min-w-56 flex-1 items-center gap-2 rounded-xl border border-white/15 bg-ozora-navy px-3 sm:ml-auto sm:max-w-sm ${events ? 'max-sm:min-w-0 max-sm:focus-within:outline max-sm:focus-within:outline-2 max-sm:focus-within:outline-offset-2 max-sm:focus-within:outline-ozora-yellow' : ''}`}>
          <Search size={16} aria-hidden="true" className="shrink-0 text-ozora-cream/65" />
          <input type="search" aria-label={text.search} placeholder={text.search} value={query} onChange={(event) => setQuery(event.target.value)} className={`min-h-11 w-full min-w-0 bg-transparent text-sm ${events ? 'max-sm:text-base max-sm:focus:outline-none' : ''}`} />
        </label>
      </div>
      {visible.length === 0 && <div role="status" className={`rounded-2xl border border-dashed border-white/20 p-5 text-sm text-ozora-cream/75 ${events ? 'max-sm:p-3' : ''}`}>
        <p>{text.empty}</p>
        {filter !== 'all' && <button type="button" onClick={() => setFilter('all')} className={`mt-2 font-bold text-ozora-turquoise hover:underline ${events ? `max-sm:mt-0 max-sm:min-h-11 max-sm:rounded-md ${mobileFocus}` : ''}`}>{text.showAll}</button>}
      </div>}
      {artistGroups.map((group) => {
        const members = visible.filter((artist) => artist.group === group);
        if (!members.length) return null;
        return <section key={group} aria-labelledby={`artist-group-${group}`}>
          <h2 id={`artist-group-${group}`} className={`font-display text-2xl font-bold ${events ? 'max-sm:text-lg' : ''}`}>{groupLabels[group]} <span className={`text-base text-ozora-cream/60 ${events ? 'max-sm:text-sm' : ''}`}>{members.length}</span></h2>
          <p className={`mt-1 text-sm text-ozora-cream/70 ${events ? 'max-sm:mt-0 max-sm:text-xs' : ''}`}>{text.groupIntro[group]}</p>
          <ul className={`mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 ${events ? 'max-sm:mt-2 max-sm:gap-1.5' : ''}`}>
            {members.map((artist) => {
              const flag = displayedCountryFlag(artist.isoCountry, artist.flag);
              const id = encodeURIComponent(artist.id);
              const profileHref = `/admin/artists/${id}`;
              const bookingHref = `/bookings/artists/${id}`;
              const tour = artist.nextTour;
              const dates = tour && tourWindow(tour);
              return <li key={artist.id} className={`flex flex-col rounded-2xl border border-white/10 bg-ozora-navy/60 p-3.5 ${events ? 'max-sm:flex-row max-sm:items-center max-sm:gap-2 max-sm:rounded-xl max-sm:px-2 max-sm:py-1.5' : ''}`}>
                <AdminLink href={events ? profileHref : bookingHref} className={`flex items-center gap-3 rounded-lg hover:text-ozora-turquoise ${events ? `max-sm:min-h-11 max-sm:min-w-0 max-sm:flex-1 max-sm:gap-2 ${mobileFocus}` : ''}`}>
                  <ArtistAvatar photo={artist.photo} name={artist.name} className={`size-12 rounded-xl text-lg ${events ? 'max-sm:size-9 max-sm:rounded-lg max-sm:text-base' : ''}`} />
                  <span className="min-w-0">
                    <span className={`flex flex-wrap items-center gap-2 font-bold ${events ? 'max-sm:gap-x-1.5 max-sm:gap-y-0 max-sm:text-sm max-sm:leading-snug max-sm:[overflow-wrap:anywhere]' : ''}`}>{artist.name}{flag && <CountryMark flag={flag} />}</span>
                    <span className={`block truncate text-xs text-ozora-cream/70 ${events ? 'max-sm:whitespace-normal max-sm:[overflow-wrap:anywhere]' : ''}`}>{artist.genres.join(' · ') || artist.country || text.noGenres}</span>
                  </span>
                </AdminLink>
                {tour && dates && !events && <AdminLink className="mt-3 text-xs font-semibold text-ozora-turquoise hover:underline" href={`/bookings/tours/${encodeURIComponent(tour.id)}`}>
                  {text.nextTour} · {tourDateRange(dates.startsOn, dates.endsOn, tour.precision, language)}
                </AdminLink>}
                <div className={`mt-auto flex flex-wrap items-center justify-between gap-1 pt-3 ${events ? 'max-sm:mt-0 max-sm:shrink-0 max-sm:pt-0' : ''}`}>
                  <AdminLink href={events ? bookingHref : profileHref} className={`rounded-lg py-2 text-xs font-semibold text-ozora-cream/80 hover:text-ozora-turquoise hover:underline ${events ? `max-sm:inline-flex max-sm:min-h-11 max-sm:w-[6.5rem] max-sm:items-center max-sm:justify-center max-sm:bg-white/5 max-sm:px-1.5 max-sm:text-center max-sm:leading-tight ${mobileFocus}` : ''}`}>{events ? text.planning : text.profile}</AdminLink>
                  {!events && <AdminLink href={`/bookings/tours/new?artist=${id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-bold hover:bg-white/15" aria-label={`${text.newTour} · ${artist.name}`}><CalendarPlus size={14} aria-hidden="true" />{text.newTour}</AdminLink>}
                </div>
              </li>;
            })}
          </ul>
        </section>;
      })}
      <ArtistEditor
        artist={draft}
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(artist) => {
          setCreating(false);
          startOpeningArtist(() => router.push(`${workspace === 'bookings' ? '/bookings/artists' : '/admin/artists'}/${encodeURIComponent(artist.id)}`));
        }}
      />
    </main>
  );
}
