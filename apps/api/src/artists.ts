import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  applyPressKits,
  artistIdFromName,
  harvestedPressKits2026,
  httpsProfileUrl,
  soundCloudPlayerUrl,
  type HarvestedPressKit,
  type PressKitArtist,
  type PressKitReport,
} from 'tropical-nomads-shared';
import { usingDatabase } from './database.ts';
import { publishedDataDirectory, readCatalog } from './published.ts';
import { loadCatalogImages } from './s3-load.ts';
import { insertStoredArtist, queueDatabase, readStoredArtist, readStoredCatalog, upsertStoredArtist } from './sql-store.ts';

export interface ArtistSaveInput {
  id: string;
  name: string;
  country: string;
  livesIn?: string;
  isoCountry?: string;
  genres: string[];
  bio: string;
  bioPt: string;
  role: string;
  base: string;
  youtube: string;
  pressKit: string;
  soundcloud: string;
  instagram: string;
  website: string;
  facebook?: string;
  mixcloud?: string;
  spotify?: string;
  beatport?: string;
  bandcamp?: string;
  tiktok?: string;
  act?: 'dj' | 'live' | '';
  tier?: 'founder' | 'roster' | '';
  sets?: ArtistContentSave[];
  releases?: ArtistContentSave[];
  projects?: ArtistContentSave[];
  imageAction: 'keep' | 'replace' | 'remove';
  imageBytes?: Uint8Array;
}

export interface ArtistContentSave {
  label: string;
  href: string;
  badge?: string;
  releasedAt?: string;
  image?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanLine(value: string, max: number): string {
  const text = value.trim();
  if (text.length > max || /[\u0000-\u001f]/.test(text)) {
    throw new Error('artist was not saved');
  }
  return text;
}

function readIsoCountry(value: Record<string, unknown>): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, 'isoCountry')) {
    return undefined;
  }
  if (typeof value.isoCountry !== 'string') {
    throw new Error('artist was not saved');
  }
  const iso = value.isoCountry.trim().toUpperCase();
  if (iso !== '' && !/^[A-Z]{2}$/.test(iso)) {
    throw new Error('artist was not saved');
  }
  return iso;
}

function optionalHttps(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error('artist was not saved');
  }
  const text = value.trim();
  if (text === '') {
    return '';
  }
  const href = httpsProfileUrl(text);
  if (!href) {
    throw new Error('artist was not saved');
  }
  return href;
}

function contentImage(value: string): string | undefined {
  const text = value.trim();
  if (text === '') {
    return undefined;
  }
  if (text.startsWith('/artists/') && !text.includes('..') && text.length <= 200) {
    return text;
  }
  return httpsProfileUrl(text);
}

function contentList(value: unknown): ArtistContentSave[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value) || value.length > 40) {
    throw new Error('artist was not saved');
  }
  const links: ArtistContentSave[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.label !== 'string' || typeof item.href !== 'string') {
      throw new Error('artist was not saved');
    }
    const label = cleanLine(item.label, 120);
    const href = httpsProfileUrl(item.href.trim());
    if (label === '' || !href) {
      throw new Error('artist was not saved');
    }
    const badge = typeof item.badge === 'string' ? cleanLine(item.badge, 40) : '';
    const releasedAt = typeof item.releasedAt === 'string' ? cleanLine(item.releasedAt, 32) : '';
    const image = typeof item.image === 'string' ? contentImage(item.image) : undefined;
    if (typeof item.image === 'string' && item.image.trim() !== '' && !image) {
      throw new Error('artist was not saved');
    }
    links.push({
      label,
      href,
      ...(badge ? { badge } : {}),
      ...(releasedAt ? { releasedAt } : {}),
      ...(image ? { image } : {}),
    });
  }
  return links;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const genres: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      throw new Error('artist was not saved');
    }
    const text = cleanLine(item, 40);
    if (text !== '') {
      genres.push(text);
    }
  }
  if (genres.length > 12) {
    throw new Error('artist was not saved');
  }
  return genres;
}

export function readArtistSave(value: unknown): ArtistSaveInput {
  if (!isRecord(value) || typeof value.name !== 'string') {
    throw new Error('artist was not saved');
  }
  const name = cleanLine(value.name, 80);
  if (name === '') {
    throw new Error('artist was not saved');
  }
  const requestedId = typeof value.id === 'string' && value.id.trim() !== '' ? value.id.trim() : artistIdFromName(name);
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(requestedId)) {
    throw new Error('artist was not saved');
  }
  const country = typeof value.country === 'string' ? cleanLine(value.country, 80) : '';
  const livesIn = typeof value.livesIn === 'string' ? cleanLine(value.livesIn, 120) : undefined;
  const isoCountry = readIsoCountry(value);
  const bio = typeof value.bio === 'string' ? value.bio : '';
  const bioPt = typeof value.bioPt === 'string' ? value.bioPt : '';
  if (bio.length > 8000 || bioPt.length > 8000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(bio) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(bioPt)) {
    throw new Error('artist was not saved');
  }
  const role = typeof value.role === 'string' ? cleanLine(value.role, 120) : '';
  const base = typeof value.base === 'string' ? cleanLine(value.base, 120) : '';
  const youtube = typeof value.youtube === 'string' ? value.youtube.trim() : '';
  const pressKit = typeof value.pressKit === 'string' ? value.pressKit.trim() : '';
  if (youtube !== '' && !httpsProfileUrl(youtube)) throw new Error('artist was not saved');
  if (pressKit !== '' && !httpsProfileUrl(pressKit)) throw new Error('artist was not saved');
  const soundcloud = typeof value.soundcloud === 'string' ? value.soundcloud.trim() : '';
  const instagram = typeof value.instagram === 'string' ? value.instagram.trim() : '';
  const website = typeof value.website === 'string' ? value.website.trim() : '';
  if (soundcloud !== '' && !soundCloudPlayerUrl(soundcloud)) {
    throw new Error('artist was not saved');
  }
  if (instagram !== '' && !httpsProfileUrl(instagram, 'instagram.com')) {
    throw new Error('artist was not saved');
  }
  if (website !== '' && !httpsProfileUrl(website)) {
    throw new Error('artist was not saved');
  }
  const imageAction = value.imageAction === 'replace' || value.imageAction === 'remove' || value.imageAction === 'keep' ? value.imageAction : 'keep';
  const imageBase64 = typeof value.imageBase64 === 'string' ? value.imageBase64 : '';
  const act = value.act === undefined ? undefined : value.act === 'dj' || value.act === 'live' || value.act === '' ? value.act : undefined;
  const tier = value.tier === undefined ? undefined : value.tier === 'founder' || value.tier === 'roster' || value.tier === '' ? value.tier : undefined;
  if (value.act !== undefined && act === undefined) throw new Error('artist was not saved');
  if (value.tier !== undefined && tier === undefined) throw new Error('artist was not saved');
  return {
    id: requestedId,
    name,
    country,
    ...(livesIn === undefined ? {} : { livesIn }),
    ...(isoCountry === undefined ? {} : { isoCountry }),
    genres: stringList(value.genres),
    bio: bio.trim(),
    bioPt: bioPt.trim(),
    role,
    base,
    youtube: youtube === '' ? '' : (httpsProfileUrl(youtube) ?? ''),
    pressKit: pressKit === '' ? '' : (httpsProfileUrl(pressKit) ?? ''),
    soundcloud,
    instagram: instagram === '' ? '' : (httpsProfileUrl(instagram, 'instagram.com') ?? ''),
    website: website === '' ? '' : (httpsProfileUrl(website) ?? ''),
    ...(optionalHttps(value.facebook) === undefined ? {} : { facebook: optionalHttps(value.facebook) }),
    ...(optionalHttps(value.mixcloud) === undefined ? {} : { mixcloud: optionalHttps(value.mixcloud) }),
    ...(optionalHttps(value.spotify) === undefined ? {} : { spotify: optionalHttps(value.spotify) }),
    ...(optionalHttps(value.beatport) === undefined ? {} : { beatport: optionalHttps(value.beatport) }),
    ...(optionalHttps(value.bandcamp) === undefined ? {} : { bandcamp: optionalHttps(value.bandcamp) }),
    ...(optionalHttps(value.tiktok) === undefined ? {} : { tiktok: optionalHttps(value.tiktok) }),
    ...(act === undefined ? {} : { act }),
    ...(tier === undefined ? {} : { tier }),
    ...(contentList(value.sets) === undefined ? {} : { sets: contentList(value.sets) }),
    ...(contentList(value.releases) === undefined ? {} : { releases: contentList(value.releases) }),
    ...(contentList(value.projects) === undefined ? {} : { projects: contentList(value.projects) }),
    imageAction: imageBase64 !== '' ? 'replace' : imageAction,
  };
}

export function withProfile(existing: Record<string, unknown>, input: ArtistSaveInput): Record<string, unknown> {
  const next: Record<string, unknown> = { ...existing, id: input.id, name: input.name };
  if (input.country === '') {
    delete next.country;
  } else {
    next.country = input.country;
  }
  if (input.livesIn === '') {
    delete next.livesIn;
  } else if (input.livesIn !== undefined) {
    next.livesIn = input.livesIn;
  }
  if (input.isoCountry === '') {
    delete next.isoCountry;
    delete next.countryFlag;
  } else if (input.isoCountry) {
    next.isoCountry = input.isoCountry;
    next.countryFlag = input.isoCountry;
  }
  next.genres = input.genres;
  if (input.bio === '') delete next.bio;
  else next.bio = input.bio;
  if (input.bioPt === '') delete next.bioPt;
  else next.bioPt = input.bioPt;
  if (input.role === '') delete next.role;
  else next.role = input.role;
  if (input.base === '') delete next.base;
  else next.base = input.base;
  const links = isRecord(next.links) ? { ...next.links } : {};
  if (input.youtube === '') delete links.youtube;
  else links.youtube = input.youtube;
  if (input.pressKit === '') delete links.pressKit;
  else links.pressKit = input.pressKit;
  for (const key of ['facebook', 'mixcloud', 'spotify', 'beatport', 'bandcamp', 'tiktok'] as const) {
    const value = input[key];
    if (value === undefined) continue;
    if (value === '') delete links[key];
    else links[key] = value;
  }
  if (Object.keys(links).length === 0) delete next.links;
  else next.links = links;
  if (input.act === '') delete next.act;
  else if (input.act) next.act = input.act;
  if (input.tier === '') delete next.tier;
  else if (input.tier) next.tier = input.tier;
  if (input.sets) {
    if (input.sets.length === 0) delete next.sets;
    else next.sets = input.sets;
  }
  if (input.releases) {
    if (input.releases.length === 0) delete next.releases;
    else next.releases = input.releases;
  }
  if (input.projects) {
    if (input.projects.length === 0) delete next.projects;
    else next.projects = input.projects;
  }
  if (input.soundcloud === '') {
    delete next.soundcloud;
  } else {
    next.soundcloud = input.soundcloud;
  }
  if (input.instagram === '') {
    delete next.instagram;
  } else {
    next.instagram = input.instagram;
  }
  if (input.website === '') {
    delete next.website;
  } else {
    next.website = input.website;
  }
  const photo = typeof next.photo === 'string' ? next.photo : '';
  switch (input.imageAction) {
    case 'keep':
      break;
    case 'replace':
      next.photo = `/artists/media/${input.id}`;
      break;
    case 'remove':
      if (photo.startsWith('/artists/media/')) {
        delete next.photo;
      }
      break;
    default: {
      const unexpected: never = input.imageAction;
      throw new Error(unexpected);
    }
  }
  return next;
}

async function storePhoto(input: ArtistSaveInput, bytes?: Uint8Array): Promise<void> {
  if (input.imageAction === 'keep') {
    return;
  }
  const { deleteCatalogImage, putCatalogImage } = await loadCatalogImages();
  switch (input.imageAction) {
    case 'remove':
      if (input.id) {
        await deleteCatalogImage('artist', input.id);
      }
      return;
    case 'replace':
      if (!input.id || !bytes) {
        throw new Error('artist was not saved');
      }
      await putCatalogImage('artist', input.id, bytes);
      return;
    default: {
      const unexpected: never = input.imageAction;
      throw new Error(unexpected);
    }
  }
}

async function artistWrite(value: unknown) {
  const input = readArtistSave(value);
  if (!usingDatabase() || !input.id) {
    throw new Error('artist was not saved');
  }
  const imageBase64 = isRecord(value) && typeof value.imageBase64 === 'string' ? value.imageBase64 : '';
  const bytes = imageBase64 === '' ? undefined : (await loadCatalogImages()).decodeCatalogImage(imageBase64);
  return { input, bytes };
}

export async function createArtistProfile(value: unknown): Promise<{ id: string } | { exists: true }> {
  if (!isRecord(value) || 'id' in value) {
    throw new Error('artist was not saved');
  }
  const { input, bytes } = await artistWrite(value);
  const inserted = await queueDatabase(() => insertStoredArtist(withProfile({}, input), () => storePhoto(input, bytes)));
  return inserted ? { id: input.id } : { exists: true };
}

export async function saveArtistProfile(value: unknown): Promise<{ id: string }> {
  const { input, bytes } = await artistWrite(value);
  await queueDatabase(async () => {
    const existing = await readStoredArtist(input.id ?? '');
    const document = withProfile(existing ?? {}, input);
    await upsertStoredArtist(document);
    await storePhoto(input, bytes);
  });
  return { id: input.id };
}

function artistsFilePath(): string {
  return join(publishedDataDirectory(), 'artists.json');
}

function asPressKitArtist(value: unknown): PressKitArtist | undefined {
  if (!isRecord(value) || typeof value.name !== 'string' || value.name.trim() === '') {
    return undefined;
  }
  return value as PressKitArtist;
}

export function patchArtistPressKit(
  existing: Record<string, unknown>,
  pressKit: string,
  replaceExisting = false,
): Record<string, unknown> {
  const href = httpsProfileUrl(pressKit);
  if (!href) {
    throw new Error('artist was not saved');
  }
  const name = typeof existing.name === 'string' ? existing.name : '';
  const id = typeof existing.id === 'string' && existing.id.trim() !== '' ? existing.id.trim() : artistIdFromName(name);
  const links = isRecord(existing.links) ? { ...existing.links } : {};
  const current = typeof links.pressKit === 'string' ? links.pressKit.trim() : '';
  if (!replaceExisting && current !== '' && current !== href) {
    return { ...existing, id };
  }
  links.pressKit = href;
  return { ...existing, id, links };
}

export async function saveArtistPressKit(id: string, pressKit: string): Promise<void> {
  if (usingDatabase()) {
    await queueDatabase(async () => {
      const existing = await readStoredArtist(id);
      if (!existing) throw new Error('artist was not saved');
      await upsertStoredArtist(patchArtistPressKit(existing, pressKit, true));
    });
    return;
  }
  const envelope = readCatalog('artists');
  if (!isRecord(envelope) || !Array.isArray(envelope.artists)) throw new Error('artist was not saved');
  const index = envelope.artists.findIndex((item) => {
    const artist = asPressKitArtist(item);
    if (!artist) return false;
    const storedId = typeof artist.id === 'string' ? artist.id.trim() : '';
    return (storedId || artistIdFromName(artist.name)) === id;
  });
  const artist = asPressKitArtist(envelope.artists[index]);
  if (!artist) throw new Error('artist was not saved');
  const artists: unknown[] = [...envelope.artists];
  artists[index] = patchArtistPressKit(artist, pressKit, true);
  writeArtistsJson(envelope, artists);
}

async function loadPressKitArtists(): Promise<{ envelope: Record<string, unknown>; artists: PressKitArtist[] }> {
  if (usingDatabase()) {
    const stored = await readStoredCatalog('artists');
    if (!isRecord(stored) || !Array.isArray(stored.artists)) {
      throw new Error('artists catalog is not the published envelope');
    }
    return {
      envelope: stored,
      artists: stored.artists.flatMap((item) => {
        const artist = asPressKitArtist(item);
        return artist ? [artist] : [];
      }),
    };
  }
  const stored = readCatalog('artists');
  if (!isRecord(stored) || !Array.isArray(stored.artists)) {
    throw new Error('artists catalog is not the published envelope');
  }
  return {
    envelope: stored,
    artists: stored.artists.flatMap((item) => {
      const artist = asPressKitArtist(item);
      return artist ? [artist] : [];
    }),
  };
}

function writeArtistsJson(envelope: Record<string, unknown>, artists: readonly unknown[]): void {
  const path = artistsFilePath();
  mkdirSync(dirname(path), { recursive: true });
  const next = {
    ...envelope,
    count: artists.length,
    artists,
  };
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

export async function harvestArtistPressKits(
  harvested: readonly HarvestedPressKit[] = harvestedPressKits2026,
): Promise<PressKitReport> {
  const loaded = await loadPressKitArtists();
  const applied = applyPressKits(loaded.artists, harvested);
  writeArtistsJson(loaded.envelope, applied.artists);
  if (usingDatabase()) {
    await queueDatabase(async () => {
      for (const artist of applied.artists) {
        const id = typeof artist.id === 'string' && artist.id.trim() !== '' ? artist.id : artistIdFromName(artist.name);
        const existing = await readStoredArtist(id);
        const harvested = typeof artist.links?.pressKit === 'string' ? artist.links.pressKit : '';
        if (existing) {
          const next = harvested === '' ? { ...existing, id } : patchArtistPressKit({ ...existing, id }, harvested);
          await upsertStoredArtist(next);
        } else if (harvested !== '') {
          await upsertStoredArtist({ ...artist, id });
        }
      }
    });
  }
  return applied.report;
}

export function readArtistsJson(): unknown {
  return JSON.parse(readFileSync(artistsFilePath(), 'utf8'));
}
