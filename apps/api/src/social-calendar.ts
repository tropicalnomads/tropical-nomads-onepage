import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generalSocialPartyId, origins, socialAccountHandle, type SocialPost, type SocialPostKind } from 'tropical-nomads-shared';
import { usingDatabase } from './database.ts';
import { operationalDirectory } from './operational.ts';
import { loadAdminParties } from './parties.ts';
import { listProductions } from './production.ts';
import { listAllSocialPosts, type SocialCaller } from './social.ts';
import { readStoredSocialCalendarToken, writeStoredSocialCalendarToken } from './sql-store.ts';

const tokenPattern = /^[a-f0-9]{48}$/;
const calendarAdmin = { role: 'admin' as const, actorId: 'social-calendar' };

export function socialCalendarFeedPath(token: string): string {
  return `/social/calendar/${token}.ics`;
}

export function socialCalendarAdminOrigin(): string {
  return origins.admin;
}

function rootOf(root?: string): string {
  return root ?? operationalDirectory();
}

function calendarPath(root: string): string {
  return join(root, 'social-calendar.json');
}

function newToken(): string {
  return randomBytes(24).toString('hex');
}

function tokensMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function assertAdmin(caller: SocialCaller): void {
  if (caller.role !== 'admin') {
    throw new Error('social is not allowed');
  }
}

async function readToken(root?: string): Promise<string | undefined> {
  if (usingDatabase(root)) {
    return readStoredSocialCalendarToken();
  }
  const path = calendarPath(rootOf(root));
  if (!existsSync(path)) {
    return undefined;
  }
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || !('token' in parsed) || typeof parsed.token !== 'string') {
    return undefined;
  }
  return tokenPattern.test(parsed.token) ? parsed.token : undefined;
}

async function writeToken(token: string, root?: string): Promise<void> {
  if (usingDatabase(root)) {
    await writeStoredSocialCalendarToken(token);
    return;
  }
  const directory = rootOf(root);
  mkdirSync(directory, { recursive: true });
  const path = calendarPath(directory);
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify({ schemaVersion: 1, token }, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

export async function ensureSocialCalendarToken(caller: SocialCaller, root?: string): Promise<string> {
  assertAdmin(caller);
  const current = await readToken(root);
  if (current && tokenPattern.test(current)) {
    return current;
  }
  const token = newToken();
  await writeToken(token, root);
  return token;
}

export async function rotateSocialCalendarToken(caller: SocialCaller, root?: string): Promise<string> {
  assertAdmin(caller);
  const token = newToken();
  await writeToken(token, root);
  return token;
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

function foldIcs(line: string): string {
  if (line.length <= 75) {
    return line;
  }
  const parts = [line.slice(0, 75)];
  for (let index = 75; index < line.length; index += 74) {
    parts.push(` ${line.slice(index, index + 74)}`);
  }
  return parts.join('\r\n');
}

function kindLabel(kind: SocialPostKind): string {
  switch (kind) {
    case 'feed':
      return 'Post';
    case 'carousel':
      return 'Carousel';
    case 'story':
      return 'Story';
    case 'reel':
      return 'Reels';
    default: {
      const unexpected: never = kind;
      return unexpected;
    }
  }
}

function stamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function localStamp(day: string, hour: string): string {
  const time = /^\d{2}:\d{2}$/.test(hour) ? hour.replace(':', '') : '1200';
  return `${day.replace(/-/g, '')}T${time}00`;
}

function addMinutes(day: string, hour: string, minutes: number): { day: string; hour: string } {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, mins] = (/^\d{2}:\d{2}$/.test(hour) ? hour : '12:00').split(':').map(Number);
  const next = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, date ?? 1, hours ?? 12, (mins ?? 0) + minutes));
  return {
    day: next.toISOString().slice(0, 10),
    hour: next.toISOString().slice(11, 16),
  };
}

function inFeedWindow(post: SocialPost, today: string): boolean {
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 30);
  return post.scheduledOn >= start.toISOString().slice(0, 10);
}

export function buildSocialCalendarIcs(
  posts: readonly SocialPost[],
  titles: Readonly<Record<string, string>>,
  adminOrigin = socialCalendarAdminOrigin(),
  today = new Date().toISOString().slice(0, 10),
): string {
  const events = posts
    .filter((post) => inFeedWindow(post, today))
    .sort((left, right) => left.scheduledOn.localeCompare(right.scheduledOn) || left.hour.localeCompare(right.hour) || left.name.localeCompare(right.name))
    .flatMap((post) => {
      const party = post.partyId === generalSocialPartyId ? 'General' : (titles[post.partyId] || post.partyId);
      const end = addMinutes(post.scheduledOn, post.hour, 30);
      const zone = post.timezone.trim() || 'UTC';
      const account = socialAccountHandle(post.accounts[0] ?? '') || post.accounts[0] || '';
      const description = [
        `Status: ${post.status}`,
        account ? `Account: ${account}` : '',
        post.designer ? `Designer: ${post.designer}` : '',
        `${adminOrigin.replace(/\/+$/, '')}/social/${encodeURIComponent(post.id)}`,
      ].filter((line) => line !== '').join('\n');
      return [
        'BEGIN:VEVENT',
        `UID:${icsEscape(post.id)}@tropical-nomads`,
        `DTSTAMP:${stamp(post.updatedAt || post.createdAt)}`,
        `DTSTART;TZID=${zone}:${localStamp(post.scheduledOn, post.hour)}`,
        `DTEND;TZID=${zone}:${localStamp(end.day, end.hour)}`,
        `SEQUENCE:${post.version}`,
        `SUMMARY:${icsEscape(`${post.name} · ${kindLabel(post.kind)} · ${party}`)}`,
        `DESCRIPTION:${icsEscape(description)}`,
        `URL:${adminOrigin.replace(/\/+$/, '')}/social/${encodeURIComponent(post.id)}`,
        'END:VEVENT',
      ];
    });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tropical Nomads//Social Posts//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Tropical Nomads posts',
    ...events,
    'END:VCALENDAR',
    '',
  ].map(foldIcs).join('\r\n');
}

async function partyTitles(root?: string): Promise<Record<string, string>> {
  try {
    const [productions, parties] = await Promise.all([
      listProductions(calendarAdmin, root),
      loadAdminParties(root),
    ]);
    return Object.fromEntries([
      ...productions.flatMap((production) => {
        const keys = production.partyId ? [production.id, production.partyId] : [production.id];
        return keys.map((key) => [key, production.title] as const);
      }),
      ...parties.flatMap((party) => [party.id, party.event.id, party.event.slug].filter((key): key is string => Boolean(key)).map((key) => [key, party.event.title] as const)),
    ]);
  } catch {
    return {};
  }
}

export async function readSocialCalendarIcs(token: string, root?: string, today?: string): Promise<string | undefined> {
  if (!tokenPattern.test(token)) {
    return undefined;
  }
  const current = await readToken(root);
  if (!current || !tokensMatch(current, token)) {
    return undefined;
  }
  const [posts, titles] = await Promise.all([listAllSocialPosts(root), partyTitles(root)]);
  return buildSocialCalendarIcs(posts, titles, socialCalendarAdminOrigin(), today);
}
