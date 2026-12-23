import {
  artistOfferDraft,
  rangesOverlap,
  tourWindow,
  type ArtistOfferDraft,
  type OfferArtist,
  type Locale,
  type SceneParty,
  type Tour,
} from 'tropical-nomads-shared';
import type { ArtistProfile } from '@web/artists/profile';

export function offerArtistFrom(profile: Pick<ArtistProfile, 'name' | 'soundcloud' | 'instagram' | 'website' | 'links'> | undefined, fallbackName: string): OfferArtist {
  return {
    name: profile?.name?.trim() || fallbackName,
    ...(profile?.links?.pressKit ? { pressKit: profile.links.pressKit } : {}),
    ...(profile?.soundcloud ? { soundcloud: profile.soundcloud } : {}),
    ...(profile?.instagram ? { instagram: profile.instagram } : {}),
    ...(profile?.website ? { website: profile.website } : {}),
  };
}

export function offerDrafts(
  party: SceneParty,
  tour: Tour,
  artist: OfferArtist,
): Record<Locale, ArtistOfferDraft> {
  return {
    en: artistOfferDraft(party, tour, artist, 'en'),
    pt: artistOfferDraft(party, tour, artist, 'pt'),
  };
}

export function overlappingTours(party: SceneParty, tours: readonly Tour[]): Tour[] {
  return tours
    .filter((tour) => {
      const window = tourWindow(tour);
      return rangesOverlap(window.startsOn, window.endsOn, party.startsOn, party.endsOn);
    })
    .sort((left, right) => tourWindow(left).startsOn.localeCompare(tourWindow(right).startsOn) || left.artistId.localeCompare(right.artistId));
}

export function offerMailHref(partyId: string, tourId: string): string {
  return `/bookings/mail?party=${encodeURIComponent(partyId)}&tour=${encodeURIComponent(tourId)}`;
}

export function groupByMonth<T extends { party: { startsOn: string } }>(rows: readonly T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const month = row.party.startsOn.slice(0, 7);
    const list = groups.get(month) ?? [];
    list.push(row);
    groups.set(month, list);
  }
  return [...groups.entries()];
}
