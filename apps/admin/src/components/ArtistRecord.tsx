'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronDown, ChevronRight, Download, ExternalLink, Globe2, Instagram, Music, Youtube } from 'lucide-react';
import { ArtistEditor } from '@web/components/admin/ArtistEditor';
import { localizedArtistBio, type ArtistProfile, type ArtistProfileLink } from '@web/artists/profile';
import { useLanguage } from '@web/i18n/provider';
import { CountryMark } from '@web/components/ui/CountryMark';
import type { ArtistParty } from '../artist-history';
import { ArtistAvatar } from './ArtistAvatar';
import { AdminLink } from './AdminLink';
import { PendingLabel } from './AdminPending';

const copy = {
  en: {
    back: 'All artists', edit: 'Edit profile', bookings: 'View bookings', refreshing: 'Refreshing…',
    history: 'Events with us', upcoming: 'Upcoming', past: 'Past',
    empty: 'No Tropical Nomads events yet.', sets: 'Sets',
    founder: 'Founder', live: 'Live', dj: 'DJ',
    sections: 'Profile sections', about: 'About', mixes: 'Mixes', press: 'Music & projects',
    aboutHeading: 'About', mixesHeading: 'Mixes & sets', pressHeading: 'Music & projects',
    releases: 'Releases', projects: 'Projects & events',
    bioEmpty: 'No biography yet.', mixesEmpty: 'Mixes and sets will be linked here soon.',
    pressEmpty: 'No releases or projects yet.',
    publicLinks: 'Public links & press kit', website: 'Website', download: 'Download press kit',
  },
  pt: {
    back: 'Todos os artistas', edit: 'Editar perfil', bookings: 'Ver bookings', refreshing: 'Atualizando…',
    history: 'Eventos conosco', upcoming: 'Próximas', past: 'Anteriores',
    empty: 'Ainda não há eventos da Tropical Nomads.', sets: 'Sets',
    founder: 'Fundador', live: 'Live', dj: 'DJ',
    sections: 'Seções do perfil', about: 'Sobre', mixes: 'Mixes', press: 'Música e projetos',
    aboutHeading: 'Sobre', mixesHeading: 'Mixes e sets', pressHeading: 'Música e projetos',
    releases: 'Lançamentos', projects: 'Projetos e eventos',
    bioEmpty: 'Ainda não há biografia.', mixesEmpty: 'Ainda não há mixes ou sets.',
    pressEmpty: 'Ainda não há lançamentos ou projetos.',
    publicLinks: 'Links públicos e press kit', website: 'Site', download: 'Baixar press kit',
  },
};

type Tab = 'about' | 'mixes' | 'press';
type ProfileCopy = (typeof copy)['en'];

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow';
const action = `inline-flex min-w-0 items-center justify-center rounded-full px-4 py-2 text-sm font-bold max-sm:min-h-11 max-sm:rounded-xl max-sm:px-2 max-sm:text-center max-sm:leading-tight ${focus}`;
const external = `inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ozora-cream/85 hover:border-ozora-yellow hover:text-ozora-yellow max-sm:min-h-11 ${focus}`;

function day(value: string): string {
  return value.slice(0, 10);
}

function platformLinks(artist: ArtistProfile): { href: string; label: string; icon: 'instagram' | 'facebook' | 'soundcloud' | 'mixcloud' | 'youtube' | 'spotify' | 'beatport' | 'bandcamp' | 'tiktok' }[] {
  const links = artist.links ?? {};
  return [
    artist.instagram ? { href: artist.instagram, label: 'Instagram', icon: 'instagram' as const } : undefined,
    links.facebook ? { href: links.facebook, label: 'Facebook', icon: 'facebook' as const } : undefined,
    artist.soundcloud ? { href: artist.soundcloud, label: 'SoundCloud', icon: 'soundcloud' as const } : undefined,
    links.mixcloud ? { href: links.mixcloud, label: 'Mixcloud', icon: 'mixcloud' as const } : undefined,
    links.youtube ? { href: links.youtube, label: 'YouTube', icon: 'youtube' as const } : undefined,
    links.spotify ? { href: links.spotify, label: 'Spotify', icon: 'spotify' as const } : undefined,
    links.beatport ? { href: links.beatport, label: 'Beatport', icon: 'beatport' as const } : undefined,
    links.bandcamp ? { href: links.bandcamp, label: 'Bandcamp', icon: 'bandcamp' as const } : undefined,
    links.tiktok ? { href: links.tiktok, label: 'TikTok', icon: 'tiktok' as const } : undefined,
  ].flatMap((link) => (link ? [link] : []));
}

function LinkIcon({ icon }: { icon: ReturnType<typeof platformLinks>[number]['icon'] }) {
  switch (icon) {
    case 'instagram':
      return <Instagram size={15} aria-hidden="true" />;
    case 'youtube':
      return <Youtube size={15} aria-hidden="true" />;
    case 'facebook':
    case 'soundcloud':
    case 'mixcloud':
    case 'spotify':
    case 'beatport':
    case 'bandcamp':
    case 'tiktok':
      return <Music size={15} aria-hidden="true" />;
    default: {
      const unexpected: never = icon;
      return unexpected;
    }
  }
}

function PublicLinks({ artist, links, text }: { artist: ArtistProfile; links: ReturnType<typeof platformLinks>; text: ProfileCopy }) {
  return <>
    {artist.website ? <a href={artist.website} target="_blank" rel="noreferrer" className={external}><Globe2 size={15} aria-hidden="true" />{text.website}</a> : null}
    {links.map((link) => (
      <a key={link.icon} href={link.href} target="_blank" rel="noreferrer" className={external}>
        <LinkIcon icon={link.icon} />
        {link.label}
      </a>
    ))}
  </>;
}

function PressKit({ href, label }: { href: string; label: string }) {
  return <a href={href} target="_blank" rel="noreferrer" className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-ozora-yellow/60 px-3 py-2 text-center text-sm font-bold text-ozora-yellow hover:border-ozora-coral hover:text-ozora-coral sm:px-5 sm:py-3 ${focus}`}>
    <Download size={16} className="shrink-0" aria-hidden="true" />
    {label}
  </a>;
}

export function ArtistRecord({ artist, parties, editing = false }: { artist: ArtistProfile; parties: readonly ArtistParty[]; editing?: boolean }) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const [open, setOpen] = useState(editing);
  const [refreshing, startRefresh] = useTransition();
  const [tab, setTab] = useState<Tab>('about');
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = parties.filter((party) => day(party.date) >= today);
  const past = parties.filter((party) => day(party.date) < today);
  const bio = localizedArtistBio(artist, language);
  const links = platformLinks(artist);
  const pressKit = artist.links?.pressKit;
  const role = artist.tier === 'founder' ? text.founder : artist.role;
  const releases = [...(artist.releases ?? [])].sort((left, right) => (right.releasedAt ?? '').localeCompare(left.releasedAt ?? ''));
  const tabs: { id: Tab; label: string }[] = [
    { id: 'about', label: text.about },
    { id: 'mixes', label: text.mixes },
    { id: 'press', label: text.press },
  ];

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-3 px-3 pb-6 pt-1 sm:gap-6 sm:px-4 sm:py-6 md:px-8">
      <AdminLink href="/admin/artists" className={`inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-semibold text-ozora-turquoise hover:underline max-sm:-mb-2 max-sm:min-h-11 ${focus}`}>
        <ArrowLeft size={16} aria-hidden="true" />{text.back}
      </AdminLink>
      <header className="grid gap-3 rounded-2xl border border-white/10 bg-gradient-to-br from-ozora-yellow/10 to-ozora-navy p-3 sm:gap-6 sm:rounded-none sm:border-0 sm:border-b sm:bg-none sm:p-0 sm:pb-8">
        <div className="row-start-2 grid grid-cols-2 gap-2 sm:row-start-1 sm:flex sm:flex-wrap sm:justify-end">
          <button type="button" aria-haspopup="dialog" aria-disabled={refreshing} onClick={() => { if (!refreshing) setOpen(true); }} className={`${action} bg-ozora-yellow text-ozora-ink aria-disabled:opacity-70`}>
            <PendingLabel pending={refreshing} label={text.refreshing}>{text.edit}</PendingLabel>
          </button>
          <AdminLink href={`/bookings/artists/${encodeURIComponent(artist.id)}`} className={`${action} border border-white/20 hover:bg-white/10`}>{text.bookings}</AdminLink>
        </div>
        <div className="row-start-1 flex min-w-0 items-center gap-3 sm:row-start-2 sm:gap-5">
          <ArtistAvatar name={artist.name} photo={artist.photo} className="size-14 rounded-xl border border-white/15 text-xl sm:size-24 sm:rounded-full sm:text-3xl" />
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {role || artist.act ? <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ozora-yellow">
              {role ? <span>{role}</span> : null}
              {artist.act ? <span className="rounded-full border border-ozora-yellow/40 bg-ozora-yellow/15 px-2 py-0.5 sm:px-2.5 sm:py-1">{artist.act === 'live' ? text.live : text.dj}</span> : null}
            </div> : null}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="min-w-0 text-2xl font-black leading-tight text-ozora-cream sm:text-3xl md:text-4xl">{artist.name}</h1>
              <CountryMark flag={artist.flag} country={artist.isoCountry} flagClassName="h-4 w-6 sm:h-5 sm:w-7" />
            </div>
            {artist.genres.length > 0 ? <p className="mt-1 text-sm text-ozora-cream/70 sm:mt-2 sm:uppercase sm:tracking-[0.1em]">{artist.genres.join(' · ')}</p> : null}
            {links.length || artist.website ? (
              <div className="mt-4 hidden flex-wrap gap-2 sm:flex"><PublicLinks artist={artist} links={links} text={text} /></div>
            ) : null}
          </div>
          {pressKit ? <div className="hidden shrink-0 sm:block"><PressKit href={pressKit} label={text.download} /></div> : null}
        </div>
        {links.length || artist.website || pressKit ? (
          <details className="group border-t border-white/10 sm:hidden">
            <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-semibold text-ozora-turquoise [&::-webkit-details-marker]:hidden ${focus}`}>
              {text.publicLinks}<ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="flex flex-wrap gap-2 pt-1">
              <PublicLinks artist={artist} links={links} text={text} />
              {pressKit ? <PressKit href={pressKit} label={text.download} /> : null}
            </div>
          </details>
        ) : null}
      </header>
      <section aria-label={text.sections} className="min-w-0">
        <div role="group" aria-label={text.sections} className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-white/5 p-1 sm:flex sm:gap-2 sm:rounded-none sm:border-0 sm:border-b sm:bg-transparent sm:p-0">
          {tabs.map((option) => (
            <button key={option.id} type="button" onClick={() => setTab(option.id)} aria-pressed={tab === option.id} aria-controls="artist-profile-panel" className={`min-h-11 min-w-0 rounded-lg px-1 text-center text-xs font-semibold leading-tight sm:-mb-px sm:rounded-none sm:border-b-2 sm:px-2 sm:py-3 sm:text-sm sm:uppercase sm:tracking-[0.08em] ${focus} ${tab === option.id ? 'bg-ozora-yellow/15 text-ozora-yellow sm:border-ozora-yellow sm:bg-transparent' : 'text-ozora-cream/70 hover:text-ozora-cream sm:border-transparent'}`}>
              {option.label}
            </button>
          ))}
        </div>
        <div id="artist-profile-panel" className="mt-2 min-w-0 rounded-2xl border border-white/10 bg-black/20 p-3 [overflow-wrap:anywhere] sm:mt-6 sm:p-6">
          <ProfileTab tab={tab} bio={bio} sets={artist.sets ?? []} releases={releases} projects={artist.projects ?? []} text={text} />
        </div>
      </section>
      <section aria-labelledby="artist-event-history">
        <h2 id="artist-event-history" className="font-display text-xl font-bold text-ozora-cream sm:text-2xl">{text.history}</h2>
        {parties.length === 0 ? <p className="mt-3 text-sm text-ozora-cream/60">{text.empty}</p> : null}
        {upcoming.length ? <PartyGroup title={text.upcoming} parties={upcoming} setsLabel={text.sets} /> : null}
        {past.length ? <PartyGroup title={text.past} parties={past} setsLabel={text.sets} /> : null}
      </section>
      <ArtistEditor artist={artist} open={open} onClose={() => setOpen(false)} onSaved={(saved) => {
        setOpen(false);
        startRefresh(() => {
          if (saved.id !== artist.id) router.push(`/admin/artists/${encodeURIComponent(saved.id)}`);
          else router.refresh();
        });
      }} />
    </main>
  );
}

function ProfileTab({
  tab,
  bio,
  sets,
  releases,
  projects,
  text,
}: {
  tab: Tab;
  bio: string;
  sets: readonly ArtistProfileLink[];
  releases: readonly ArtistProfileLink[];
  projects: readonly ArtistProfileLink[];
  text: ProfileCopy;
}) {
  switch (tab) {
    case 'about':
      return (
        <div>
          <h2 className="text-lg font-bold text-ozora-cream">{text.aboutHeading}</h2>
          <div className="mt-1.5 space-y-3 text-sm leading-relaxed text-ozora-cream/80 sm:mt-3">
            {bio ? bio.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>{text.bioEmpty}</p>}
          </div>
        </div>
      );
    case 'mixes':
      return (
        <div>
          <h2 className="text-lg font-bold text-ozora-cream">{text.mixesHeading}</h2>
          {sets.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {sets.map((set) => (
                <a key={set.href} href={set.href} target="_blank" rel="noreferrer" className={`flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-ozora-cream hover:border-ozora-yellow/70 hover:text-ozora-yellow sm:items-start sm:p-4 ${focus}`}>
                  <span className="min-w-0">{set.label}{set.badge ? <span className="ml-2 rounded-full bg-ozora-coral px-2 py-0.5 text-[9px] font-black text-ozora-ink">{set.badge}</span> : null}</span>
                  <Youtube size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          ) : <p className="mt-3 text-sm text-ozora-cream/70">{text.mixesEmpty}</p>}
        </div>
      );
    case 'press':
      return (
        <div>
          <h2 className="text-lg font-bold text-ozora-cream">{text.pressHeading}</h2>
          {releases.length ? (
            <div className="mt-4">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ozora-turquoise">{text.releases}</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {releases.map((release) => (
                  <a key={release.href} href={release.href} target="_blank" rel="noreferrer" className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-ozora-cream hover:border-ozora-yellow/70 hover:text-ozora-yellow sm:gap-4 sm:p-3 ${focus}`}>
                    {release.image ? <img src={release.image} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg object-cover sm:size-16" /> : null}
                    <span className="min-w-0 flex-1">{release.label}{release.badge ? <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.14em] text-ozora-coral">{release.badge}</span> : null}</span>
                    <ExternalLink size={16} className="shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          {projects.length ? (
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ozora-turquoise">{text.projects}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {projects.map((project) => (
                  <a key={project.href} href={project.href} target="_blank" rel="noreferrer" className={`${external} py-2`}>
                    <span className="min-w-0">{project.label}</span>
                    <ExternalLink size={13} className="shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          {!releases.length && !projects.length ? <p className="mt-3 text-sm text-ozora-cream/70">{text.pressEmpty}</p> : null}
        </div>
      );
    default: {
      const unexpected: never = tab;
      return unexpected;
    }
  }
}

function PartyGroup({ title, parties, setsLabel }: { title: string; parties: readonly ArtistParty[]; setsLabel: string }) {
  return (
    <div className="mt-3 sm:mt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{title}</h3>
      <ul className="mt-1.5 divide-y divide-white/10 rounded-xl border border-white/10 sm:mt-2 sm:rounded-2xl">
        {parties.map((party) => (
          <li key={`${party.href}:${party.date}`}>
            <AdminLink href={party.href} className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/5 sm:px-4 sm:py-3 ${focus}`}>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="block text-sm font-semibold text-ozora-cream sm:text-base">{party.title}</span>
                <span className="mt-0.5 block text-xs text-ozora-cream/75 sm:text-sm">
                  <time dateTime={day(party.date)}>{day(party.date)}</time>{party.place ? ` · ${party.place}` : ''}
                </span>
                {party.sets.length > 0 ? <span className="mt-1 block text-xs text-ozora-turquoise">{setsLabel}: {party.sets.map((set) => [set.startsAt, set.stage].filter(Boolean).join(' ')).join(' · ')}</span> : null}
              </span>
              <ChevronRight size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />
            </AdminLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
