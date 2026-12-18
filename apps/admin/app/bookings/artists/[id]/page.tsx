import { loadArtistProfiles } from '@web/artists/load';
import { notFound, redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { todayIso } from '../../../../src/bookings-format';
import { rosterForBoard } from '../../../../src/bookings-roster';
import { ArtistDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function BookingArtistPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tour?: string; notice?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const { id } = await params;
  const artist = rosterForBoard(await loadArtistProfiles(), scene.desk.tours).find((item) => item.id === id);
  if (!artist) {
    notFound();
  }
  const query = await searchParams;
  return <ArtistDesk artist={artist} scene={scene} tourId={query.tour} today={todayIso()} notice={query.notice} />;
}
