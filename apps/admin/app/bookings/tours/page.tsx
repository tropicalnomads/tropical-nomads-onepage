import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../src/bookings-actions';
import { todayIso } from '../../../src/bookings-format';
import { ToursWorkspace } from '../../../src/components/ToursWorkspace';

export default async function ToursPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  await requireBookingsAdmin();
  const [scene, artists, query] = await Promise.all([loadBookingsScene(), loadArtistProfiles(), searchParams]);
  if (!scene) redirect('/');
  const names = new Map(artists.map((artist) => [artist.id, artist.name]));
  const counts = new Map<string, { talking: number; booked: number }>();
  for (const pitch of scene.desk.pitches) {
    if (pitch.status === 'passed') continue;
    const count = counts.get(pitch.tourId) ?? { talking: 0, booked: 0 };
    count[pitch.status]++;
    counts.set(pitch.tourId, count);
  }
  return <ToursWorkspace today={todayIso()} notice={query.notice} rows={scene.desk.tours.map((tour) => ({
    tour,
    artist: names.get(tour.artistId) ?? tour.artistId,
    ...(counts.get(tour.id) ?? { talking: 0, booked: 0 }),
  }))} />;
}
