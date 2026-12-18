import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../src/bookings-actions';
import { todayIso, yearFrom } from '../../src/bookings-format';
import { rosterForBoard } from '../../src/bookings-roster';
import { EuropeBoard } from '../../src/components/EuropeBoard';

export const dynamic = 'force-dynamic';

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ year?: string; notice?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const query = await searchParams;
  const today = todayIso();
  const artists = rosterForBoard(await loadArtistProfiles(), scene.desk.tours);
  return <EuropeBoard scene={scene} artists={artists} year={yearFrom(query.year, today)} today={today} notice={query.notice} />;
}
