import { bookingsRosterIds } from '@web/artists/bookings';
import type { BoardArtist } from 'tropical-nomads-shared';

export function rosterForBoard(
  profiles: readonly { id: string; name: string; genres: readonly string[] }[],
  tours: readonly { artistId: string }[],
): BoardArtist[] {
  const ids = new Set(bookingsRosterIds());
  const touring = new Set(tours.map((tour) => tour.artistId));
  const artists = profiles
    .filter((artist) => ids.has(artist.id) || touring.has(artist.id))
    .map((artist) => ({ id: artist.id, name: artist.name, genres: artist.genres }));
  const seen = new Set(artists.map((artist) => artist.id));
  for (const id of touring) {
    if (!seen.has(id)) {
      artists.push({ id, name: id, genres: [] });
    }
  }
  return artists.sort((left, right) => left.name.localeCompare(right.name));
}
