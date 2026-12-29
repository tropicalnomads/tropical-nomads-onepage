import { Temporal } from '@js-temporal/polyfill';
import { canMoveSocialPost, parseSocialPost } from 'tropical-nomads-shared';

export const reminderOffsets = [60, 5] as const;
export type ReminderOffset = (typeof reminderOffsets)[number];
export const deliveryWindowMs = 90_000;

export interface ReminderSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function isReminderId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
}

export function subscriptionFrom(value: unknown): ReminderSubscription | undefined {
  const { endpoint, keys } = record(value);
  const { p256dh, auth } = record(keys);
  // Accept only the concrete push-provider origins and endpoint formats we
  // support. Never allow arbitrary hosts, ports, credentials or redirects.
  if (typeof endpoint !== 'string' || endpoint.length > 1800 ||
      !/^https:\/\/(?:web\.push\.apple\.com\/|fcm\.googleapis\.com\/fcm\/send\/|updates\.push\.services\.mozilla\.com\/wpush\/v2\/)[A-Za-z0-9_~:+-]+$/.test(endpoint) ||
      typeof p256dh !== 'string' || !/^B[A-Za-z0-9_-]{86}$/.test(p256dh) ||
      typeof auth !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(auth)) return undefined;
  return { endpoint, keys: { p256dh, auth } };
}

export function scheduledInstant(document: unknown): number | undefined {
  const parsed = parseSocialPost(document);
  if (!parsed.ok || !canMoveSocialPost(parsed.value)) return undefined;
  const { scheduledOn, hour, timezone } = parsed.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledOn) || !/^\d{2}:\d{2}$/.test(hour) ||
      !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/.test(timezone)) return undefined;
  try {
    const local = Temporal.PlainDateTime.from(`${scheduledOn}T${hour}`);
    // Match iCalendar's first occurrence on repeat hours; never guess a time
    // for a wall clock that did not occur on a spring-forward day.
    const zoned = local.toZonedDateTime(timezone, { disambiguation: 'earlier' });
    return zoned.toPlainDateTime().equals(local) ? zoned.epochMilliseconds : undefined;
  } catch {
    return undefined;
  }
}

export function reminderDue(publishAt: number, minutes: ReminderOffset): number {
  return publishAt - minutes * 60_000;
}

export function deliveryDeadline(publishAt: number, minutes: ReminderOffset): number {
  return Math.min(publishAt, reminderDue(publishAt, minutes) + deliveryWindowMs);
}

export function isDue(publishAt: number, minutes: ReminderOffset, since: number, now: number): boolean {
  const due = reminderDue(publishAt, minutes);
  return due >= since && now >= due && now < deliveryDeadline(publishAt, minutes);
}
