import {
  artistIdFromName, canonicalPressKitName, foldPressKitName, generalSocialPartyId, hasScheduledSocialChannels, isPostOverdue,
  weeklySocialTbtId, type SocialPost,
} from 'tropical-nomads-shared';

export type EventTitles = Readonly<Record<string, string>>;
export type PostFilters = Partial<Record<'query' | 'event' | 'status' | 'designer' | 'type' | 'kind', string>> & { overdue?: boolean };
export type PostSort = 'date' | 'event' | 'status' | 'designer';
export const unassignedDesignerFilter = 'unassigned:';

export interface SocialWeek {
  start: string;
  end: string;
}

export function socialCalendarDate(day: string): Date | undefined {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const parsed = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day ? parsed : undefined;
}

export function offsetSocialDay(day: string, offset: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function socialWeekDays(day: string): string[] {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => offsetSocialDay(day, index - weekday));
}

export function socialMonthWeeks(month: string, days: number, firstWeekday: number): SocialWeek[] {
  const date = (day: number) => `${month}-${String(day).padStart(2, '0')}`;
  const weeks: SocialWeek[] = [];
  for (let start = 1, end = 7 - firstWeekday; start <= days; start = end + 1, end += 7) {
    weeks.push({ start: date(start), end: date(Math.min(days, end)) });
  }
  return weeks;
}

export function filterSocialPeriod(posts: readonly SocialPost[], period: string, week?: SocialWeek): SocialPost[] {
  return posts.filter(({ scheduledOn }) => (!period || scheduledOn.startsWith(`${period}-`)) &&
    (!week || (scheduledOn >= week.start && scheduledOn <= week.end)));
}

export function groupSocialDays(posts: readonly SocialPost[]): Map<string, SocialPost[]> {
  const byDay = new Map<string, SocialPost[]>();
  for (const post of posts) {
    const items = byDay.get(post.scheduledOn) ?? [];
    items.push(post);
    byDay.set(post.scheduledOn, items);
  }
  return byDay;
}

export function weeklyTbtPlaceholders(posts: readonly SocialPost[], month: string, days: number, firstWeekday: number, today: string): Set<string> {
  const thursdays: string[] = [];
  for (let day = 1 + (3 - firstWeekday + 7) % 7; day <= days; day += 7) {
    thursdays.push(`${month}-${String(day).padStart(2, '0')}`);
  }
  return tbtPlaceholdersForThursdays(posts, thursdays, today);
}

export function tbtPlaceholdersForThursdays(posts: readonly SocialPost[], thursdays: readonly string[], today: string): Set<string> {
  const occupied = new Set(posts.filter((post) => post.partyId === generalSocialPartyId && post.type === 'tbt').map((post) => post.scheduledOn));
  const ids = new Set(posts.map((post) => post.id));
  return new Set(thursdays.filter((date) => date > today && !occupied.has(date) && !ids.has(weeklySocialTbtId(date))));
}

export function socialEventChoices(posts: readonly SocialPost[], dates: EventTitles, year: string, today: string) {
  const daysByEvent = new Map<string, string[]>();
  for (const { partyId, scheduledOn } of posts) {
    const days = daysByEvent.get(partyId) ?? [];
    if (socialCalendarDate(scheduledOn)) days.push(scheduledOn);
    daysByEvent.set(partyId, days);
  }
  return [...daysByEvent].flatMap(([id, days]) => {
    days.sort();
    const known = Object.hasOwn(dates, id) ? dates[id]?.slice(0, 10) : undefined;
    const date = known && socialCalendarDate(known)
      ? known : days.find((day) => day >= today) ?? days.at(-1);
    if (date && year && !date.startsWith(`${year}-`)) return [];
    return [{ id, date, upcoming: date !== undefined && date >= today }];
  }).sort((a, b) => Number(b.upcoming) - Number(a.upcoming) ||
    (a.upcoming ? (a.date ?? '').localeCompare(b.date ?? '') : (b.date ?? '').localeCompare(a.date ?? '')) || a.id.localeCompare(b.id));
}

export function displayPostStatus(post: SocialPost): SocialPost['status'] | 'scheduled' {
  if (post.status === 'posted' || post.status === 'skipped') return post.status;
  return post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts) ? 'scheduled' : post.status;
}

export function eventTitle(id: string, titles: EventTitles, unknown: string): string {
  const known = Object.hasOwn(titles, id) ? titles[id]?.trim() : undefined;
  if (known) return known;
  if (!id || /^party[-_][a-f0-9]{12,}$/i.test(id)) return unknown;
  return id.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function folded(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function filterSocialPosts(
  posts: readonly SocialPost[], filters: PostFilters, titles: EventTitles, today: string,
  labels: (post: SocialPost) => readonly string[] = () => [],
): SocialPost[] {
  const needle = folded(filters.query?.trim() ?? '');
  return posts.filter((post) =>
    (!filters.event || post.partyId === filters.event) &&
    (!filters.status || displayPostStatus(post) === filters.status) &&
    (!filters.designer || post.designer === (filters.designer === unassignedDesignerFilter ? '' : filters.designer)) &&
    (!filters.type || post.type === filters.type) &&
    (!filters.kind || post.kind === filters.kind) &&
    (!filters.overdue || isPostOverdue(post, today)) &&
    (!needle || [post.name, post.artistName ?? '', post.partyId, eventTitle(post.partyId, titles, ''), displayPostStatus(post), post.type, post.kind, post.designer, ...labels(post)]
      .some((value) => folded(value).includes(needle))),
  );
}

export function compareSchedule(a: SocialPost, b: SocialPost): number {
  return a.scheduledOn.localeCompare(b.scheduledOn) || a.hour.localeCompare(b.hour);
}

export function campaignFocus(posts: readonly SocialPost[], today: string, eventDate: string) {
  const dated = posts.filter((post) => socialCalendarDate(post.scheduledOn));
  const scheduled = dated.filter((post) => post.status !== 'skipped').sort(compareSchedule);
  const next = scheduled.find((post) => post.scheduledOn >= today && post.status !== 'posted');
  const day = next?.scheduledOn ?? scheduled.at(-1)?.scheduledOn ?? dated[0]?.scheduledOn ?? eventDate.slice(0, 10);
  return { next, month: day.slice(0, 7) };
}

export function sortSocialPosts(
  posts: readonly SocialPost[], sort: PostSort, descending: boolean, titles: EventTitles,
  compare: (a: string, b: string) => number = (a, b) => a.localeCompare(b),
  statusLabel: (status: ReturnType<typeof displayPostStatus>) => string = (status) => status,
  unknownEvent = '',
): SocialPost[] {
  function primary(a: SocialPost, b: SocialPost): number {
    switch (sort) {
      case 'date': return compareSchedule(a, b);
      case 'event': return compare(eventTitle(a.partyId, titles, unknownEvent), eventTitle(b.partyId, titles, unknownEvent));
      case 'status': return compare(statusLabel(displayPostStatus(a)), statusLabel(displayPostStatus(b)));
      case 'designer': return compare(a.designer, b.designer);
      default: {
        const unexpected: never = sort;
        return unexpected;
      }
    }
  }
  return [...posts].sort((a, b) => primary(a, b) * (descending ? -1 : 1) || compareSchedule(a, b) || a.id.localeCompare(b.id));
}

export function matchBriefArtist<T extends { id: string; name: string }>(
  artists: readonly T[], post: Pick<SocialPost, 'artistId' | 'artistName'>,
): T | undefined {
  const exact = post.artistId && artists.find((artist) => artist.id === post.artistId);
  if (exact) return exact;
  const name = post.artistName?.trim();
  if (!name) return undefined;
  const canonical = canonicalPressKitName(name);
  const foldedName = foldPressKitName(name);
  return artists.find((artist) => artist.name === name)
    ?? artists.find((artist) => artist.id === artistIdFromName(name))
    ?? (foldedName ? artists.find((artist) => foldPressKitName(artist.name) === foldedName) : undefined)
    ?? (canonical ? artists.find((artist) => canonicalPressKitName(artist.name) === canonical || artist.id === artistIdFromName(canonical)) : undefined);
}
