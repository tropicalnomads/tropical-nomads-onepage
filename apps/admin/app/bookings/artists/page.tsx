import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../src/bookings-actions';
import { todayIso } from '../../../src/bookings-format';
import { rosterForBoard } from '../../../src/bookings-roster';
import { RosterList } from '../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function BookingArtistsPage() {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const artists = rosterForBoard(await loadArtistProfiles(), scene.desk.tours);
  return <RosterList artists={artists} scene={scene} today={todayIso()} />;
}
