import { loadArtistProfiles } from '@web/artists/load';
import { notFound, redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { todayIso } from '../../../../src/bookings-format';
import { rosterGigs } from '../../../../src/bookings-gigs';
import { groupArtistCatalog } from '../../../../src/bookings-roster';
import { ArtistDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function BookingArtistPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tour?: string; notice?: string }> }) {
  await requireBookingsAdmin();
  const [scene, profiles, { id }, query] = await Promise.all([loadBookingsScene(), loadArtistProfiles(), params, searchParams]);
  if (!scene) {
    redirect('/');
  }
  const profile = groupArtistCatalog(profiles, scene.desk.tours).find((item) => item.id === id);
  const artist = profile ?? (scene.desk.tours.some((tour) => tour.artistId === id) ? { id, name: id, genres: [], group: 'partner' as const } : undefined);
  if (!artist) {
    notFound();
  }
  const today = todayIso();
  const gigs = rosterGigs(scene.desk, scene.parties, [artist], scene.outsideEurope)
    .filter((gig) => gig.artists.some((billed) => billed.id === artist.id));
  return <ArtistDesk artist={artist} tours={scene.desk.tours.filter((tour) => tour.artistId === id)} tourId={query.tour} today={today} notice={query.notice}
    profile={profile && { photo: profile.photo }} gigCount={artist.group === 'guest' ? 0 : gigs.length} nextGig={gigs.find((gig) => gig.endsOn >= today)} />;
}
