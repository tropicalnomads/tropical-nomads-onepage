import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { groupArtistCatalog } from '../../../../src/bookings-roster';
import { TourDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function NewTourPage({ searchParams }: { searchParams: Promise<{ artist?: string; notice?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const artists = groupArtistCatalog(await loadArtistProfiles(), scene.desk.tours)
    .map(({ id, name, genres, group }) => ({ id, name, genres, group }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const query = await searchParams;
  return <TourDesk artists={artists} scene={scene} presetArtistId={query.artist} notice={query.notice} />;
}
