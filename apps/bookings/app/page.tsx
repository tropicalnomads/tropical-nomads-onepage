import { loadRoster } from '../src/catalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const artists = await loadRoster();
  const founders = artists.filter((artist) => artist.tier === 'founder');
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-ozora-turquoise">Bookings</p>
      <h1 className="mt-3 font-sans text-5xl font-black">Artists for your dancefloor</h1>
      <p className="mt-4 max-w-2xl text-ozora-cream/75">The same artist records used on Tropical Nomads, with biographies, mixes, and press kits.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {founders.map((artist) => (
          <a key={artist.id} href={`/artists/${artist.id}`} className="rounded-3xl border border-white/10 bg-white/5 p-5 hover:border-ozora-yellow">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ozora-yellow">Founder</p>
            <h2 className="mt-2 text-2xl font-black">{artist.name}</h2>
            <p className="mt-1 text-sm text-ozora-cream/70">{artist.role}</p>
          </a>
        ))}
      </div>
    </main>
  );
}
