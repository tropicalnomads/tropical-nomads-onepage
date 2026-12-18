import { foldName, rangesOverlap, type BookingsDesk, type SceneParty } from 'tropical-nomads-shared';

export function artistCommitments(desk: BookingsDesk, parties: readonly SceneParty[], artist: { id: string; name: string }): SceneParty[] {
  const tourIds = new Set(desk.tours.filter((tour) => tour.artistId === artist.id).map((tour) => tour.id));
  const booked = new Set(desk.pitches.filter((pitch) => pitch.status === 'booked' && tourIds.has(pitch.tourId)).map((pitch) => pitch.scenePartyId));
  const name = foldName(artist.name);
  return parties.filter((party) => booked.has(party.id) || (
    name !== '' && party.relationship === 'ours' && party.lineupNames.some((act) => foldName(act) === name)
  ));
}

export function dateConflict(party: SceneParty, commitments: readonly SceneParty[]): boolean {
  return commitments.some((gig) => gig.id !== party.id && rangesOverlap(gig.startsOn, gig.endsOn, party.startsOn, party.endsOn));
}
