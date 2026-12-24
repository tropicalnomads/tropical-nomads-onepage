import type { SceneContact } from './bookings.ts';

const instagramSkip = new Set([
  'p', 'reel', 'reels', 'stories', 'tv', 'explore', 'accounts', 'about', 'legal', 'directory',
  'media', 'static', 'graphql', 'developer', 'nametag', 'direct', 'emails', 'session', 'challenge',
  'context', 'hugs', 'hunger', 'bock', 'mit', 'davon', 'property', 'zu', 'freuen',
]);
const emailDomainHandle = /^(gmail|googlemail|hotmail|outlook|yahoo|gmx|icloud|live|msn)\./i;
const blockedHosts = new Set(['goabase.net', 'www.goabase.net', 'facebook.com', 'www.facebook.com', 'fb.me', 'fb.com', 'whatsapp.com', 'chat.whatsapp.com', 'instagram.com', 'www.instagram.com', 'instagr.am']);
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const instagramHandlePattern = /^[A-Za-z0-9._]{1,30}$/;

export interface FoundContact {
  email?: string;
  instagram?: string;
  website?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function contactEmail(value: string): string | undefined {
  const match = value.trim().toLowerCase().match(/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/);
  if (!match) {
    return undefined;
  }
  const email = match[0];
  if (email.endsWith('@goabase.net') || email.length > 254) {
    return undefined;
  }
  return email;
}

export function instagramProfileUrl(value: string): string | undefined {
  const raw = value.trim();
  if (raw === '') {
    return undefined;
  }
  const labeled = /^(?:insta(?:gram)?|ig)[:\s@]+@?([A-Za-z0-9._]{1,30})$/i.exec(raw)
    ?? /^@([A-Za-z0-9._]{1,30})$/.exec(raw);
  if (labeled?.[1] && instagramHandlePattern.test(labeled[1]) && !instagramSkip.has(labeled[1].toLowerCase()) && !emailDomainHandle.test(labeled[1])) {
    return `https://www.instagram.com/${labeled[1]}/`;
  }
  const candidate = raw.startsWith('http://') || raw.startsWith('https://')
    ? raw
    : /^(?:www\.)?instagram\.com\//i.test(raw)
      ? `https://${raw.replace(/^\/\//, '')}`
      : '';
  if (candidate === '') {
    return undefined;
  }
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'instagram.com' && host !== 'instagr.am') {
      return undefined;
    }
    const handle = (url.pathname.split('/').filter(Boolean)[0] ?? '').replace(/\.+$/, '');
    if (!instagramHandlePattern.test(handle) || handle.length < 3 || handle.startsWith('_') || instagramSkip.has(handle.toLowerCase()) || emailDomainHandle.test(handle)) {
      return undefined;
    }
    return `https://www.instagram.com/${handle}/`;
  } catch {
    return undefined;
  }
}

export function publicHttpsUrl(value: string): string | undefined {
  const raw = value.trim();
  if (raw === '' || /[\s\\]/.test(raw)) {
    return undefined;
  }
  const candidate = /^https?:\/\/[^/]/i.test(raw)
    ? raw.replace(/^https?:\/\//i, 'https://')
    : /^[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i.test(raw)
      ? `https://${raw}`
      : '';
  if (candidate === '') {
    return undefined;
  }
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'https:' || url.username || url.password) {
      return undefined;
    }
    if (!isPublicHostname(url.hostname)) {
      return undefined;
    }
    const href = url.toString();
    return href.length <= 300 ? href : undefined;
  } catch {
    return undefined;
  }
}

export function isPublicHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (host === '' || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (host === '::1' || host === '[::1]') {
    return false;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const parts = ipv4.slice(1).map((part) => Number(part));
    if (parts.some((part) => part > 255)) {
      return false;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a === 169 && b === 254 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31) {
      return false;
    }
  }
  return host.includes('.');
}

export function organizerWebsiteUrl(value: string): string | undefined {
  const url = publicHttpsUrl(value);
  if (url) {
    const host = new URL(url).hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
    if (blockedHosts.has(host) || host.endsWith('.goabase.net') || host.endsWith('.facebook.com') || host.endsWith('.instagram.com')) {
      return undefined;
    }
    return url;
  }
  return undefined;
}

export function organizerWebsite(value: string): string | undefined {
  for (const item of splitLinks(value)) {
    const url = organizerWebsiteUrl(item);
    if (url) {
      return url;
    }
  }
  return undefined;
}

export function contactsFromHtml(value: string): FoundContact {
  const found: FoundContact = {};
  const instagram = instagramFromText(value);
  const email = emailFromText(value);
  if (instagram) {
    found.instagram = instagram;
  }
  if (email) {
    found.email = email;
  }
  return found;
}

export function contactsFromText(value: string): FoundContact {
  const found: FoundContact = {};
  const instagram = instagramFromText(value);
  const email = emailFromText(value);
  const website = organizerWebsite(value);
  if (instagram) {
    found.instagram = instagram;
  }
  if (email) {
    found.email = email;
  }
  if (website) {
    found.website = website;
  }
  return found;
}

export function contactsFromGoabaseList(input: unknown): FoundContact {
  if (!isRecord(input)) {
    return {};
  }
  const url = text(input.urlOrganizer) || text(input.urlOrganiser);
  const website = organizerWebsite(url);
  return { ...contactsFromHtml(`${url}\n${text(input.nameOrganizer)}`), ...(website ? { website } : {}) };
}

export function contactsFromGoabaseParty(input: unknown): FoundContact {
  const party = goabasePartyRecord(input);
  if (!isRecord(party)) {
    return {};
  }
  const organizer = text(party.textOrganizer);
  const website = organizerWebsite(organizer);
  return mergeFound(
    contactsFromGoabaseList(party),
    contactsFromHtml([text(party.textMore), text(party.textLineUp), organizer, text(party.textLocation)].filter(Boolean).join('\n')),
    website ? { website } : {},
  );
}

export function contactsFromGoabaseJsonLd(input: unknown): FoundContact {
  if (!isRecord(input)) {
    return {};
  }
  const found: FoundContact = {};
  const organizer = isRecord(input.organizer) ? input.organizer : undefined;
  const email = contactEmail(text(organizer?.email));
  if (email) {
    found.email = email;
  }
  const organizerLinks = [text(organizer?.url), ...linkValues(organizer?.sameAs)].join('\n');
  const instagram = instagramFromText(linkValues(input.sameAs).join('\n')) ?? instagramFromText(organizerLinks);
  if (instagram) {
    found.instagram = instagram;
  }
  const website = organizerWebsite(organizerLinks);
  if (website) {
    found.website = website;
  }
  return mergeFound(found, contactsFromHtml(text(input.description)));
}

function linkValues(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [text(value)];
}

export function goabasePartyRecord(input: unknown): unknown {
  if (isRecord(input) && isRecord(input.party)) {
    return input.party;
  }
  return input;
}

export function mergeFound(...parts: readonly FoundContact[]): FoundContact {
  const found: FoundContact = {};
  for (const part of parts) {
    if (!found.email && part.email) {
      found.email = part.email;
    }
    if (!found.instagram && part.instagram) {
      found.instagram = part.instagram;
    }
    if (!found.website && part.website) {
      found.website = part.website;
    }
  }
  return found;
}

export function fillEmptyContact(kept: SceneContact | undefined, incoming: SceneContact, name?: string): SceneContact | undefined {
  const contact: SceneContact = {};
  const nextName = kept?.name || incoming.name || name;
  const email = kept?.email || incoming.email;
  const instagram = kept?.instagram || incoming.instagram;
  const website = kept?.website || incoming.website;
  const note = kept?.note || incoming.note;
  if (nextName) {
    contact.name = nextName;
  }
  if (email) {
    contact.email = email;
  }
  if (instagram) {
    contact.instagram = instagram;
  }
  if (website) {
    contact.website = website;
  }
  if (note) {
    contact.note = note;
  }
  return contact.name || contact.email || contact.instagram || contact.website || contact.note ? contact : undefined;
}

export function missingImportedContact(contact: SceneContact | undefined): boolean {
  return !contact?.email || !contact.instagram || !contact.website;
}

export function pageContainsContact(page: string, contact: FoundContact): FoundContact {
  const haystack = page.toLowerCase();
  const found: FoundContact = {};
  if (contact.email && haystack.includes(contact.email.toLowerCase())) {
    found.email = contact.email;
  }
  if (contact.instagram) {
    const handle = instagramProfileUrl(contact.instagram)?.split('/').filter(Boolean).at(-1)?.toLowerCase();
    if (handle && (haystack.includes(`instagram.com/${handle}`) || haystack.includes(`@${handle}`))) {
      found.instagram = contact.instagram;
    }
  }
  return found;
}

function instagramFromText(value: string): string | undefined {
  if (!/[\s\n]/.test(value.trim())) {
    const direct = instagramProfileUrl(value);
    if (direct) {
      return direct;
    }
  }
  for (const item of splitLinks(value)) {
    const profile = instagramProfileUrl(item);
    if (profile) {
      return profile;
    }
  }
  const labeled = /(?:instagram\.com\/|insta(?:gram)?[:\s@]+|ig[:\s@]+)([A-Za-z0-9._]{1,30})/gi;
  for (const match of value.matchAll(labeled)) {
    const profile = instagramProfileUrl(`https://www.instagram.com/${match[1]}/`);
    if (profile) {
      return profile;
    }
  }
  return undefined;
}

function emailFromText(value: string): string | undefined {
  for (const match of value.matchAll(emailPattern)) {
    const email = contactEmail(match[0] ?? '');
    if (email) {
      return email;
    }
  }
  return undefined;
}

function splitLinks(value: string): string[] {
  return value
    .split(/[\s,;]+/)
    .map((item) => item.trim().replace(/[)\].,]+$/, ''))
    .filter((item) => item !== '');
}
