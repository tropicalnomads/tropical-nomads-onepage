'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Download, ExternalLink, Globe2, Instagram, Music, Send, Youtube } from 'lucide-react';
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
    back: 'All artists', edit: 'Edit profile', bookings: 'View bookings',
    history: 'Events with us', upcoming: 'Upcoming', past: 'Past',
    empty: 'No Tropical Nomads events yet.', sets: 'Sets',
    founder: 'Founder', live: 'Live', dj: 'DJ',
    about: 'About', mixes: 'Mixes', press: 'Music & projects',
    aboutHeading: 'About', mixesHeading: 'Mixes & sets', pressHeading: 'Music & projects',
    releases: 'Releases', projects: 'Projects & events',
    mixesEmpty: 'Mixes and sets will be linked here soon.',
    pressEmpty: 'Press kit coming soon.',
    website: 'Website', download: 'Download press kit',
  },
  pt: {
    back: 'Todos os artistas', edit: 'Editar perfil', bookings: 'Ver bookings',
    history: 'Eventos conosco', upcoming: 'Próximas', past: 'Anteriores',
    empty: 'Ainda não há eventos da Tropical Nomads.', sets: 'Sets',
    founder: 'Fundador', live: 'Live', dj: 'DJ',
    about: 'Sobre', mixes: 'Mixes', press: 'Música e projetos',
    aboutHeading: 'Sobre', mixesHeading: 'Mixes e sets', pressHeading: 'Música e projetos',
    releases: 'Lançamentos', projects: 'Projetos e eventos',
    mixesEmpty: 'Os mixes e sets serão ligados aqui em breve.',
    pressEmpty: 'O press kit chega em breve.',
    website: 'Site', download: 'Baixar press kit',
  },
};

type Tab = 'about' | 'mixes' | 'press';

function day(value: string): string {
  return value.slice(0, 10);
}

function platformLinks(artist: ArtistProfile): { href: string; label: string; icon: 'instagram' | 'facebook' | 'soundcloud' | 'mixcloud' | 'youtube' | 'spotify' | 'beatport' | 'bandcamp' | 'tiktok' | 'press' }[] {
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
    links.pressKit ? { href: links.pressKit, label: 'Press kit', icon: 'press' as const } : undefined,
  ].flatMap((link) => (link ? [link] : []));
}

function LinkIcon({ icon }: { icon: ReturnType<typeof platformLinks>[number]['icon'] }) {
  switch (icon) {
    case 'instagram':
      return <Instagram size={15} aria-hidden="true" />;
    case 'youtube':
      return <Youtube size={15} aria-hidden="true" />;
    case 'press':
      return <Send size={15} aria-hidden="true" />;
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
  const releases = [...(artist.releases ?? [])].sort((left, right) => (right.releasedAt ?? '').localeCompare(left.releasedAt ?? ''));
  const tabs: { id: Tab; label: string }[] = [
    { id: 'about', label: text.about },
    { id: 'mixes', label: text.mixes },
    { id: 'press', label: text.press },
  ];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
      <AdminLink href="/admin/artists" className="text-sm font-semibold text-ozora-turquoise hover:underline">← {text.back}</AdminLink>
      <div className="flex flex-wrap justify-end gap-2">
        <AdminLink href={`/bookings/artists/${encodeURIComponent(artist.id)}`} className="rounded-full border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">{text.bookings}</AdminLink>
        <button type="button" disabled={refreshing} onClick={() => setOpen(true)} className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink disabled:opacity-70">
          <PendingLabel pending={refreshing} label={language === 'pt' ? 'A atualizar…' : 'Refreshing…'}>{text.edit}</PendingLabel>
        </button>
      </div>
      <div className="flex flex-col gap-5 border-b border-white/10 pb-8 sm:flex-row sm:items-center">
        <ArtistAvatar name={artist.name} photo={artist.photo} className="h-24 w-24 rounded-full border border-white/15 text-3xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ozora-yellow">{artist.tier === 'founder' ? text.founder : artist.role}</p>
            {artist.act ? <span className="inline-flex items-center rounded-full border border-ozora-yellow/40 bg-ozora-yellow/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ozora-yellow">{artist.act === 'live' ? text.live : text.dj}</span> : null}
          </div>
          <h1 className="mt-1 flex items-center gap-3 text-3xl font-black text-ozora-cream md:text-4xl">
            {artist.name}
            {artist.isoCountry || artist.flag ? <CountryMark flag={artist.flag} country={artist.isoCountry} flagClassName="h-5 w-7" /> : null}
          </h1>
          <p className="mt-2 text-sm uppercase tracking-[0.1em] text-ozora-cream/60">{artist.genres.join(' · ')}</p>
          {links.length > 0 || artist.website ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {artist.website ? <a href={artist.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ozora-cream/85 hover:border-ozora-yellow hover:text-ozora-yellow"><Globe2 size={15} aria-hidden="true" />{text.website}</a> : null}
              {links.map((link) => (
                <a key={link.href} href={link.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ozora-cream/85 hover:border-ozora-yellow hover:text-ozora-yellow">
                  <LinkIcon icon={link.icon} />
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
        {artist.links?.pressKit ? (
          <a href={artist.links.pressKit} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-ozora-yellow/60 px-5 py-3 text-sm font-bold text-ozora-yellow hover:border-ozora-coral hover:text-ozora-coral">
            <Download size={16} aria-hidden="true" />
            {text.download}
          </a>
        ) : null}
      </div>
      <div className="flex gap-2 border-b border-white/10">
        {tabs.map((option) => (
          <button key={option.id} type="button" onClick={() => setTab(option.id)} aria-pressed={tab === option.id} className={`-mb-px border-b-2 px-2 py-3 text-sm font-semibold uppercase tracking-[0.08em] ${tab === option.id ? 'border-ozora-yellow text-ozora-yellow' : 'border-transparent text-ozora-cream/55 hover:text-ozora-cream'}`}>
            {option.label}
          </button>
        ))}
      </div>
      <div className="rounded-2xl border border-white/10 bg-black/20 p-6">
        <ProfileTab tab={tab} bio={bio} sets={artist.sets ?? []} releases={releases} projects={artist.projects ?? []} pressKit={artist.links?.pressKit} text={text} />
      </div>
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.history}</h2>
        {parties.length === 0 ? <p className="mt-3 text-sm text-ozora-cream/60">{text.empty}</p> : null}
        {upcoming.length ? <PartyGroup title={text.upcoming} parties={upcoming} setsLabel={text.sets} /> : null}
        {past.length ? <PartyGroup title={text.past} parties={past} setsLabel={text.sets} /> : null}
      </section>
      <ArtistEditor artist={artist.id ? artist : { ...artist, id: '' }} open={open} onClose={() => setOpen(false)} onSaved={(saved) => {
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
  pressKit,
  text,
}: {
  tab: Tab;
  bio: string;
  sets: readonly ArtistProfileLink[];
  releases: readonly ArtistProfileLink[];
  projects: readonly ArtistProfileLink[];
  pressKit?: string;
  text: (typeof copy)['en'];
}) {
  switch (tab) {
    case 'about':
      return (
        <div>
          <h2 className="text-lg font-bold text-ozora-cream">{text.aboutHeading}</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ozora-cream/80">
            {bio.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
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
                <a key={set.href} href={set.href} target="_blank" rel="noreferrer" className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-semibold text-ozora-cream hover:border-ozora-yellow/70 hover:text-ozora-yellow">
                  <span>{set.label}{set.badge ? <span className="ml-2 rounded-full bg-ozora-coral px-2 py-0.5 text-[9px] font-black text-ozora-ink">{set.badge}</span> : null}</span>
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
                  <a key={release.href} href={release.href} target="_blank" rel="noreferrer" className="flex items-center gap-4 overflow-hidden rounded-xl border border-white/10 bg-white/5 p-3 text-sm font-semibold text-ozora-cream hover:border-ozora-yellow/70 hover:text-ozora-yellow">
                    {release.image ? <img src={release.image} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : null}
                    <span className="flex-1">{release.label}{release.badge ? <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.14em] text-ozora-coral">{release.badge}</span> : null}</span>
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
                  <a key={project.href} href={project.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-ozora-cream/85 hover:border-ozora-yellow hover:text-ozora-yellow">
                    {project.label}
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          {!releases.length && !projects.length && !pressKit ? <p className="mt-3 text-sm text-ozora-cream/70">{text.pressEmpty}</p> : null}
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
    <div className="mt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{title}</h3>
      <ul className="mt-2 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
        {parties.map((party) => (
          <li key={`${party.href}:${party.date}`}>
            <AdminLink href={party.href} className="block px-4 py-3 hover:bg-white/5">
              <span className="font-semibold text-ozora-cream">{party.title}</span>
              <span className="mt-0.5 block text-sm text-ozora-cream/70">{[party.date.slice(0, 10), party.place].filter(Boolean).join(' · ')}</span>
              <span className="mt-1 block text-xs text-ozora-turquoise">{setsLabel}: {party.sets.map((set) => [set.startsAt, set.stage].filter(Boolean).join(' ')).join(' · ')}</span>
            </AdminLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
