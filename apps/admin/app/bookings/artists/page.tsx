import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../src/bookings-actions';
import { todayIso } from '../../../src/bookings-format';
import { groupArtistCatalog, nextToursByArtist } from '../../../src/bookings-roster';
import { ArtistDirectory } from '../../../src/components/ArtistDirectory';

export const dynamic = 'force-dynamic';

export default async function BookingArtistsPage() {
  await requireBookingsAdmin();
  const [scene, profiles] = await Promise.all([loadBookingsScene(), loadArtistProfiles()]);
  if (!scene) {
    redirect('/');
  }
  const next = nextToursByArtist(scene.desk.tours, todayIso());
  const artists = groupArtistCatalog(profiles, scene.desk.tours).map((artist) => ({ ...artist, nextTour: next.get(artist.id) }));
  return <ArtistDirectory artists={artists} workspace="bookings" />;
}
