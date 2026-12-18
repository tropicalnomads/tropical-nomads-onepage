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

export async function loadRoster(): Promise<Artist[]> {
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
