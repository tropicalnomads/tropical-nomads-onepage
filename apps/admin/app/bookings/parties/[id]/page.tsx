import { loadArtistProfiles } from '@web/artists/load';
import { notFound, redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { offerArtistFrom, offerDrafts, overlappingTours } from '../../../../src/bookings-offer';
import { PartyDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function PartyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; edit?: string }> }) {
  await requireBookingsAdmin();
  const [scene, profiles] = await Promise.all([loadBookingsScene(), loadArtistProfiles()]);
  if (!scene) {
    redirect('/');
  }
  const { id } = await params;
  const party = scene.parties.find((item) => item.id === id);
  if (!party) {
    notFound();
  }
  const query = await searchParams;
  const offers = overlappingTours(party, scene.desk.tours).map((tour) => {
    const profile = profiles.find((item) => item.id === tour.artistId);
    const artist = offerArtistFrom(profile, tour.artistId);
    const pitch = scene.desk.pitches.find((item) => item.tourId === tour.id && item.scenePartyId === party.id);
    return {
      tourId: tour.id,
      artistId: tour.artistId,
      artistName: artist.name,
      availability: tour.availability,
      drafts: offerDrafts(party, tour, artist),
      ...(pitch ? { status: pitch.status } : {}),
    };
  });
  return <PartyDesk party={party} version={scene.desk.version} notice={query.notice} editing={query.edit === '1'} offers={offers} />;
}
