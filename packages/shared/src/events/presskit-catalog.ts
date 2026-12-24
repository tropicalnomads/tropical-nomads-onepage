import { artistIdFromName } from './artist-profile.ts';

export interface PressKitArtist {
  id?: string;
  name: string;
  country?: string;
  isoCountry?: string;
  countryFlag?: string;
  genres?: readonly string[];
  links?: { pressKit?: string; [key: string]: unknown };
  [key: string]: unknown;
}

export interface HarvestedPressKit {
  name: string;
  url: string;
  country?: string;
}

export interface PressKitConflict {
  name: string;
  kept: string;
  harvested: string;
}

export interface PressKitReport {
  attached: string[];
  created: string[];
  skippedExtras: string[];
  emptyFiles: string[];
  conflicts: PressKitConflict[];
}

const extras = new Set([
  'body painting',
  'chai shop',
  'decoration',
  'decoracao',
  'psychedelic shop',
  'logos',
  'logo',
  'save the date',
  'tickets',
  'ingressos',
  'alimentacao',
  'live paint',
  'feira mix',
  'adesivos',
  'copo',
  'pulseira',
  'templates',
  'timeline',
  'contagem regressiva',
  'sorteio',
  'intervencao',
  'tenda de cura',
  'audiovisual',
  'campanha beneficente',
  'central de carona',
  'excursoes',
  'promoters',
  'reducao de danos',
  'som headroom',
  'pode e nao pode',
  'evento limitado',
  'cadastro excursoes',
  'lineup completa',
  'lineup primeira etapa',
  'etapa 1 lineup',
  'etapa 2 lineup',
]);

const aliases: Record<string, string> = {
  octo: 'octo',
  'doce vita': 'dolce vita',
  'cosmic brother project': 'cosmic brothers project',
  'psycho meiko': 'psychomeiko',
  niahm: 'niamh',
  imniamh: 'niamh',
  jamds: 'jamsd',
  valkyrie: 'valkyria',
  'shivaion in dub': 'shivaion',
  'middle d': 'middle d',
  teejota: 'teejota',
  cyk: 'cyk',
  'marcio tps': 'marcio tps',
};

const countryNames: Record<string, string> = {
  BR: 'Brazil',
  IE: 'Ireland',
  NL: 'Netherlands',
  DE: 'Germany',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  GR: 'Greece',
  PT: 'Portugal',
  FR: 'France',
  PL: 'Poland',
};

export function foldPressKitName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.(txt|pdf|lnk)$/i, '')
    .replace(/[✅🆗✓✔]/g, '')
    .replace(/^\d+(?:\.\d+)?\.\s*/, '')
    .replace(/^dj\s*[-–]\s*/i, '')
    .replace(/\s*\([a-z]{2}\)\s*$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function canonicalPressKitName(value: string): string {
  const folded = foldPressKitName(value);
  return aliases[folded] ?? folded;
}

export function isPressKitExtra(name: string): boolean {
  const folded = foldPressKitName(name);
  if (folded === '') {
    return true;
  }
  if (extras.has(folded)) {
    return true;
  }
  return [...extras].some((extra) => folded === extra || folded.startsWith(`${extra} `) || folded.endsWith(` ${extra}`));
}

export function countryFromHarvestName(name: string): string | undefined {
  const match = /\(([A-Za-z]{2})\)\s*(?:\.(?:txt|pdf|lnk))?$/i.exec(name.trim());
  if (!match) {
    return undefined;
  }
  return match[1]?.toUpperCase();
}

export function samePressKitUrl(left: string, right: string): boolean {
  return normalizePressKitUrl(left) === normalizePressKitUrl(right);
}

function normalizePressKitUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    url.hash = '';
    const drop = ['usp', 'usp_sharing', 'usp_drive_link', 'dl', 'e', 'st'];
    for (const key of drop) {
      url.searchParams.delete(key);
    }
    const driveFolder = /\/(?:drive\/(?:u\/\d+\/)?folders|file\/d)\/([A-Za-z0-9_-]+)/.exec(url.pathname);
    if (driveFolder?.[1] && url.hostname.includes('drive.google.com')) {
      return `drive:${driveFolder[1]}`;
    }
    return `${url.hostname}${url.pathname}${url.search}`.replace(/\/$/, '').toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && value.length <= 500;
  } catch {
    return false;
  }
}

function b2bParts(name: string): string[] | undefined {
  const cleaned = name.replace(/\.(txt|pdf|lnk)$/i, '').trim();
  if (!/\sb2b\s/i.test(cleaned)) {
    return undefined;
  }
  return cleaned.split(/\s+b2b\s+/i).map((part) => part.trim()).filter((part) => part !== '');
}

function artistKeys(artist: PressKitArtist): string[] {
  const keys = [canonicalPressKitName(artist.name)];
  if (artist.id) {
    keys.push(canonicalPressKitName(artist.id.replace(/-/g, ' ')));
  }
  return keys;
}

function findArtists(artists: readonly PressKitArtist[], name: string): PressKitArtist[] {
  const key = canonicalPressKitName(name);
  if (key === '') {
    return [];
  }
  return artists.filter((artist) => artistKeys(artist).includes(key) || foldPressKitName(artist.name) === foldPressKitName(name));
}

function withPressKit(artist: PressKitArtist, url: string): PressKitArtist {
  const links = { ...(artist.links ?? {}), pressKit: url };
  const next: PressKitArtist = { ...artist, links };
  if (!next.id || next.id.trim() === '') {
    next.id = artistIdFromName(artist.name);
  }
  return next;
}

function thinArtist(kit: HarvestedPressKit): PressKitArtist {
  const iso = (kit.country ?? countryFromHarvestName(kit.name) ?? '').toUpperCase();
  const name = kit.name.replace(/\.(txt|pdf|lnk)$/i, '').replace(/\s*\([A-Za-z]{2}\)\s*$/, '').trim();
  const artist: PressKitArtist = {
    id: artistIdFromName(name),
    name,
    links: { pressKit: kit.url },
  };
  if (iso !== '') {
    artist.isoCountry = iso;
    const country = countryNames[iso];
    if (country) {
      artist.country = country;
    }
  }
  return artist;
}

function existingKit(artist: PressKitArtist): string {
  const value = artist.links?.pressKit;
  return typeof value === 'string' ? value.trim() : '';
}

export function applyPressKits(
  artists: readonly PressKitArtist[],
  harvested: readonly HarvestedPressKit[],
): { artists: PressKitArtist[]; report: PressKitReport } {
  const next = artists.map((artist) => ({ ...artist, ...(artist.links ? { links: { ...artist.links } } : {}) }));
  const report: PressKitReport = { attached: [], created: [], skippedExtras: [], emptyFiles: [], conflicts: [] };
  const ownFiles = new Set(
    harvested
      .filter((kit) => kit.url.trim() !== '' && !b2bParts(kit.name) && !isPressKitExtra(kit.name))
      .map((kit) => canonicalPressKitName(kit.name)),
  );

  for (const kit of harvested) {
    const url = kit.url.trim();
    const label = kit.name.trim();
    if (label === '') {
      continue;
    }
    if (isPressKitExtra(label)) {
      report.skippedExtras.push(label);
      continue;
    }
    if (url === '') {
      report.emptyFiles.push(label);
      continue;
    }
    if (!isHttpsUrl(url)) {
      report.emptyFiles.push(label);
      continue;
    }
    const parts = b2bParts(label);
    if (parts) {
      const named = parts.filter((part) => ownFiles.has(canonicalPressKitName(part)) || findArtists(next, part).length > 0);
      if (named.length === 0) {
        report.skippedExtras.push(label);
        continue;
      }
      for (const part of named) {
        attachOne(next, { ...kit, name: part, url }, report);
      }
      continue;
    }
    attachOne(next, { ...kit, name: label, url }, report);
  }

  return { artists: next, report };
}

function attachOne(artists: PressKitArtist[], kit: HarvestedPressKit, report: PressKitReport): void {
  const matches = findArtists(artists, kit.name);
  if (matches.length === 0) {
    const created = thinArtist(kit);
    artists.push(created);
    report.created.push(created.name);
    return;
  }
  for (const match of matches) {
    const index = artists.indexOf(match);
    if (index < 0) {
      continue;
    }
    const current = existingKit(match);
    if (current !== '' && !samePressKitUrl(current, kit.url)) {
      report.conflicts.push({ name: match.name, kept: current, harvested: kit.url });
      if (!match.id || match.id.trim() === '') {
        artists[index] = { ...match, id: artistIdFromName(match.name) };
      }
      continue;
    }
    if (current !== '' && samePressKitUrl(current, kit.url)) {
      if (!match.id || match.id.trim() === '') {
        artists[index] = withPressKit(match, current);
        report.attached.push(match.name);
      }
      continue;
    }
    artists[index] = withPressKit(match, kit.url);
    report.attached.push(match.name);
  }
}

export function formatPressKitReport(report: PressKitReport): string {
  const lines = [
    `attached: ${report.attached.join(', ') || 'none'}`,
    `created: ${report.created.join(', ') || 'none'}`,
    `skipped extras: ${report.skippedExtras.join(', ') || 'none'}`,
    `empty files: ${report.emptyFiles.join(', ') || 'none'}`,
    `conflicts: ${report.conflicts.map((item) => `${item.name} kept ${item.kept}`).join('; ') || 'none'}`,
  ];
  return lines.join('\n');
}
