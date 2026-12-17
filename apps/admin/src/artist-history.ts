import type { Production } from 'tropical-nomads-shared';
import { lineupAct, lineupActParts, type LineupArtist } from './lineup-artists.ts';

export interface ArtistParty {
  id: string;
  title: string;
  date: string;
  place: string;
  sets: { stage: string; startsAt: string }[];
  href: string;
}

export function artistParties(shows: readonly Production[], artist: { id: string; name: string }, catalog: readonly LineupArtist[]): ArtistParty[] {
  const parties: ArtistParty[] = [];
  for (const show of shows) {
    const sets: ArtistParty['sets'] = [];
    for (const stage of show.stages) {
      for (const slot of stage.slots) {
        const parts = lineupActParts(slot.artistName, catalog);
        for (let index = 0; index < parts.length; index += 2) {
          const act = lineupAct(parts[index] ?? '', catalog, slot.artistIds?.[index / 2] || (index === 0 ? slot.artistId : undefined));
          const sameName = act.name.localeCompare(artist.name, undefined, { sensitivity: 'accent' }) === 0;
          if (act.profile?.id === artist.id || sameName) {
            sets.push({ stage: stage.name, startsAt: slot.startsAt });
          }
        }
      }
    }
    if (sets.length === 0) {
      continue;
    }
    const booking = artist.id ? `artist:${artist.id}` : lineupAct(artist.name, []).key;
    const query = new URLSearchParams({ part: 'lineup', artist: booking });
    parties.push({
      id: show.partyId ?? show.id,
      title: show.title,
      date: show.dateStart,
      place: [show.venueName, show.city].filter((part) => part !== '').join(', '),
      sets,
      href: show.partyId ? `/admin/events/${show.partyId}?${query}` : `/production/${show.id}?${query}`,
    });
  }
  return parties.sort((left, right) => right.date.localeCompare(left.date) || left.title.localeCompare(right.title));
}

export function samePartyDay(left: Pick<ArtistParty, 'date' | 'place'>, right: Pick<ArtistParty, 'date' | 'place'>): boolean {
  if (left.date.slice(0, 10) !== right.date.slice(0, 10)) {
    return false;
  }
  const tokens = (place: string) => place.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 3);
  const known = new Set(tokens(right.place));
  return tokens(left.place).some((token) => known.has(token));
}
