import { loadArtistProfiles } from '@web/artists/load';
import { notFound, redirect } from 'next/navigation';
import { loadBookingMail, loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { rosterForBoard } from '../../../../src/bookings-roster';
import { TourDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function TourPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireBookingsAdmin();
  const [scene, sends] = await Promise.all([loadBookingsScene(), loadBookingMail()]);
  if (!scene) {
    redirect('/');
  }
  const { id } = await params;
  const tour = scene.desk.tours.find((item) => item.id === id);
  if (!tour) {
    notFound();
  }
  const artists = rosterForBoard(await loadArtistProfiles(), scene.desk.tours);
  const artist = artists.find((item) => item.id === tour.artistId);
  const query = await searchParams;
  return <TourDesk tour={tour} artists={artists} artist={artist} scene={scene} sends={sends} notice={query.notice} />;
}
