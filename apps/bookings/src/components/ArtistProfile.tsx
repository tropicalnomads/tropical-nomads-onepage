'use client';

import { useState } from 'react';
import type { Artist } from 'tropical-nomads-shared';

const tabs = ['about', 'mixes', 'press'] as const;
type Tab = (typeof tabs)[number];

export function ArtistProfile({ artist }: { artist: Artist }) {
  const [tab, setTab] = useState<Tab>('about');
  const bio = artist.bio ?? '';
  const links = [
    artist.instagram ? ['Instagram', artist.instagram] : undefined,
    artist.soundcloud ? ['SoundCloud', artist.soundcloud] : undefined,
    artist.website ? ['Website', artist.website] : undefined,
    artist.links?.facebook ? ['Facebook', artist.links.facebook] : undefined,
    artist.links?.youtube ? ['YouTube', artist.links.youtube] : undefined,
    artist.links?.spotify ? ['Spotify', artist.links.spotify] : undefined,
    artist.links?.beatport ? ['Beatport', artist.links.beatport] : undefined,
    artist.links?.bandcamp ? ['Bandcamp', artist.links.bandcamp] : undefined,
    artist.links?.mixcloud ? ['Mixcloud', artist.links.mixcloud] : undefined,
    artist.links?.tiktok ? ['TikTok', artist.links.tiktok] : undefined,
    artist.links?.pressKit ? ['Press kit', artist.links.pressKit] : undefined,
  ].flatMap((link) => (link ? [link] : []));
  return (
    <article>
      <header className="flex flex-col gap-5 border-b border-white/10 pb-8 sm:flex-row sm:items-center">
        {artist.photo ? (
          <img src={artist.photo} alt="" className="h-24 w-24 rounded-full border border-white/15 object-cover" />
        ) : (
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-ozora-turquoise/30 text-3xl font-black">{artist.name.slice(0, 1)}</span>
        )}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ozora-yellow">{artist.tier === 'founder' ? 'Founder' : artist.role}</p>
          <h1 className="mt-1 text-4xl font-black">{artist.name}</h1>
          <p className="mt-2 text-sm text-ozora-cream/70">{[artist.base, artist.act, (artist.genres ?? []).join(' · ')].filter(Boolean).join(' · ')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {links.map(([label, href]) => (
              <a key={href} href={href} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-3 py-1 text-xs font-bold hover:border-ozora-yellow">{label}</a>
            ))}
          </div>
        </div>
      </header>
      <div className="mt-6 flex gap-2" role="tablist">
        {tabs.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`rounded-full px-4 py-2 text-sm font-bold ${tab === item ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/70'}`}>
            {item === 'about' ? 'About' : item === 'mixes' ? 'Mixes' : 'Press kit'}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === 'about' ? bio.split(/\n{2,}/).map((paragraph) => <p key={paragraph.slice(0, 24)} className="mt-3 text-sm leading-relaxed text-ozora-cream/80">{paragraph}</p>) : null}
        {tab === 'mixes' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(artist.sets ?? []).length === 0 ? <p className="text-sm text-ozora-cream/70">Mixes are on the way.</p> : null}
            {(artist.sets ?? []).map((set) => (
              <a key={set.href} href={set.href} target="_blank" rel="noreferrer" className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-semibold hover:border-ozora-yellow">
                {set.label}{set.badge ? ` · ${set.badge}` : ''}
              </a>
            ))}
          </div>
        ) : null}
        {tab === 'press' ? (
          <div className="space-y-4">
            {(artist.releases ?? []).map((release) => <a key={release.href} href={release.href} className="block rounded-xl border border-white/10 p-3 text-sm font-semibold" target="_blank" rel="noreferrer">{release.label}</a>)}
            {(artist.projects ?? []).map((project) => <a key={project.href} href={project.href} className="mr-2 inline-flex rounded-full border border-white/15 px-3 py-2 text-xs font-semibold" target="_blank" rel="noreferrer">{project.label}</a>)}
            {(artist.releases ?? []).length === 0 && (artist.projects ?? []).length === 0 && !artist.links?.pressKit ? <p className="text-sm text-ozora-cream/70">The press kit is on the way.</p> : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
