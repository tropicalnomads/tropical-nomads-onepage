import { notFound } from 'next/navigation';
import { ArtistProfile } from '../../../src/components/ArtistProfile';
import { loadRoster } from '../../../src/catalog';

export const dynamic = 'force-dynamic';

export default async function ArtistPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const artist = (await loadRoster()).find((item) => item.id === slug);
  if (!artist) notFound();
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <a href="/artists" className="text-sm font-semibold text-ozora-cream/70">Back to the roster</a>
      <div className="mt-6">
        <ArtistProfile artist={artist} />
      </div>
    </main>
  );
}
