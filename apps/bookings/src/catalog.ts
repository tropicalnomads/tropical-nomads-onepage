import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArtist, type Artist } from 'tropical-nomads-shared';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function rosterArtists(body: unknown): Artist[] {
  if (!isRecord(body) || !Array.isArray(body.artists)) return [];
  const artists: Artist[] = [];
  for (const item of body.artists) {
    const parsed = parseArtist(item);
    if (!parsed.ok || (parsed.value.tier === undefined && parsed.value.role === undefined)) continue;
    artists.push(parsed.value);
  }
  return artists.sort((left, right) => left.name.localeCompare(right.name));
}

export async function loadRoster(): Promise<Artist[]> {
  const origin = process.env.API_BASE_URL?.trim();
  if (origin) {
    try {
      const response = await fetch(new URL('/artists', origin), { cache: 'no-store' });
      if (response.ok) return rosterArtists(await response.json());
    } catch {
      // The published catalog file is the fallback when the API is not running.
    }
  }
  const file = join(process.cwd(), '../../apps/one-pager/public/data/artists.json');
  return rosterArtists(JSON.parse(readFileSync(file, 'utf8')));
}

export function artistPortrait(artist: Artist): string | undefined {
  return artist.photo;
}
