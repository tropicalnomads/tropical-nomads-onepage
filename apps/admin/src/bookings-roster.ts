import { tourWindow, type BoardArtist, type Tour } from 'tropical-nomads-shared';
import { artistGroup, type ArtistGroup } from './artist-groups';

export function groupArtistCatalog<T extends { id: string; name: string; tier?: string; role?: string }>(profiles: readonly T[], tours: readonly { artistId: string }[]): (T & { group: ArtistGroup })[] {
  const ids = new Set(profiles.filter((artist) => artist.tier === 'founder' || artist.tier === 'roster' || (artist.role ?? '') !== '').map((artist) => artist.id));
  const touring = new Set(tours.map((tour) => tour.artistId));
  return profiles.map((artist) => ({ ...artist, group: artistGroup(artist, ids, touring) }));
}

export function rosterForBoard(profiles: readonly BoardArtist[], tours: readonly { artistId: string }[]): BoardArtist[] {
  const artists = groupArtistCatalog(profiles, tours)
    .filter((artist) => artist.group !== 'guest')
    .map(({ id, name, genres }) => ({ id, name, genres }));
  const seen = new Set(artists.map((artist) => artist.id));
  for (const { artistId } of tours) {
    if (seen.has(artistId)) continue;
    artists.push({ id: artistId, name: artistId, genres: [] });
    seen.add(artistId);
  }
  return artists.sort((left, right) => left.name.localeCompare(right.name));
}

export function nextToursByArtist(tours: readonly Tour[], today: string): Map<string, Tour> {
  const next = new Map<string, Tour>();
  for (const tour of tours) {
    const window = tourWindow(tour);
    if (window.endsOn < today) continue;
    const existing = next.get(tour.artistId);
    if (!existing || window.startsOn < tourWindow(existing).startsOn) next.set(tour.artistId, tour);
  }
  return next;
}
