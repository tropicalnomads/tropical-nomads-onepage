import { artistIdFromName, foldName, type BookingsDesk, type SceneParty } from 'tropical-nomads-shared';

type GigArtist = { id: string; name: string };
export type RosterGig = Pick<SceneParty, 'id' | 'title' | 'startsOn' | 'endsOn' | 'city' | 'country'> & {
  href: string;
  artists: Array<GigArtist & { onLineup: boolean; booked: boolean }>;
};

export function rosterGigs(desk: BookingsDesk, parties: readonly SceneParty[], roster: readonly GigArtist[], outsideEurope: readonly SceneParty[] = []): RosterGig[] {
  const rosterById = new Map(roster.map((artist) => [artist.id, artist]));
  const rosterByName = new Map<string, GigArtist[]>();
  for (const artist of roster) {
    const name = foldName(artist.name);
    if (name) rosterByName.set(name, [...(rosterByName.get(name) ?? []), artist]);
  }
  const tourArtists = new Map(desk.tours.map((tour) => [tour.id, tour.artistId]));
  const bookings = new Map<string, Set<string>>();
  for (const pitch of desk.pitches) {
    const artistId = tourArtists.get(pitch.tourId);
    if (pitch.status !== 'booked' || !artistId || !rosterById.has(artistId)) continue;
    const artists = bookings.get(pitch.scenePartyId) ?? new Set<string>();
    artists.add(artistId);
    bookings.set(pitch.scenePartyId, artists);
  }
  const globalIds = new Set(outsideEurope.map((party) => party.id));
  return [...parties, ...outsideEurope].flatMap(({ id, title, startsOn, endsOn, city, country, relationship, lineupNames, catalogPartyId }) => {
    const billed = new Set<string>();
    const guests: GigArtist[] = [];
    if (relationship === 'ours') {
      for (const name of lineupNames) {
        const candidates = rosterByName.get(foldName(name));
        if (candidates?.length === 1) {
          billed.add(candidates[0].id);
          continue;
        }
        if (candidates && candidates.length > 1) continue;
        const guestId = artistIdFromName(name);
        if (guestId && !guests.some((guest) => guest.id === guestId)) guests.push({ id: guestId, name });
      }
    }
    const booked = bookings.get(id);
    const artists = [...new Set([...billed, ...(booked ?? [])])].flatMap((artistId) => {
      const artist = rosterById.get(artistId);
      return artist ? [{ id: artist.id, name: artist.name, onLineup: billed.has(artistId), booked: booked?.has(artistId) ?? false }] : [];
    });
    for (const guest of guests) {
      if (!artists.some((artist) => artist.id === guest.id)) {
        artists.push({ id: guest.id, name: guest.name, onLineup: true, booked: false });
      }
    }
    artists.sort((left, right) => left.name.localeCompare(right.name));
    const href = globalIds.has(id) && catalogPartyId
      ? `/admin/events/${encodeURIComponent(catalogPartyId)}`
      : `/bookings/parties/${encodeURIComponent(id)}`;
    return artists.length ? [{ id, title, startsOn, endsOn, city, country, href, artists }] : [];
  }).sort((left, right) => left.startsOn.localeCompare(right.startsOn) || left.title.localeCompare(right.title));
}
