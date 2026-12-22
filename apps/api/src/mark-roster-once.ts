import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveArtistProfile } from './artists.ts';
import { readStoredArtist } from './sql-store.ts';

const envFile = join(dirname(fileURLToPath(import.meta.url)), '../../../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

async function markRoster(id: string, extras: Record<string, unknown>): Promise<void> {
  const existing = await readStoredArtist(id);
  if (!existing) {
    throw new Error(`artist missing: ${id}`);
  }
  const links = typeof existing.links === 'object' && existing.links !== null && !Array.isArray(existing.links)
    ? existing.links as Record<string, unknown>
    : {};
  await saveArtistProfile({
    id,
    name: text(existing.name),
    country: text(existing.country),
    isoCountry: text(existing.isoCountry),
    genres: Array.isArray(existing.genres) ? existing.genres : [],
    bio: text(existing.bio),
    bioPt: text(existing.bioPt),
    role: 'Artist',
    base: text(existing.base) || text(extras.base),
    youtube: text(links.youtube),
    pressKit: text(links.pressKit),
    soundcloud: text(existing.soundcloud),
    instagram: text(existing.instagram),
    website: text(existing.website),
    facebook: text(links.facebook),
    mixcloud: text(links.mixcloud),
    spotify: text(links.spotify),
    beatport: text(links.beatport),
    bandcamp: text(links.bandcamp),
    tiktok: text(links.tiktok),
    act: extras.act,
    tier: 'roster',
    imageAction: 'keep',
  });
}

await markRoster('fnx', { act: 'live', base: 'Brazil' });
await markRoster('sollus-live', { act: 'live', base: 'Brazil' });
process.stdout.write('marked fnx and sollus-live as roster\n');
