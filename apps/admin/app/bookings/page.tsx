import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../src/bookings-actions';
import { todayIso } from '../../src/bookings-format';
import { rosterGigs } from '../../src/bookings-gigs';
import { GigsOverview } from '../../src/components/GigsOverview';

export const dynamic = 'force-dynamic';

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ year?: string; artist?: string }> }) {
  await requireBookingsAdmin();
  const [scene, profiles, query] = await Promise.all([loadBookingsScene(), loadArtistProfiles(), searchParams]);
  if (!scene) {
    redirect('/');
  }
  const artists = profiles.map((artist) => ({ id: artist.id, name: artist.name }));
  const gigs = rosterGigs(scene.desk, scene.parties, artists, scene.outsideEurope);
  const initialArtist = gigs.some((gig) => gig.artists.some((artist) => artist.id === query.artist)) ? query.artist : undefined;
  return <GigsOverview key={`${initialArtist ?? ''}:${query.year ?? ''}`} gigs={gigs} today={todayIso()}
    initialArtist={initialArtist} initialYear={query.year && /^\d{4}$/.test(query.year) ? query.year : undefined} />;
}
