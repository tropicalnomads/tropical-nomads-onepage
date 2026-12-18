import { artistIdFromName } from 'tropical-nomads-shared';

export const artistGroups = ['roster', 'partner', 'guest'] as const;
export type ArtistGroup = (typeof artistGroups)[number];

const knownPartners = new Set(['avan7', 'burn-in-noise']);

export function artistGroup(
  artist: { id: string; name: string },
  roster: ReadonlySet<string>,
  touring: ReadonlySet<string>,
): ArtistGroup {
  const nameId = artistIdFromName(artist.name);
  if (roster.has(artist.id) || roster.has(nameId)) return 'roster';
  return knownPartners.has(artist.id) || knownPartners.has(nameId) || touring.has(artist.id) ? 'partner' : 'guest';
}

export const artistGroupLabels = {
  en: { roster: 'Tropical Nomads roster', partner: 'Tour partners', guest: 'Event guests' },
  pt: { roster: 'Roster Tropical Nomads', partner: 'Artistas parceiros', guest: 'Convidados de eventos' },
};
