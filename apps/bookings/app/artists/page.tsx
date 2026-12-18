import { loadRoster } from '../../src/catalog';

export const dynamic = 'force-dynamic';

export default async function ArtistsPage() {
  const artists = await loadRoster();
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="text-4xl font-black">Roster</h1>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {artists.map((artist) => (
          <li key={artist.id}>
            <a href={`/artists/${artist.id}`} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 hover:border-ozora-yellow">
              {artist.photo ? <img src={artist.photo} alt="" className="h-16 w-16 rounded-full object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 font-black">{artist.name.slice(0, 1)}</span>}
              <span>
                <span className="block text-lg font-black">{artist.name}</span>
                <span className="block text-sm text-ozora-cream/65">{artist.role ?? (artist.genres ?? []).join(' · ')}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
