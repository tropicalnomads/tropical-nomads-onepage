'use client';

import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FilePenLine,
  MapPin,
  Music2,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import type { ManagedParty } from 'tropical-nomads-api/parties';
import type { Locale } from 'tropical-nomads-shared';
import { eventBoardDetails, eventLineup, eventPhase, eventPhaseCounts, eventPlace, groupEventBoard, type EventPhase, type EventTicketSummary } from '../admin/event-board';
import { catalogMatcher, catalogViews, type CatalogView } from '../admin/event-catalog';
import { eventFlyerSrc } from '../admin/event-image';
import { adminText, eventText } from '../i18n/copy';
import { useLanguage } from '../i18n/provider';
import { Button } from './ui/Button';

const phaseOrder = ['draft', 'published', 'ended'] as const satisfies readonly EventPhase[];
const phaseCountStyles: Record<EventPhase, string> = {
  draft: 'border-ozora-yellow/20 bg-ozora-yellow/[0.07] text-ozora-yellow',
  published: 'border-ozora-turquoise/20 bg-ozora-turquoise/[0.07] text-ozora-turquoise',
  ended: 'border-white/10 bg-white/[0.04] text-ozora-cream/55',
};

function PhaseIcon({ phase, size = 14 }: { phase: EventPhase; size?: number }) {
  switch (phase) {
    case 'draft':
      return <FilePenLine size={size} aria-hidden="true" />;
    case 'published':
      return <CheckCircle2 size={size} aria-hidden="true" />;
    case 'ended':
      return <Clock3 size={size} aria-hidden="true" />;
    default: {
      const unreachable: never = phase;
      return unreachable;
    }
  }
}

function phaseLabel(language: Locale, phase: EventPhase): string {
  switch (phase) {
    case 'draft':
      return adminText(language, 'draft');
    case 'published':
      return adminText(language, 'published');
    case 'ended':
      return adminText(language, 'ended');
    default: {
      const unreachable: never = phase;
      return unreachable;
    }
  }
}

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template);
}

function euroPrice(amount: number, language: Locale): string {
  switch (language) {
    case 'en':
      return new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(amount);
    case 'pt':
      return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(amount);
    default: {
      const unreachable: never = language;
      return unreachable;
    }
  }
}

export interface ArchiveShow {
  id: string;
  title: string;
  dateStart: string;
  place: string;
  lineup: string;
  cancelled?: boolean;
}

const archiveCopy = {
  en: { title: 'Events from the spreadsheet', help: 'All event tabs, including the hidden ones. These are not on the public site.', cancelled: 'Cancelled' },
  pt: { title: 'Eventos da planilha', help: 'Todas as abas de evento, incluindo as escondidas. Estas não estão no site público.', cancelled: 'Cancelada' },
} as const;

const catalogCopy = {
  en: {
    all: 'All events', spreadsheet: 'Spreadsheet', search: 'Search events', placeholder: 'Name, venue or artist', view: 'Show',
    clear: 'Clear search', reset: 'Reset filters', noMatches: 'No events match these filters.',
    emptyView: 'No events in this section yet.',
    results: (count: number) => count === 1 ? '1 event' : `${count} events`,
  },
  pt: {
    all: 'Todos os eventos', spreadsheet: 'Planilha', search: 'Buscar eventos', placeholder: 'Nome, local ou artista', view: 'Mostrar',
    clear: 'Limpar busca', reset: 'Limpar filtros', noMatches: 'Nenhum evento corresponde aos filtros.',
    emptyView: 'Ainda não há eventos nesta seção.',
    results: (count: number) => count === 1 ? '1 evento' : `${count} eventos`,
  },
} as const;

const catalogArrow = 'flex size-8 shrink-0 items-center justify-center self-center rounded-full border border-white/10 text-ozora-cream/60 group-hover:text-ozora-turquoise sm:size-10';
const rowFocus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise';
const controlFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-turquoise';

function archiveDate(value: string, format: Intl.DateTimeFormat): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : format.format(date);
}

function ArchiveSection({ shows }: { shows: readonly ArchiveShow[] }) {
  const { language } = useLanguage();
  const text = archiveCopy[language];
  if (shows.length === 0) return null;
  const date = new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-IE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return (
    <section className="mt-6 md:mt-10" data-section="spreadsheet">
      <div className="flex items-center gap-2 sm:gap-3">
        <h2 className="font-display text-lg font-bold text-ozora-cream sm:text-xl">{text.title}</h2>
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/[0.07] px-2 text-xs font-bold text-ozora-cream/60">{shows.length}</span>
        <div className="h-px flex-1 bg-white/10" />
      </div>
      <p className="mt-2 max-w-2xl text-sm text-ozora-cream/60">{text.help}</p>
      <ul className="mt-3 space-y-2 sm:mt-4 sm:space-y-3">
        {shows.map((show) => (
          <li key={show.id}>
            <a href={`/production/${show.id}`} className={`group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-2xl border border-white/10 bg-ozora-navy/50 p-3 transition hover:border-ozora-turquoise/35 hover:bg-ozora-navy/75 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:rounded-3xl sm:p-5 ${rowFocus}`}>
              <span className="col-start-1 row-start-1 text-sm font-bold text-ozora-turquoise [overflow-wrap:anywhere]">{archiveDate(show.dateStart, date)}</span>
              <span className="col-start-1 row-start-2 min-w-0 sm:col-start-2 sm:row-start-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="block min-w-0 font-display font-bold leading-tight text-ozora-cream [overflow-wrap:anywhere] group-hover:text-ozora-yellow sm:text-lg">{show.title}</span>
                  {show.cancelled ? <span className="rounded-full border border-ozora-coral/30 bg-ozora-coral/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ozora-coral">{text.cancelled}</span> : null}
                </span>
                {show.place ? <RowDetail icon={<MapPin size={15} className="text-ozora-coral" aria-hidden="true" />}>{show.place}</RowDetail> : null}
                {show.lineup ? <RowDetail icon={<Music2 size={15} className="text-ozora-yellow" aria-hidden="true" />} secondary><span className="line-clamp-2">{show.lineup}</span></RowDetail> : null}
              </span>
              <span className={`${catalogArrow} col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1`}><ArrowRight size={17} aria-hidden="true" /></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ticketLine(language: Locale, tickets: EventTicketSummary): string {
  const typeKey = tickets.typeCount === 1 ? 'ticketType' : 'ticketTypes';
  const types = fill(adminText(language, typeKey), { count: String(tickets.typeCount) });
  const price = fill(adminText(language, 'ticketFrom'), { price: euroPrice(tickets.lowestEuro, language) });
  const capacity = fill(adminText(language, 'ticketCapacity'), { count: String(tickets.capacity) });
  return [types, price, capacity].map((part) => part.replaceAll(' ', '\u00a0')).join(' · ');
}

export function AdminDenied() {
  const { language } = useLanguage();
  return (
    <main className="flex min-h-[65vh] items-center px-5 py-12 md:px-8">
      <div className="mx-auto w-full max-w-xl rounded-3xl border border-white/10 bg-ozora-navy/60 p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.25)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ozora-coral/10 text-ozora-coral">
          <CalendarDays size={24} aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-ozora-cream">{adminText(language, 'deniedTitle')}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ozora-cream/65">{adminText(language, 'deniedBody')}</p>
      </div>
    </main>
  );
}

export function AdminEventList({
  parties,
  archive = [],
  now = new Date(),
}: {
  parties: readonly ManagedParty[];
  archive?: readonly ArchiveShow[];
  now?: Date;
}) {
  const { language } = useLanguage();
  const text = catalogCopy[language];
  const [query, setQuery] = useState('');
  const [view, setView] = useState<CatalogView>('all');
  const search = useRef<HTMLInputElement>(null);
  const own = parties.filter((party) => party.event.external !== true);
  const promoted = parties.filter((party) => party.event.external === true);
  const board = groupEventBoard(own, now);
  const counts = eventPhaseCounts(own, now);
  const labels = {
    all: text.all,
    'coming-up': adminText(language, 'comingUp'),
    ended: adminText(language, 'endedSection'),
    promoted: adminText(language, 'promotedSection'),
    spreadsheet: text.spreadsheet,
  };
  const match = catalogMatcher(query);
  const matchingParties = (items: readonly ManagedParty[]) => items.filter(({ event }) =>
    match(event.title, eventPlace(event.venue), eventLineup(event.cardArtists)));
  const comingUp = view === 'all' || view === 'coming-up' ? matchingParties(board.comingUp) : [];
  const ended = view === 'all' || view === 'ended' ? matchingParties(board.ended) : [];
  const promotions = view === 'all' || view === 'promoted' ? matchingParties(promoted) : [];
  const spreadsheet = view === 'all' || view === 'spreadsheet' ? archive.filter((show) => match(show.title, show.place, show.lineup)) : [];
  const hasEvents = parties.length + archive.length > 0;
  const searching = query.trim() !== '';
  const emptyLabel = hasEvents ? (searching ? text.noMatches : text.emptyView) : adminText(language, 'empty');
  const resultCount = comingUp.length + ended.length + promotions.length + spreadsheet.length;
  const clearSearch = () => {
    setQuery('');
    search.current?.focus();
  };
  return (
    <>
        {hasEvents ? (
          <div role="search" aria-label={text.search} className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] items-end gap-2 sm:mt-5 sm:grid-cols-[minmax(0,24rem)_minmax(0,14rem)] sm:gap-3">
            <div className="min-w-0">
              <label htmlFor="event-catalog-search" className="mb-1 block text-xs font-semibold text-ozora-cream/80">{text.search}</label>
              <div className="relative min-w-0">
                <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ozora-turquoise" aria-hidden="true" />
                <input ref={search} id="event-catalog-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text.placeholder}
                  className={`h-11 w-full min-w-0 appearance-none rounded-xl border border-white/15 bg-ozora-navy px-3 pl-8 text-base text-ozora-cream placeholder:text-ozora-cream/55 max-sm:placeholder:text-xs sm:text-sm [&::-webkit-search-cancel-button]:hidden ${query ? 'pr-11' : ''} ${controlFocus}`} />
                {query ? <button type="button" onClick={clearSearch} aria-label={text.clear} className={`absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-ozora-cream/80 hover:text-ozora-yellow ${controlFocus}`}><X size={16} aria-hidden="true" /></button> : null}
              </div>
            </div>
            <label className="block min-w-0 text-xs font-semibold text-ozora-cream/80">
              {text.view}
              <span className="relative mt-1 block min-w-0">
                <select value={view} onChange={(event) => setView(catalogViews.find((item) => item === event.target.value) ?? 'all')}
                  className={`h-11 w-full min-w-0 appearance-none truncate rounded-xl border border-white/15 bg-ozora-navy pl-2.5 pr-8 text-base font-semibold text-ozora-cream [color-scheme:dark] sm:text-sm ${controlFocus}`}>
                  {catalogViews.map((item) => <option key={item} value={item}>{labels[item]}</option>)}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ozora-turquoise" aria-hidden="true" />
              </span>
            </label>
            <p role="status" className="sr-only">{text.results(resultCount)}</p>
          </div>
        ) : null}
        {view === 'all' && !searching && own.length > 0 ? (
          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-3 md:mt-6">
            {phaseOrder.map((phase) => (
              <div key={phase} className={`flex min-w-0 items-center gap-1.5 rounded-xl border p-2 sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-3.5 ${phaseCountStyles[phase]}`}>
                <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-current/10 sm:flex">
                  <PhaseIcon phase={phase} size={17} />
                </div>
                <span className="text-sm font-bold tabular-nums sm:text-lg">{counts[phase]}</span>
                <span className="min-w-0 text-xs font-semibold [overflow-wrap:anywhere] sm:text-sm">{phaseLabel(language, phase)}</span>
              </div>
            ))}
          </div>
        ) : null}
        {resultCount === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.025] px-4 py-8 text-center md:mt-10 md:rounded-3xl md:px-6 md:py-16">
            <CalendarDays className="mx-auto text-ozora-turquoise/70" size={26} aria-hidden="true" />
            <p className="mt-3 text-sm text-ozora-cream/75">{emptyLabel}</p>
            {hasEvents ? <Button tone="ghost" className="mt-3" onClick={() => { setView('all'); clearSearch(); }}>{text.reset}</Button> : null}
          </div>
        ) : null}
        <EventSection title={labels['coming-up']} section="coming-up" parties={comingUp} now={now} />
        <EventSection title={labels.ended} section="ended" parties={ended} now={now} />
        <EventSection title={labels.promoted} section="promoted" parties={promotions} now={now} help={adminText(language, 'promotedHelp')} />
        <ArchiveSection shows={spreadsheet} />
    </>
  );
}

function EventSection({
  title,
  section,
  parties,
  now,
  help,
}: {
  title: string;
  section: 'coming-up' | 'ended' | 'promoted';
  parties: readonly ManagedParty[];
  now: Date;
  help?: string;
}) {
  if (parties.length === 0) {
    return null;
  }
  return (
    <section className="mt-6 md:mt-10" data-section={section}>
      <div className="flex items-center gap-2 sm:gap-3">
        <h2 className="font-display text-lg font-bold text-ozora-cream sm:text-xl">{title}</h2>
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/[0.07] px-2 text-xs font-bold text-ozora-cream/60">
          {parties.length}
        </span>
        <div className="h-px flex-1 bg-white/10" />
      </div>
      {help ? <p className="mt-2 max-w-2xl text-sm text-ozora-cream/60">{help}</p> : null}
      <ul className="mt-3 space-y-2 sm:mt-4 sm:space-y-3">
        {parties.map((party) => (
          <EventBoardRow key={party.id} party={party} now={now} />
        ))}
      </ul>
    </section>
  );
}

function RowDetail({ icon, children, secondary = false, className = '' }: { icon: ReactNode; children: ReactNode; secondary?: boolean; className?: string }) {
  return (
    <span className={`mt-1 flex min-w-0 items-start gap-1.5 text-sm leading-snug sm:mt-2 [&>svg]:mt-0.5 [&>svg]:shrink-0 ${secondary ? 'text-ozora-cream/65' : 'text-ozora-cream/80'} ${className}`}>
      {icon}<span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}

function EventBoardRow({ party, now }: { party: ManagedParty; now: Date }) {
  const { language } = useLanguage();
  const details = eventBoardDetails(party, eventText(language, 'dateLocale'), now);
  const flyerSrc = eventFlyerSrc(party.event.images);
  const desktopColumns = details.stub
    ? flyerSrc ? 'sm:grid-cols-[6.5rem_minmax(0,1fr)_5rem_auto]' : 'sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]'
    : flyerSrc ? 'sm:grid-cols-[minmax(0,1fr)_5rem_auto]' : 'sm:grid-cols-[minmax(0,1fr)_auto]';
  return (
    <li>
      <a
        href={party.event.external === true ? `/admin/events/${party.id}?part=details` : `/admin/events/${party.id}`}
        className={`group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-start gap-2.5 rounded-2xl border border-white/10 bg-ozora-navy/50 p-3 transition hover:border-ozora-turquoise/35 hover:bg-ozora-navy/75 sm:items-center sm:gap-4 sm:rounded-3xl sm:p-5 sm:shadow-[0_16px_45px_rgba(0,0,0,0.12)] ${rowFocus} ${desktopColumns}`}
      >
        {details.stub ? (
          <span aria-hidden="true" className="hidden h-full min-h-24 flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/15 px-3 text-center sm:flex">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise">{details.stub.weekday}</span>
            <span className="my-1 font-display text-3xl font-bold leading-none text-ozora-cream">{details.stub.day}</span>
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-cream/55">{details.stub.month}</span>
          </span>
        ) : null}
        <span className="min-w-0">
          <span className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="min-w-0 font-display font-bold leading-tight text-ozora-cream transition [overflow-wrap:anywhere] group-hover:text-ozora-yellow max-sm:basis-full sm:text-lg md:text-xl">
              {party.event.title}
            </span>
            {party.event.external === true ? (
              <span className="inline-flex items-center rounded-full border border-ozora-turquoise/30 bg-ozora-turquoise/10 px-2 py-0.5 text-xs font-bold text-ozora-turquoise sm:px-2.5 sm:py-1 sm:text-[11px] sm:uppercase sm:tracking-wide">
                {adminText(language, 'promotedSection')}
              </span>
            ) : null}
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px] sm:uppercase sm:tracking-wide ${phaseCountStyles[details.phase]}`}
              data-phase={details.phase}
            >
              <PhaseIcon phase={details.phase} />
              {phaseLabel(language, details.phase)}
            </span>
          </span>
          <span className="mt-1 block sm:mt-0 sm:flex sm:flex-wrap sm:gap-x-5">
            {details.when !== '' ? (
              <RowDetail icon={<CalendarDays size={15} className="text-ozora-turquoise" aria-hidden="true" />}>{details.when}</RowDetail>
            ) : null}
            {details.place !== '' ? (
              <RowDetail icon={<MapPin size={15} className="text-ozora-coral" aria-hidden="true" />}>{details.place}</RowDetail>
            ) : null}
          </span>
          {details.lineup !== '' ? (
            <RowDetail icon={<Music2 size={15} className="text-ozora-yellow" aria-hidden="true" />} secondary><span className="line-clamp-1">{details.lineup}</span></RowDetail>
          ) : null}
          {details.tickets && party.event.external !== true ? (
            <RowDetail icon={<Ticket size={14} aria-hidden="true" />} secondary className="mt-2 border-t border-white/10 pt-2 font-semibold sm:mt-3 sm:pt-3">{ticketLine(language, details.tickets)}</RowDetail>
          ) : null}
        </span>
        {flyerSrc ? (
          <span className="relative aspect-[3/4] w-12 overflow-hidden rounded-lg border border-white/10 bg-black/20 sm:min-h-24 sm:w-full sm:rounded-2xl sm:shadow-[0_10px_25px_rgba(0,0,0,0.22)]">
            <img
              src={flyerSrc}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
            <span className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/[0.06]" />
          </span>
        ) : null}
        <span className={`${catalogArrow} ${flyerSrc ? 'hidden sm:flex' : ''}`}><ArrowRight size={17} aria-hidden="true" /></span>
      </a>
    </li>
  );
}

export function AdminEventEditor({
  heading,
  publication,
  event,
  children,
}: {
  heading: 'newEvent' | 'editEvent';
  publication?: 'draft' | 'published';
  event?: { dateStart: string; dateEnd?: string };
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const phase =
    publication === undefined ? undefined : eventPhase({ publication, event: { dateStart: event?.dateStart ?? '', dateEnd: event?.dateEnd } });
  return (
    <main className="px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-4xl">
        <Button href="/admin/events" tone="back" size="sm">
          {adminText(language, 'back')}
        </Button>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-b border-white/10 pb-6">
          <h1 className="font-display text-3xl font-bold text-ozora-cream md:text-4xl">{adminText(language, heading)}</h1>
          {phase ? (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${phaseCountStyles[phase]}`}>
              <PhaseIcon phase={phase} />
              {phaseLabel(language, phase)}
            </span>
          ) : null}
        </div>
        {children}
      </div>
    </main>
  );
}
