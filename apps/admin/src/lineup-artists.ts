import type { ArtistProfile } from '@web/artists/profile';

export type LineupArtist = Pick<ArtistProfile, 'id' | 'name' | 'country' | 'isoCountry' | 'flag' | 'genres'>;

function fold(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/['’]/g, '').replace(/\s+/g, ' ');
}

export function lineupArtist<T extends LineupArtist>(name: string, artists: readonly T[], id?: string): T | undefined {
  const folded = fold(name);
  const withoutCountry = folded.replace(/\s*\([a-z]{2}\)\s*$/, '').trim();
  return (id ? artists.find((artist) => artist.id === id && [folded, withoutCountry].includes(fold(artist.name)))
    ?? artists.find((artist) => artist.id === id) : undefined)
    ?? artists.find((artist) => fold(artist.name) === folded)
    ?? artists.find((artist) => fold(artist.name) === withoutCountry);
}

export function lineupActParts(name: string, artists: readonly LineupArtist[]): string[] {
  const separator = /\s+b2b\s+/i.test(name)
    ? /(\s+b2b\s+)/i
    : /(\s*,\s*|\s+&\s+)/;
  return lineupArtist(name, artists) ? [name] : name.split(separator);
}

export function lineupAct(part: string, artists: readonly LineupArtist[], id?: string) {
  const profile = lineupArtist(part, artists, id);
  const name = profile?.name ?? part.replace(/\s*\([a-z]{2}\)\s*$/i, '').trim();
  const key = profile ? `artist:${profile.id}` : `guest:${fold(name)}`;
  return { key, name, profile };
}

export function lineupGenres(profiles: readonly (LineupArtist | undefined)[]): string | undefined {
  const known = profiles.filter((profile) => profile !== undefined);
  return known.length ? [...new Set(known.flatMap((profile) => profile.genres))].join(' · ') : undefined;
}

export function lineupScheduleNames(
  stages: readonly { slots: readonly { artistName: string; artistId?: string; artistIds?: readonly string[] }[] }[],
  artists: readonly LineupArtist[],
): string[] {
  const names: string[] = [];
  for (const stage of stages) {
    for (const slot of stage.slots) {
      const parts = lineupActParts(slot.artistName, artists);
      for (let index = 0; index < parts.length; index += 2) {
        const act = lineupAct(parts[index] ?? '', artists, slot.artistIds?.[index / 2] || (index === 0 ? slot.artistId : undefined));
        if (act.name && !names.some((name) => name.localeCompare(act.name, undefined, { sensitivity: 'accent' }) === 0)) {
          names.push(act.name);
        }
      }
    }
  }
  return names;
}

export function artistBookingHref(base: string, key: string): string {
  return `${base}?${new URLSearchParams({ part: 'lineup', artist: key })}`;
}

export function artistProfileHref(act: { name: string; profile?: { id: string } | undefined }): string {
  return act.profile ? `/admin/artists/${act.profile.id}` : `/admin/artists/guest?${new URLSearchParams({ name: act.name })}`;
}
