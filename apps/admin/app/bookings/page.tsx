import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../src/bookings-actions';
import { todayIso } from '../../src/bookings-format';
import { rosterGigs } from '../../src/bookings-gigs';
import { rosterForBoard } from '../../src/bookings-roster';
import { GigsOverview } from '../../src/components/GigsOverview';

export const dynamic = 'force-dynamic';

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ year?: string; artist?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const query = await searchParams;
  const artists = rosterForBoard(await loadArtistProfiles(), scene.desk.tours);
  const gigs = rosterGigs(scene.desk, scene.parties, artists, scene.outsideEurope);
  const initialArtist = gigs.some((gig) => gig.artists.some((artist) => artist.id === query.artist)) ? query.artist : undefined;
  return <GigsOverview key={`${initialArtist ?? ''}:${query.year ?? ''}`} gigs={gigs} today={todayIso()}
    initialArtist={initialArtist} initialYear={query.year && /^\d{4}$/.test(query.year) ? query.year : undefined} />;
}
