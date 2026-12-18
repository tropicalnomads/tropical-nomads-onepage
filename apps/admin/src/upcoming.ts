export interface UpcomingShow {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string;
  timezone?: string;
  place: string;
  phase: 'draft' | 'published' | 'ended';
  external?: boolean;
  cancelled?: boolean;
}

export type UpcomingTiming =
  | { kind: 'ahead'; days: number }
  | { kind: 'today'; daysUntilEnd: number; started: boolean }
  | { kind: 'underway'; daysUntilEnd: number };

export interface UpcomingEntry<T extends UpcomingShow = UpcomingShow> {
  show: T;
  timing: UpcomingTiming;
}

export interface UpcomingSpotlight<T extends UpcomingShow = UpcomingShow> {
  next: UpcomingEntry<T>;
  after: UpcomingEntry<T>[];
  count: number;
}

const dayMs = 86_400_000;

function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function timeZoneOf(value: string | undefined): string {
  const zone = value?.trim() ?? '';
  if (zone === '') {
    return 'UTC';
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone: zone }).format(0);
    return zone;
  } catch {
    return 'UTC';
  }
}

function zonedDay(date: Date, timeZone: string): string | undefined {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (year === undefined || month === undefined || day === undefined) {
    return undefined;
  }
  if (!/^\d{4}$/.test(year) || !/^\d{2}$/.test(month) || !/^\d{2}$/.test(day)) {
    return undefined;
  }
  return `${year}-${month}-${day}`;
}

function calendarDay(value: string, timeZone: string): string | undefined {
  const text = value.trim();
  if (isCalendarDate(text)) {
    return text;
  }
  const time = Date.parse(text);
  if (Number.isNaN(time)) {
    return undefined;
  }
  return zonedDay(new Date(time), timeZone);
}

function dayNumber(day: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (match === null) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const utc = Date.UTC(year, month - 1, date);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    return undefined;
  }
  return utc / dayMs;
}

function daysFrom(today: string, day: string): number | undefined {
  const from = dayNumber(today);
  const to = dayNumber(day);
  if (from === undefined || to === undefined) {
    return undefined;
  }
  return to - from;
}

function startInstant(value: string): number {
  const text = value.trim();
  const time = isCalendarDate(text) ? Date.parse(`${text}T00:00:00.000Z`) : Date.parse(text);
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

function timingOf(show: UpcomingShow, now: Date): UpcomingTiming | undefined {
  if (show.cancelled === true) {
    return undefined;
  }
  switch (show.phase) {
    case 'draft':
    case 'published':
      break;
    case 'ended':
      return undefined;
    default: {
      const unexpected: never = show.phase;
      return unexpected;
    }
  }
  const zone = timeZoneOf(show.timezone);
  const start = calendarDay(show.dateStart, zone);
  const today = zonedDay(now, zone);
  if (start === undefined || today === undefined) {
    return undefined;
  }
  const end = show.dateEnd === undefined ? start : calendarDay(show.dateEnd, zone) ?? start;
  const untilStart = daysFrom(today, start);
  const untilEnd = daysFrom(today, end);
  if (untilStart === undefined || untilEnd === undefined) {
    return undefined;
  }
  const finish = untilEnd < untilStart ? untilStart : untilEnd;
  if (untilStart > 0) {
    return { kind: 'ahead', days: untilStart };
  }
  if (finish < 0) {
    return undefined;
  }
  if (untilStart === 0) {
    const startClock = isCalendarDate(show.dateStart.trim()) ? undefined : Date.parse(show.dateStart.trim());
    return { kind: 'today', daysUntilEnd: finish, started: startClock !== undefined && !Number.isNaN(startClock) && startClock <= now.getTime() };
  }
  return { kind: 'underway', daysUntilEnd: finish };
}

function bySoonest<T extends UpcomingShow>(left: UpcomingEntry<T>, right: UpcomingEntry<T>): number {
  const leftDay = calendarDay(left.show.dateStart, timeZoneOf(left.show.timezone)) ?? '';
  const rightDay = calendarDay(right.show.dateStart, timeZoneOf(right.show.timezone)) ?? '';
  const byDay = leftDay.localeCompare(rightDay);
  if (byDay !== 0) {
    return byDay;
  }
  const byInstant = startInstant(left.show.dateStart) - startInstant(right.show.dateStart);
  if (byInstant !== 0) {
    return byInstant;
  }
  return left.show.id.localeCompare(right.show.id);
}

/** Soonest show that has not finished, counted in calendar days of the show's timezone. */
export function upcomingSpotlight<T extends UpcomingShow>(shows: readonly T[], now: Date): UpcomingSpotlight<T> | undefined {
  if (Number.isNaN(now.getTime())) {
    return undefined;
  }
  const entries: UpcomingEntry<T>[] = [];
  for (const show of shows) {
    const timing = timingOf(show, now);
    if (timing !== undefined) {
      entries.push({ show, timing });
    }
  }
  entries.sort(bySoonest);
  const next = entries[0];
  if (next === undefined) {
    return undefined;
  }
  return { next, after: entries.slice(1), count: entries.length };
}
