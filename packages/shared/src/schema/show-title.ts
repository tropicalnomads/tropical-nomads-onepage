import type { ProductionBrand } from './production.ts';

export interface NamedShow {
  id: string;
  title: string;
  dateStart: string;
  city: string;
  brand: ProductionBrand;
  partyId?: string;
}

export interface NamedParty {
  id: string;
  title: string;
  dateStart: string;
  city: string;
  external: boolean;
}

export interface ShowNamePlan {
  id: string;
  title: string;
  partyId?: string;
  listed: boolean;
}

const smallWords = new Set(['a', 'an', 'and', 'de', 'da', 'do', 'in', 'n', 'of', 'the']);

function day(value: string): string {
  return /^(\d{4}-\d{2}-\d{2})/.exec(value.trim())?.[1] ?? '';
}

function cityKey(city: string): string {
  const key = city
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (key === 'floripa' || key.startsWith('florian')) {
    return 'floripa';
  }
  if (key === 'londres' || key === 'london') {
    return 'london';
  }
  return key;
}

function citiesMatch(left: string, right: string): boolean {
  const leftKey = cityKey(left);
  const rightKey = cityKey(right);
  return leftKey === '' || rightKey === '' || leftKey === rightKey;
}

function lettersOf(value: string): string {
  return value.replace(/[^A-Za-zÀ-ÿ]/g, '');
}

function isShouty(value: string): boolean {
  const letters = lettersOf(value);
  return letters.length >= 3 && letters === letters.toUpperCase();
}

function shouldReshape(title: string): boolean {
  const trimmed = title.trim();
  if (/^TROPICAL\s+(GROOVE|NOMADS)\b/.test(trimmed)) {
    return true;
  }
  if (/^Tropical\s+(Groove|Nomads)\s*[:\-–—]/.test(trimmed)) {
    return true;
  }
  return isShouty(trimmed) && /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .'-]*\s+\d{1,2}[./]\d{1,2}[./]\d{2,4}$/.test(trimmed);
}

function titleCaseToken(token: string, allowSmall: boolean): string {
  const letters = lettersOf(token);
  if (letters === '' || letters !== letters.toUpperCase()) {
    return token;
  }
  const lower = token.toLowerCase();
  if (allowSmall && smallWords.has(lower)) {
    return lower;
  }
  return lower.replace(/(^|[^a-zà-ÿ'])([a-zà-ÿ])/g, (_match, separator: string, character: string) => separator + character.toUpperCase());
}

function titleCase(value: string): string {
  let word = 0;
  return value
    .split(/(\s+)/)
    .map((part) => {
      if (part.trim() === '') {
        return part;
      }
      const next = titleCaseToken(part, word > 0);
      word += 1;
      return next;
    })
    .join('');
}

function brandFromTitle(title: string): 'Tropical Groove' | 'Tropical Nomads' | undefined {
  if (/^tropical\s+groove\b/i.test(title.trim())) {
    return 'Tropical Groove';
  }
  if (/^tropical\s+nomads\b/i.test(title.trim())) {
    return 'Tropical Nomads';
  }
  return undefined;
}

function brandName(brand: ProductionBrand): string | undefined {
  switch (brand) {
    case 'tropical-groove':
      return 'Tropical Groove';
    case 'tropical-nomads':
      return 'Tropical Nomads';
    case 'other':
      return undefined;
    default: {
      const unexpected: never = brand;
      return unexpected;
    }
  }
}

function stripLeadingCity(rest: string, city: string): string {
  const key = cityKey(city);
  const match = /^(\S+)(?:[\s:\-–—]+)([\s\S]*)$|^(\S+)$/.exec(rest.trim());
  const first = match?.[1] ?? match?.[3] ?? '';
  if (key === '' || cityKey(first) !== key) {
    return rest.trim();
  }
  return (match?.[2] ?? '').trim();
}

export function normalizeSheetTitle(title: string, city: string, brand: ProductionBrand): string {
  const trimmed = title.trim();
  if (!shouldReshape(trimmed)) {
    return trimmed;
  }
  const withoutDate = trimmed.replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, ' ').replace(/\s+/g, ' ').trim();
  const named = brandFromTitle(withoutDate);
  if (named) {
    const rest = stripLeadingCity(withoutDate.replace(/^tropical\s+(?:groove|nomads)\b[:\-–—\s]*/i, ''), city);
    const subtitle = titleCase(rest).replace(/^[\s:\-–—]+/, '').trim();
    return subtitle === '' ? named : `${named}: ${subtitle}`;
  }
  const place = titleCase(withoutDate);
  const label = brandName(brand);
  if (label === undefined || place === '') {
    return titleCase(trimmed);
  }
  return `${label}: ${place}`;
}

export function preferredSheetTitle(overviewTitle: string, detailTitle: string, city: string, brand: ProductionBrand): string {
  const overview = normalizeSheetTitle(overviewTitle, city, brand);
  if (detailTitle.trim() === '') {
    return overview;
  }
  const detail = normalizeSheetTitle(detailTitle, city, brand);
  if (!detail.includes(':') && overview.includes(':')) {
    return overview;
  }
  return detail;
}

function partyFor(show: NamedShow, parties: readonly NamedParty[]): NamedParty | undefined {
  if (show.partyId !== undefined) {
    return parties.find((party) => party.id === show.partyId && !party.external);
  }
  const date = day(show.dateStart);
  if (date === '') {
    return undefined;
  }
  const sameDay = parties.filter((party) => !party.external && day(party.dateStart) === date);
  const compatible = sameDay.filter((party) => citiesMatch(show.city, party.city));
  const candidates = compatible.length > 0 ? compatible : sameDay.length === 1 ? sameDay : [];
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function planShowLinks(shows: readonly NamedShow[], parties: readonly NamedParty[]): ShowNamePlan[] {
  const claimed = new Map<string, string>();
  for (const show of shows) {
    if (show.partyId !== undefined && parties.some((party) => party.id === show.partyId && !party.external)) {
      claimed.set(show.partyId, show.id);
    }
  }
  const later = shows.filter((show) => claimed.get(show.partyId ?? '') !== show.id);
  const ordered = [...shows.filter((show) => claimed.get(show.partyId ?? '') === show.id), ...later];
  const plans = new Map<string, ShowNamePlan>();
  for (const show of ordered) {
    const linked = show.partyId === undefined ? undefined : parties.find((party) => party.id === show.partyId);
    if (linked?.external) {
      plans.set(show.id, { id: show.id, title: linked.title, partyId: linked.id, listed: false });
      continue;
    }
    const party = partyFor(show, parties);
    const owner = party === undefined ? undefined : claimed.get(party.id);
    if (party !== undefined && owner !== undefined && owner !== show.id) {
      plans.set(show.id, { id: show.id, title: show.title, ...(show.partyId === undefined ? {} : { partyId: show.partyId }), listed: false });
      continue;
    }
    if (party !== undefined) {
      claimed.set(party.id, show.id);
      plans.set(show.id, { id: show.id, title: party.title, partyId: party.id, listed: false });
      continue;
    }
    plans.set(show.id, {
      id: show.id,
      title: normalizeSheetTitle(show.title, show.city, show.brand),
      ...(show.partyId === undefined ? {} : { partyId: show.partyId }),
      listed: true,
    });
  }
  return shows.flatMap((show) => {
    const plan = plans.get(show.id);
    return plan === undefined ? [] : [plan];
  });
}
