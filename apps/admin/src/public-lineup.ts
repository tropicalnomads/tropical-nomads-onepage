import type { Production } from 'tropical-nomads-shared';

export interface PublicLineupArtist {
  id?: string;
  name: string;
  country?: string;
  isoCountry?: string;
  flag?: string;
  genres?: readonly string[];
}

export interface PublicLineupStage {
  name: string;
  genres: string[];
  artists: { name: string; countryFlag?: string; startsAt?: string }[];
}

function fold(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/['’]/g, '').replace(/\s+/g, ' ');
}

function profileFor(name: string, artists: readonly PublicLineupArtist[], id?: string): PublicLineupArtist | undefined {
  const folded = fold(name);
  return (id ? artists.find((artist) => artist.id === id) : undefined)
    ?? artists.find((artist) => fold(artist.name) === folded);
}

function actNames(artistName: string): string[] {
  return artistName.split(/\s+b2b\s+/i).map((part) => part.replace(/\s*\([a-z]{2}\)\s*$/i, '').trim()).filter((part) => part !== '');
}

function namedSlot(artistName: string): boolean {
  const name = artistName.trim();
  return name !== '' && !/^(fim|end)$/i.test(name);
}

export function publicLineupFromProduction(
  production: Production,
  artists: readonly PublicLineupArtist[],
): { stages: PublicLineupStage[]; cardArtists: string[] } {
  const cardArtists: string[] = [];
  const stages = production.stages.flatMap((stage) => {
    const name = stage.name.trim();
    if (name === '') {
      return [];
    }
    const genres = new Set<string>();
    const lineupArtists = stage.slots.flatMap((slot) => {
      if (!namedSlot(slot.artistName)) {
        return [];
      }
      return actNames(slot.artistName).flatMap((actName, actIndex) => {
        const profile = profileFor(actName, artists, slot.artistIds?.[actIndex] || (actIndex === 0 ? slot.artistId : undefined));
        const publishedName = profile?.name ?? actName;
        if (!cardArtists.some((item) => item.localeCompare(publishedName, undefined, { sensitivity: 'accent' }) === 0)) {
          cardArtists.push(publishedName);
        }
        for (const genre of profile?.genres ?? []) {
          if (genre.trim() !== '') {
            genres.add(genre.trim());
          }
        }
        if (slot.genre.trim() !== '') {
          genres.add(slot.genre.trim());
        }
        const flag = profile?.flag?.trim() || profile?.country?.trim();
        return [{
          name: publishedName,
          ...(flag ? { countryFlag: flag } : {}),
          ...(slot.startsAt.trim() !== '' ? { startsAt: slot.startsAt.trim() } : {}),
        }];
      });
    });
    return lineupArtists.length === 0 ? [] : [{ name, genres: [...genres], artists: lineupArtists }];
  });
  return { stages, cardArtists };
}
