'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArtistEditor } from '@web/components/admin/ArtistEditor';
import { displayedCountryFlag } from '@web/artists/flag';
import type { ArtistProfile } from '@web/artists/profile';
import { useLanguage } from '@web/i18n/provider';
import { CountryMark } from '@web/components/ui/CountryMark';

const copy = {
  en: {
    title: 'Artists',
    intro: 'Nationality, genres, biography, and the parties played with Tropical Nomads.',
    search: 'Search artists',
    add: 'Add artist',
    empty: 'No artists match that search.',
    noCountry: 'No nationality',
    noGenres: 'No genres',
    parties: 'Open profile',
  },
  pt: {
    title: 'Artistas',
    intro: 'Nacionalidade, estilos, biografia e as festas tocadas com a Tropical Nomads.',
    search: 'Buscar artistas',
    add: 'Adicionar artista',
    empty: 'Nenhum artista encontrado.',
    noCountry: 'Sem nacionalidade',
    noGenres: 'Sem estilos',
    parties: 'Abrir perfil',
  },
};

export function ArtistDirectory({ artists, startCreating = false, initialName = '' }: { artists: readonly ArtistProfile[]; startCreating?: boolean; initialName?: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(startCreating);
  const visible = useMemo(() => {
    const folded = query.trim().toLocaleLowerCase();
    return artists
      .filter((artist) => folded === '' || `${artist.name} ${artist.country} ${artist.genres.join(' ')}`.toLocaleLowerCase().includes(folded))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [artists, query]);
  const draft: ArtistProfile | undefined = creating ? { id: '', name: initialName, country: '', genres: [], bio: '', soundcloud: '', instagram: '', website: '' } : undefined;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ozora-cream">{text.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ozora-cream/70">{text.intro}</p>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.add}</button>
      </div>
      <label className="text-sm font-medium text-ozora-cream/80">
        {text.search}
        <input value={query} onChange={(event) => setQuery(event.target.value)} className="mt-1 w-full rounded-2xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream" />
      </label>
      {visible.length === 0 ? <p className="text-sm text-ozora-cream/70">{text.empty}</p> : null}
      <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-ozora-navy/45">
        {visible.map((artist) => {
          const flag = displayedCountryFlag(artist.isoCountry, artist.flag) ?? artist.country;
          return (
            <li key={artist.id}>
              <a href={`/admin/artists/${artist.id}`} className="grid gap-2 px-4 py-3 hover:bg-white/5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-ozora-cream">
                    {artist.name}
                    {flag ? <CountryMark flag={flag} /> : <span className="text-xs font-medium text-ozora-coral/80">{text.noCountry}</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-ozora-cream/65">{artist.genres.join(' · ') || text.noGenres}</span>
                </span>
                <span className="text-sm font-semibold text-ozora-turquoise">{text.parties}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <ArtistEditor
        artist={draft}
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(artist) => {
          setCreating(false);
          router.push(`/admin/artists/${artist.id}`);
          router.refresh();
        }}
      />
    </main>
  );
}
