import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { mergeRosterArtists } = require('../packages/shared/src/schema/catalog.ts');
const page = dirname(dirname(fileURLToPath(import.meta.url)));
const workspace = dirname(page);
const catalogPath = join(page, 'apps/one-pager/public/data/artists.json');
const rosterPath = join(workspace, 'tropical-nomads-bookings/public/data/roster.json');
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
const roster = JSON.parse(readFileSync(rosterPath, 'utf8'));
catalog.artists = mergeRosterArtists(catalog.artists, roster.artists);
writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
const sourceRoot = join(workspace, 'tropical-nomads-bookings/public/artists');
const targets = [
  join(page, 'apps/bookings/public/artist-portraits'),
  join(page, 'apps/web/public/artist-portraits'),
];
let copied = 0;
for (const artist of roster.artists) {
  const image = typeof artist.image === 'string' ? artist.image : '';
  const match = new RegExp(`^/artists/${artist.slug}/avatar\\.(png|jpe?g|webp)$`).exec(image);
  if (!match) continue;
  const extension = match[1] === 'jpeg' ? 'jpg' : match[1];
  const source = join(sourceRoot, artist.slug, `avatar.${match[1] === 'jpg' ? 'jpg' : match[1]}`);
  const file = existsSync(source) ? source : join(sourceRoot, artist.slug, `avatar.${extension}`);
  if (!existsSync(file)) continue;
  for (const target of targets) {
    mkdirSync(target, { recursive: true });
    copyFileSync(file, join(target, `${artist.slug}.${extension}`));
  }
  copied += 1;
}
process.stdout.write(`roster merged, portraits ${copied}\n`);
if (existsSync(join(page, '.env'))) {
  process.loadEnvFile(join(page, '.env'));
  const pg = createRequire(join(page, 'apps/api/package.json'))('pg');
  const client = new pg.Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'false' ? false : undefined,
  });
  await client.connect();
  let updated = 0;
  for (const artist of catalog.artists) {
    if (typeof artist.id !== 'string' || (artist.role === undefined && artist.sets === undefined && artist.bioPt === undefined)) continue;
    const result = await client.query('update artist set document = $2::jsonb where id = $1', [artist.id, JSON.stringify(artist)]);
    updated += result.rowCount ?? 0;
  }
  await client.end();
  process.stdout.write(`database rows ${updated}\n`);
}
