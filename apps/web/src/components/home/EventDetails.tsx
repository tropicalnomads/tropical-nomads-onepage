'use client';

import { CalendarClock, ExternalLink, Images, Instagram, MapPin, Music, Ticket, Video } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { artistIdFromName, formatEventDate } from 'tropical-nomads-shared';
import { ShopMarkdown } from '../../shop/markdown';
import type { HomeArtist, HomeEvent, HomeMediaLink, HomeStage } from '../../home/types';
import { eventText, homeText, shellText } from '../../i18n/copy';
import { fillHome } from '../../i18n/home';
import { useLanguage } from '../../i18n/provider';
import { Button } from '../ui/Button';
import { CountryMark } from '../ui/CountryMark';
import { EventTickets } from './EventTickets';

function hostFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function MediaSection({ title, icon: Icon, links }: { title: string; icon: LucideIcon; links: readonly HomeMediaLink[] }) {
  if (links.length === 0) {
    return null;
  }
  return (
    <div className="mt-6">
      <h4 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ozora-turquoise">
        <Icon size={16} aria-hidden="true" />
        {title}
      </h4>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {links.map((link) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-ozora-cream transition hover:border-ozora-turquoise/60 hover:bg-ozora-turquoise/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{link.label ?? hostFromUrl(link.url)}</span>
              <span className="block truncate text-xs text-ozora-cream/55">{hostFromUrl(link.url)}</span>
            </span>
            <ExternalLink size={16} aria-hidden="true" className="shrink-0 text-ozora-cream/60" />
          </a>
        ))}
      </div>
    </div>
  );
}

function publicLineup(event: HomeEvent): HomeStage[] {
  if (event.stages.length > 0) {
    return event.stages;
  }
  if (event.cardArtists.length === 0) {
    return [];
  }
  return [{
    name: 'Lineup',
    genres: [],
    artists: event.cardArtists.map((name) => ({ name })),
  }];
}

function ArtistName({ artist, profileIds }: { artist: HomeArtist; profileIds: ReadonlySet<string> }) {
  const id = artistIdFromName(artist.name);
  const label = (
    <>
      {artist.startsAt ? <span className="mr-1.5 font-mono text-xs font-semibold tabular-nums text-ozora-yellow">{artist.startsAt}</span> : null}
      <CountryMark flag={artist.countryFlag} />
      <span>{artist.name}</span>
    </>
  );
  if (!profileIds.has(id)) {
    return <span className="inline-flex items-center gap-1.5">{label}</span>;
  }
  return (
    <a href={`/artists/${encodeURIComponent(id)}`} className="inline-flex items-center gap-1.5 hover:text-ozora-turquoise hover:underline">
      {label}
    </a>
  );
}

export function EventDetails({ event, artistIds = [] }: { event: HomeEvent; artistIds?: readonly string[] }) {
  const { language } = useLanguage();
  const profileIds = new Set(artistIds);
  const lineup = publicLineup(event);

  const hasMedia = event.photos.length > 0 || event.videos.length > 0 || event.sets.length > 0;
  const hasTickets = event.inAppOffers.length > 0;
  const hasGuestLists = event.guestListOffers.length > 0;
  const hasSale = hasTickets || hasGuestLists;
  const place = `${event.venueName ? `${event.venueName} - ` : ''}${event.city}, ${event.country}${event.address ? ` (${event.address})` : ''}`;
  const flyer = event.bannerSrc ? (
    <div className={`overflow-hidden rounded-[2rem] border border-white/10 bg-black/20 shadow-2xl shadow-black/30 ${hasTickets ? 'max-w-sm' : 'lg:sticky lg:top-24'}`}>
      <img src={event.bannerSrc} alt={fillHome(eventText(language, 'flyerAlt'), { title: event.title })} className="h-auto w-full object-contain" />
    </div>
  ) : null;
  const story = (
    <>
      {event.description ? (
        <div className="mt-8 text-base leading-relaxed text-ozora-cream/85">
          <ShopMarkdown text={event.description} />
        </div>
      ) : null}
      {lineup.length > 0 ? (
        <div className="mt-8 space-y-5 rounded-[2rem] border border-white/10 bg-black/20 p-5 md:p-6">
          {lineup.map((stage) => (
            <div key={stage.name}>
              <h2 className="text-sm font-bold uppercase tracking-wide text-ozora-turquoise">
                {stage.name}
                {stage.genres.length > 0 ? <span className="ml-2 font-medium normal-case text-ozora-cream/60">{stage.genres.join(', ')}</span> : null}
              </h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed text-ozora-cream/80">
                {stage.artists.map((artist, index) => (
                  <span key={`${stage.name}-${artist.name}-${artist.startsAt ?? ''}`} className="inline-flex items-center gap-1.5">
                    {index > 0 ? <span aria-hidden="true">·</span> : null}
                    <ArtistName artist={artist} profileIds={profileIds} />
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
      ) : null}
      <MediaSection title={homeText(language, 'photos')} icon={Images} links={event.photos} />
      <MediaSection title={homeText(language, 'videos')} icon={Video} links={event.videos} />
      <MediaSection title={homeText(language, 'sets')} icon={Music} links={event.sets} />
      {hasMedia ? null : <p className="mt-8 text-sm text-ozora-cream/50">{homeText(language, 'mediaComingSoon')}</p>}
      {event.facebookUrl || event.goabaseUrl ? (
        <div className="mt-8 flex flex-wrap gap-3">
          {event.facebookUrl ? (
            <a
              href={event.facebookUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-2 rounded-xl border border-ozora-turquoise/70 bg-ozora-turquoise/10 px-4 py-2 text-sm font-medium text-ozora-cream transition hover:bg-ozora-turquoise/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
            >
              {homeText(language, 'viewOnFacebook')}
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          ) : null}
          {event.goabaseUrl ? (
            <a
              href={event.goabaseUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-2 rounded-xl border border-ozora-turquoise/70 bg-ozora-turquoise/10 px-4 py-2 text-sm font-medium text-ozora-cream transition hover:bg-ozora-turquoise/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
            >
              {homeText(language, 'viewOnGoabase')}
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : null}
    </>
  );
  const heading = (
    <div className="min-w-0">
      {hasTickets ? flyer : null}
      {event.external ? null : (
        <p className={`${hasTickets && flyer ? 'mt-6' : ''} text-xs font-bold uppercase tracking-[0.22em] text-ozora-yellow`}>{shellText(language, 'tagline')}</p>
      )}
      <h1 className="mt-2 font-display text-4xl font-bold leading-tight text-ozora-cream md:text-6xl">{event.title}</h1>
      <p className="mt-5 text-sm font-semibold text-ozora-cream/75">{formatEventDate(event, homeText(language, 'dateLocale'), 'full')}</p>
      <p className="mt-2 flex items-start gap-2 text-sm text-ozora-cream/70">
        <MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
        {event.mapUrl ? (
          <a
            href={event.mapUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="font-medium text-ozora-turquoise underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
            aria-label={fillHome(homeText(language, 'mapsAria'), { place: event.venueName ?? event.city })}
          >
            {place}
          </a>
        ) : (
          <span>{place}</span>
        )}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {!hasTickets && event.ticketUrl && event.ticketsOnSale ? (
          <Button href={event.ticketUrl} target="_blank" rel="noreferrer noopener" size="sm" icon={<Ticket size={16} aria-hidden="true" />}>
            {homeText(language, 'buyTickets')}
          </Button>
        ) : null}
        {event.timetableUrl ? (
          <Button href={event.timetableUrl} target="_blank" rel="noreferrer noopener" tone="ghost" size="sm" icon={<CalendarClock size={16} aria-hidden="true" />}>
            {homeText(language, 'timetable')}
          </Button>
        ) : null}
        {event.instagramPost ? (
          <Button href={event.instagramPost} target="_blank" rel="noreferrer noopener" tone="ghost" size="sm" icon={<Instagram size={16} aria-hidden="true" />}>
            {eventText(language, 'memories')}
          </Button>
        ) : null}
      </div>
    </div>
  );

  return (
    <main className="px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <Button href="/upcoming-events" tone="back" size="sm">
          {shellText(language, 'calendar')}
        </Button>
        {hasSale ? (
          <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-12">
            <div className="contents lg:block lg:min-w-0">
              <div className="order-1">{heading}</div>
              <div className="order-3 min-w-0 lg:order-none">{story}</div>
            </div>
            <aside className="order-2 space-y-4 lg:sticky lg:top-24 lg:order-none">
              {hasTickets ? <EventTickets event={event} /> : null}
              {hasGuestLists ? <EventTickets event={event} offers={event.guestListOffers} titleKey="guestListsTitle" radioName="guestListOffer" /> : null}
            </aside>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(18rem,26rem)_minmax(0,1fr)] lg:gap-12">
            {flyer}
            <div>
              {heading}
              {story}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
