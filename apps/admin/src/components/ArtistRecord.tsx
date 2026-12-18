'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArtistEditor } from '@web/components/admin/ArtistEditor';
import { displayedCountryFlag } from '@web/artists/flag';
import { localizedArtistBio, type ArtistProfile } from '@web/artists/profile';
import { useLanguage } from '@web/i18n/provider';
import { CountryMark } from '@web/components/ui/CountryMark';
import type { ArtistParty } from '../artist-history';
import { ArtistAvatar } from './ArtistAvatar';

const copy = {
  en: {
    back: 'All artists', edit: 'Edit profile', bookings: 'View bookings', nationality: 'Nationality', livesIn: 'Where they live', genres: 'Genres', links: 'Links',
    missing: 'Not set', about: 'About', history: 'Parties with us', upcoming: 'Upcoming', past: 'Past',
    empty: 'No Tropical Nomads parties yet.', sets: 'Sets', website: 'Website', instagram: 'Instagram', soundcloud: 'SoundCloud',
  },
  pt: {
    back: 'Todos os artistas', edit: 'Editar perfil', bookings: 'Ver bookings', nationality: 'Nacionalidade', livesIn: 'Onde mora', genres: 'Estilos', links: 'Links',
    missing: 'Não definido', about: 'Sobre', history: 'Festas conosco', upcoming: 'Próximas', past: 'Anteriores',
    empty: 'Ainda não há festas da Tropical Nomads.', sets: 'Sets', website: 'Site', instagram: 'Instagram', soundcloud: 'SoundCloud',
  },
};

function day(value: string): string {
  return value.slice(0, 10);
}

export function ArtistRecord({ artist, parties, editing = false }: { artist: ArtistProfile; parties: readonly ArtistParty[]; editing?: boolean }) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const [open, setOpen] = useState(editing);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = parties.filter((party) => day(party.date) >= today);
  const past = parties.filter((party) => day(party.date) < today);
  const flag = displayedCountryFlag(artist.isoCountry, artist.flag);
  const bio = localizedArtistBio(artist, language);
  const links = [
    artist.website ? { href: artist.website, label: text.website } : undefined,
    artist.instagram ? { href: artist.instagram, label: text.instagram } : undefined,
    artist.soundcloud ? { href: artist.soundcloud, label: text.soundcloud } : undefined,
  ].flatMap((link) => (link ? [link] : []));
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
      <a href="/admin/artists" className="text-sm font-semibold text-ozora-turquoise hover:underline">← {text.back}</a>
      <header className="grid gap-5 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/15 to-ozora-navy p-5 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <ArtistAvatar name={artist.name} photo={artist.photo} className="w-24 rounded-2xl text-4xl sm:w-full" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="break-words font-display text-4xl font-bold text-ozora-cream">{artist.name}</h1>
            <div className="flex flex-wrap gap-2">
              <a href={`/bookings/artists/${encodeURIComponent(artist.id)}`} className="rounded-full border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">{text.bookings}</a>
              <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.edit}</button>
            </div>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{text.nationality}</dt>
              <dd className="mt-1 text-sm text-ozora-cream">{flag || artist.country ? <CountryMark flag={flag} country={artist.country} /> : text.missing}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{text.livesIn}</dt>
              <dd className="mt-1 text-sm text-ozora-cream">{artist.livesIn || text.missing}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{text.genres}</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">{artist.genres.length ? artist.genres.map((genre) => <span key={genre} className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-ozora-cream">{genre}</span>) : <span className="text-sm text-ozora-cream/70">{text.missing}</span>}</dd>
            </div>
          </dl>
          {links.length ? (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{text.links}</p>
              <div className="mt-1 flex flex-wrap gap-3">{links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ozora-turquoise hover:underline">{link.label}</a>)}</div>
            </div>
          ) : null}
        </div>
      </header>
      {bio ? <section className="rounded-3xl border border-white/10 p-5"><h2 className="font-display text-xl font-bold text-ozora-cream">{text.about}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ozora-cream/80">{bio}</p></section> : null}
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.history}</h2>
        {parties.length === 0 ? <p className="mt-3 text-sm text-ozora-cream/60">{text.empty}</p> : null}
        {upcoming.length ? <PartyGroup title={text.upcoming} parties={upcoming} setsLabel={text.sets} /> : null}
        {past.length ? <PartyGroup title={text.past} parties={past} setsLabel={text.sets} /> : null}
      </section>
      <ArtistEditor artist={artist.id ? artist : { ...artist, id: '' }} open={open} onClose={() => setOpen(false)} onSaved={(saved) => { setOpen(false); if (saved.id !== artist.id) router.push(`/admin/artists/${saved.id}`); else router.refresh(); }} />
    </main>
  );
}

function PartyGroup({ title, parties, setsLabel }: { title: string; parties: readonly ArtistParty[]; setsLabel: string }) {
  return (
    <div className="mt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/55">{title}</h3>
      <ul className="mt-2 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
          {parties.map((party) => (
            <li key={`${party.href}:${party.date}`}>
              <a href={party.href} className="block px-4 py-3 hover:bg-white/5">
                <span className="font-semibold text-ozora-cream">{party.title}</span>
                <span className="mt-0.5 block text-sm text-ozora-cream/70">{[party.date.slice(0, 10), party.place].filter(Boolean).join(' · ')}</span>
                <span className="mt-1 block text-xs text-ozora-turquoise">{setsLabel}: {party.sets.map((set) => [set.startsAt, set.stage].filter(Boolean).join(' ')).join(' · ')}</span>
              </a>
            </li>
          ))}
        </ul>
    </div>
  );
}
