import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const page = dirname(dirname(fileURLToPath(import.meta.url)));
const rosterFile = join(page, 'apps/bookings/public/data/roster.json');
const catalogFile = join(page, 'apps/one-pager/public/data/artists.json');
const roster = JSON.parse(readFileSync(rosterFile, 'utf8'));
const catalog = JSON.parse(readFileSync(catalogFile, 'utf8'));
const catalogById = new Map((catalog.artists ?? []).flatMap((artist) => (typeof artist.id === 'string' ? [[artist.id, artist]] : [])));
const pg = createRequire(join(page, 'apps/api/package.json'))('pg');
const client = new pg.Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'false' ? false : undefined,
});

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function missingList(value) {
  return !Array.isArray(value) || value.length === 0;
}

await client.connect();
let updated = 0;
for (const rosterEntry of roster.artists) {
  const id = text(rosterEntry.slug);
  if (!id) continue;
  const stored = catalogById.get(id) ?? {};
  const entry = {
    ...rosterEntry,
    ...stored,
    bio: {
      en: text(stored.bio) || text(rosterEntry.bio?.en),
      pt: text(stored.bioPt) || text(rosterEntry.bio?.pt),
    },
    links: { ...(rosterEntry.links ?? {}), ...(stored.links ?? {}) },
    sets: Array.isArray(stored.sets) && stored.sets.length > 0 ? stored.sets : rosterEntry.sets,
    releases: Array.isArray(stored.releases) && stored.releases.length > 0 ? stored.releases : rosterEntry.releases,
    projects: Array.isArray(stored.projects) && stored.projects.length > 0 ? stored.projects : rosterEntry.projects,
  };
  const row = await client.query('select document from artist where id = $1', [id]);
  const current = row.rows[0]?.document;
  if (!current || typeof current !== 'object') continue;
  const next = { ...current, id };
  let changed = false;
  const bio = entry.bio && typeof entry.bio === 'object' ? entry.bio : {};
  if (text(next.bio) === '' && text(bio.en) !== '') {
    next.bio = text(bio.en);
    changed = true;
  }
  if (text(next.bioPt) === '' && text(bio.pt) !== '') {
    next.bioPt = text(bio.pt);
    changed = true;
  }
  if (text(next.role) === '' && text(entry.role) !== '') {
    next.role = text(entry.role);
    changed = true;
  }
  if (text(next.base) === '' && text(entry.base) !== '') {
    next.base = text(entry.base);
    changed = true;
  }
  if (next.act !== 'dj' && next.act !== 'live' && (entry.act === 'dj' || entry.act === 'live')) {
    next.act = entry.act;
    changed = true;
  }
  if (next.tier !== 'founder' && next.tier !== 'roster' && (entry.tier === 'founder' || entry.tier === 'roster')) {
    next.tier = entry.tier;
    changed = true;
  }
  if (text(next.website) === '' && text(entry.website) !== '') {
    next.website = text(entry.website);
    changed = true;
  }
  if (text(next.instagram) === '' && text(entry.links?.instagram) !== '') {
    next.instagram = text(entry.links.instagram);
    changed = true;
  }
  if (text(next.soundcloud) === '' && text(entry.links?.soundcloud) !== '') {
    next.soundcloud = text(entry.links.soundcloud);
    changed = true;
  }
  const links = next.links && typeof next.links === 'object' ? { ...next.links } : {};
  for (const key of ['facebook', 'mixcloud', 'youtube', 'spotify', 'beatport', 'bandcamp', 'tiktok', 'pressKit']) {
    if (text(links[key]) === '' && text(entry.links?.[key]) !== '') {
      links[key] = text(entry.links[key]);
      changed = true;
    }
  }
  if (Object.keys(links).length > 0) next.links = links;
  for (const key of ['sets', 'releases', 'projects']) {
    if (missingList(next[key]) && Array.isArray(entry[key]) && entry[key].length > 0) {
      next[key] = entry[key];
      changed = true;
    }
  }
  if (text(next.photo) === '' && text(entry.image) !== '') {
    const match = /^\/artists\/([^/]+)\/avatar\.(png|jpe?g|webp)$/.exec(text(entry.image));
    if (match?.[1] === id) {
      next.photo = `/artist-portraits/${id}.${match[2] === 'jpeg' ? 'jpg' : match[2]}`;
      changed = true;
    }
  }
  if (!changed) continue;
  await client.query('update artist set name = $2, document = $3::jsonb where id = $1', [id, text(next.name) || id, JSON.stringify(next)]);
  updated += 1;
}
await client.end();
process.stdout.write(`filled ${updated}\n`);
