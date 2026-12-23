import { loadArtistProfiles } from '@web/artists/load';
import { notFound, redirect } from 'next/navigation';
import { loadBookingMail, loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { offerArtistFrom } from '../../../../src/bookings-offer';
import { rosterForBoard } from '../../../../src/bookings-roster';
import { TourDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function TourPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireBookingsAdmin();
  const [scene, sends, profiles] = await Promise.all([loadBookingsScene(), loadBookingMail(), loadArtistProfiles()]);
  if (!scene) {
    redirect('/');
  }
  const { id } = await params;
  const tour = scene.desk.tours.find((item) => item.id === id);
  if (!tour) {
    notFound();
  }
  const artists = rosterForBoard(profiles, scene.desk.tours);
  const board = artists.find((item) => item.id === tour.artistId);
  const profile = profiles.find((item) => item.id === tour.artistId);
  const artist = board ? { ...board, ...offerArtistFrom(profile, board.name) } : undefined;
  const query = await searchParams;
  return <TourDesk tour={tour} artists={artists} artist={artist} scene={scene} sends={sends} notice={query.notice} />;
}
