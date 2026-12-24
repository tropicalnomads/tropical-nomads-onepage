import { loadArtistProfiles } from '@web/artists/load';
import { loadBookingMail, loadBookingsScene, requireBookingsAdmin } from '../../../src/bookings-actions';
import { offerArtistFrom, offerDrafts, overlappingTours } from '../../../src/bookings-offer';
import { partyEmail } from '../../../src/bookings-outreach';
import { MailDesk } from '../../../src/components/MailDesk';

export const dynamic = 'force-dynamic';

export default async function BookingMailPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; party?: string; tour?: string; compose?: string }>;
}) {
  await requireBookingsAdmin();
  const [sends, query, scene, profiles] = await Promise.all([
    loadBookingMail(),
    searchParams,
    loadBookingsScene(),
    loadArtistProfiles(),
  ]);
  const party = query.party && scene ? scene.parties.find((item) => item.id === query.party) : undefined;
  const compose = query.compose === '1';
  const requestedTour = query.tour && scene ? scene.desk.tours.find((item) => item.id === query.tour) : undefined;
  const overlapping = party && scene && !compose ? overlappingTours(party, scene.desk.tours) : [];
  const tour = compose ? undefined : requestedTour ?? (overlapping.length === 1 ? overlapping[0] : undefined);
  const profile = tour ? profiles.find((item) => item.id === tour.artistId) : undefined;
  const drafts = party && tour ? offerDrafts(party, tour, offerArtistFrom(profile, tour.artistId)) : undefined;
  const tourChoices = party && !tour
    ? overlapping.map((item) => ({
        id: item.id,
        artist: profiles.find((profileItem) => profileItem.id === item.artistId)?.name ?? item.artistId,
      }))
    : [];
  return (
    <MailDesk
      sends={sends}
      initialTo={drafts?.en.to ?? (compose && party ? partyEmail(party) : query.to)}
      drafts={drafts}
      offer={party && tour ? { partyId: party.id, tourId: tour.id, artistId: tour.artistId, partyTitle: party.title, artistName: profile?.name ?? tour.artistId } : undefined}
      tourChoices={tourChoices}
      partyId={party?.id}
      backHref={tour ? `/bookings/tours/${tour.id}` : party ? `/bookings/parties/${party.id}` : undefined}
    />
  );
}
