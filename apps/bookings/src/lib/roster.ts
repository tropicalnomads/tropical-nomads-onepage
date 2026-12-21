export type ArtistTier = 'founder' | 'roster';

export type ArtistAct = 'live' | 'dj';

export interface LocalizedText {
  en: string;
  pt: string;
}

export type ArtistLanguage = keyof LocalizedText;

export function localize(text: LocalizedText, language: ArtistLanguage): string {
  return text[language] || text.en;
}

export interface ArtistLinks {
  instagram?: string;
  facebook?: string;
  soundcloud?: string;
  mixcloud?: string;
  youtube?: string;
  spotify?: string;
  beatport?: string;
  bandcamp?: string;
  tiktok?: string;
  pressKit?: string;
}

export interface ArtistContentLink {
  label: string;
  href: string;
  releasedAt?: string;
  badge?: string;
  image?: string;
}

export function sortContentLinksByDate(
  links: ReadonlyArray<ArtistContentLink> = [],
): ArtistContentLink[] {
  return [...links].sort((first, second) => {
    if (!first.releasedAt && !second.releasedAt) {
      return 0;
    }
    if (!first.releasedAt) {
      return 1;
    }
    if (!second.releasedAt) {
      return -1;
    }
    return second.releasedAt.localeCompare(first.releasedAt);
  });
}

export interface Artist {
  slug: string;
  name: string;
  role: string;
  base: string;
  isoCountry?: string;
  act: ArtistAct;
  genres: string[];
  bio: LocalizedText;
  image?: string;
  website?: string;
  links: ArtistLinks;
  sets?: ArtistContentLink[];
  releases?: ArtistContentLink[];
  projects?: ArtistContentLink[];
  tier: ArtistTier;
}

interface RosterFile {
  schemaVersion: number;
  artists: Artist[];
}

async function fetchJson<T>(path: string): Promise<T> {
  const url = `${path}?v=${__APP_VERSION__}`;
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}`);
  }
  return (await response.json()) as T;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function contentLinks(value: unknown): ArtistContentLink[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const links = value.flatMap((item) => {
    if (!isRecord(item) || text(item.label) === '' || text(item.href) === '') {
      return [];
    }
    return [{
      label: text(item.label),
      href: text(item.href),
      ...(text(item.releasedAt) ? { releasedAt: text(item.releasedAt) } : {}),
      ...(text(item.badge) ? { badge: text(item.badge) } : {}),
      ...(text(item.image) ? { image: text(item.image) } : {}),
    }];
  });
  return links.length > 0 ? links : undefined;
}

function catalogPhoto(photo: string, slug: string): string | undefined {
  if (photo === `/artists/media/${slug}`) {
    return `https://www.tropical-nomads.com${photo}`;
  }
  if (photo.startsWith('/artist-portraits/') || photo.startsWith('/artists/')) {
    return photo;
  }
  return undefined;
}

export function artistFromCatalog(value: unknown): Artist | undefined {
  if (!isRecord(value) || text(value.name) === '') {
    return undefined;
  }
  const slug = text(value.id) || slugify(text(value.name));
  const tier = value.tier === 'founder' || value.tier === 'roster' ? value.tier : undefined;
  if (!slug || !tier) {
    return undefined;
  }
  const links = isRecord(value.links) ? value.links : {};
  const image = catalogPhoto(text(value.photo), slug);
  const sets = contentLinks(value.sets);
  const releases = contentLinks(value.releases);
  const projects = contentLinks(value.projects);
  return {
    slug,
    name: text(value.name),
    role: text(value.role),
    base: text(value.base),
    ...(text(value.isoCountry) ? { isoCountry: text(value.isoCountry) } : {}),
    act: value.act === 'dj' ? 'dj' : 'live',
    genres: Array.isArray(value.genres) ? value.genres.filter((genre): genre is string => typeof genre === 'string' && genre.trim() !== '') : [],
    bio: { en: text(value.bio), pt: text(value.bioPt) || text(value.bio) },
    ...(image ? { image } : {}),
    ...(text(value.website) ? { website: text(value.website) } : {}),
    links: {
      ...(text(value.instagram) ? { instagram: text(value.instagram) } : {}),
      ...(text(links.facebook) ? { facebook: text(links.facebook) } : {}),
      ...(text(value.soundcloud) ? { soundcloud: text(value.soundcloud) } : {}),
      ...(text(links.mixcloud) ? { mixcloud: text(links.mixcloud) } : {}),
      ...(text(links.youtube) ? { youtube: text(links.youtube) } : {}),
      ...(text(links.spotify) ? { spotify: text(links.spotify) } : {}),
      ...(text(links.beatport) ? { beatport: text(links.beatport) } : {}),
      ...(text(links.bandcamp) ? { bandcamp: text(links.bandcamp) } : {}),
      ...(text(links.tiktok) ? { tiktok: text(links.tiktok) } : {}),
      ...(text(links.pressKit) ? { pressKit: text(links.pressKit) } : {}),
    },
    ...(sets ? { sets } : {}),
    ...(releases ? { releases } : {}),
    ...(projects ? { projects } : {}),
    tier,
  };
}

async function loadCatalogRoster(): Promise<Artist[]> {
  const response = await fetch(`${__API_BASE__}/artists`, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('Failed to fetch artists');
  }
  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body.artists)) {
    throw new Error('Failed to fetch artists');
  }
  return body.artists.flatMap((artist) => {
    const mapped = artistFromCatalog(artist);
    return mapped ? [mapped] : [];
  });
}

export async function loadRoster(): Promise<Artist[]> {
  try {
    const artists = await loadCatalogRoster();
    if (artists.length > 0) {
      return artists;
    }
  } catch {
    // The bundled roster keeps the public pages up when the catalog cannot be read.
  }
  const file = await fetchJson<RosterFile>('/data/roster.json');
  return file.artists;
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function findArtistBySlug(artists: Artist[], slug: string): Artist | undefined {
  return artists.find((artist) => artist.slug === slug);
}

export function getFounders(artists: Artist[]): Artist[] {
  return artists.filter((artist) => artist.tier === 'founder');
}

export function isNationalArtist(artist: Artist): boolean {
  return artist.isoCountry === 'BR';
}

export function flagFromIso(isoCountry?: string): string {
  if (!isoCountry || isoCountry.length !== 2) {
    return '🌍';
  }
  const code = isoCountry.toUpperCase();
  const base = 0x1f1e6;
  const first = code.charCodeAt(0) - 65;
  const second = code.charCodeAt(1) - 65;
  if (first < 0 || first > 25 || second < 0 || second > 25) {
    return '🌍';
  }
  return String.fromCodePoint(base + first, base + second);
}

export function artistInitials(name: string): string {
  return name
    .replace(/['’]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}
