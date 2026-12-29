import { generateRequestDetails } from 'web-push';
import {
  deliveryDeadline, isDue, isReminderId, reminderOffsets, scheduledInstant,
  subscriptionFrom, type ReminderOffset, type ReminderSubscription,
} from './social-reminder-policy.ts';
import { activeReminderAdmin, configuredVapid, reminderSchemaReady, timestamp, type VapidKeys } from './social-reminders.ts';
import { runInTransaction } from './sql-store.ts';

interface Candidate {
  postId: string;
  deviceId: string;
  publishAt: number;
  minutes: ReminderOffset;
}

interface PushResult {
  status: number;
  retryAfter?: string;
}

type SendPush = (subscription: ReminderSubscription, payload: string, topic: string, ttl: number) => Promise<PushResult>;

export function socialPushSender(config: VapidKeys, request: typeof fetch = fetch): SendPush {
  return async (subscription, payload, topic, ttl) => {
    const details = generateRequestDetails(subscription, payload, { vapidDetails: config, topic, TTL: ttl, urgency: 'high' });
    const response = await request(details.endpoint, {
      method: 'POST',
      headers: details.headers,
      body: Uint8Array.from(details.body),
      signal: AbortSignal.timeout(4_000),
      redirect: 'manual',
    });
    void response.body?.cancel().catch(() => undefined);
    const retryAfter = response.headers.get('retry-after');
    return { status: response.status, ...(retryAfter === null ? {} : { retryAfter }) };
  };
}

function dueFor(row: Record<string, unknown>, publishAt: number, minutes: ReminderOffset): boolean {
  return isDue(publishAt, minutes, Math.max(timestamp(row.enabled_at), timestamp(row.reminder_schedule_since)), timestamp(row.checked_at));
}

function retryAt(value: string | undefined, now: number, attempts: number): number {
  const requested = value && /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value ?? '');
  return Math.max(now + attempts * 15_000, Number.isNaN(requested) ? 0 : requested);
}

async function claim(candidate: Candidate): Promise<{ id: string; attempts: number } | undefined> {
  const { postId, deviceId, publishAt, minutes } = candidate;
  return runInTransaction(async (db) => {
    // Commit the attempt first. A crash or uncertain provider response cannot
    // cause a second send; only an explicit retryable HTTP response can retry.
    const { rows } = await db.query(
      `insert into social_reminder_delivery as d (post_id, device_id, publish_at, minutes_before, state, attempts)
       select post_id, device_id, $3, $4, 'attempted', 1 from social_post_reminder
       where post_id = $1 and device_id = $2 and clock_timestamp() < $5
       for key share
       on conflict (post_id, device_id, publish_at, minutes_before) do update
         set state = 'attempted', attempts = d.attempts + 1, retry_at = null
       where d.state = 'retry' and d.retry_at <= clock_timestamp() and d.attempts < 3
       returning id, attempts`,
      [postId, deviceId, new Date(publishAt), minutes, new Date(deliveryDeadline(publishAt, minutes))],
    );
    const { id, attempts } = rows[0] ?? {};
    return isReminderId(id) && typeof attempts === 'number' ? { id, attempts } : undefined;
  });
}

async function deliver(candidate: Candidate, send: SendPush): Promise<void> {
  const attempt = await claim(candidate);
  if (!attempt) return;
  const { postId, deviceId, publishAt, minutes } = candidate;
  const { id, attempts } = attempt;
  await runInTransaction(async (db) => {
    // Recheck the live schedule, admin role, opt-in and device under locks
    // across the bounded provider request. Changes that commit first win.
    const { rows: [owner] } = await db.query('select actor_id from social_push_device where id = $1', [deviceId]);
    if (typeof owner?.actor_id !== 'string' || !await activeReminderAdmin(db, owner.actor_id)) return;
    const { rows: [post] } = await db.query('select document, reminder_schedule_since from social_post where id = $1 for share', [postId]);
    if (!post || scheduledInstant(post.document) !== publishAt) return;
    const { rows: [device] } = await db.query('select * from social_push_device where id = $1 for update', [deviceId]);
    const { rows: [optIn] } = await db.query(
      'select enabled_at, clock_timestamp() as checked_at from social_post_reminder where post_id = $1 and device_id = $2 for share',
      [postId, deviceId],
    );
    const push = subscriptionFrom({ endpoint: device?.endpoint, keys: { p256dh: device?.p256dh, auth: device?.auth } });
    if (!push || device?.actor_id !== owner.actor_id || !optIn || !dueFor({ ...post, ...optIn }, publishAt, minutes)) return;
    const deadline = deliveryDeadline(publishAt, minutes);
    const ttl = Math.floor((deadline - Date.now()) / 1000);
    if (ttl < 1) return;
    let response: PushResult;
    try {
      response = await send(push, JSON.stringify({ id, language: device.language, minutes }), id.replaceAll('-', ''), ttl);
    } catch {
      // The service may already have accepted the message. Do not retry.
      process.stderr.write('Social reminder delivery unconfirmed\n');
      return;
    }
    const { status, retryAfter } = response;
    if (status === 404 || status === 410) {
      await db.query('delete from social_push_device where id = $1', [deviceId]);
      return;
    }
    const now = Date.now();
    const retry = retryAt(retryAfter, now, attempts);
    if ((status === 429 || (status >= 500 && status < 600)) && attempts < 3 && retry < deadline) {
      await db.query("update social_reminder_delivery set state = 'retry', retry_at = $2 where id = $1", [id, new Date(retry)]);
    } else {
      const sent = status >= 200 && status < 300;
      if (!sent) process.stderr.write(`Social reminder declined by provider (${status})\n`);
      await db.query('update social_reminder_delivery set state = $2 where id = $1', [id, sent ? 'sent' : 'closed']);
    }
  });
}

/** One durable sweep. Tests pass a synthetic provider and a local PostgreSQL. */
export async function sweepSocialReminders(send: SendPush): Promise<void> {
  const candidates = await runInTransaction(async (db) => {
    if (!await reminderSchemaReady(db)) return [];
    await db.query(
      `delete from social_push_device d where not exists
       (select 1 from profile p where p.sub = d.actor_id and p.role = 'admin' and p.status = 'active')`,
    );
    // The local publish day can differ from UTC by one day; the exact cutoff
    // below still uses the post's IANA timezone.
    const { rows } = await db.query(
      `select r.post_id, r.device_id, r.enabled_at, p.document, p.reminder_schedule_since, clock_timestamp() as checked_at
       from social_post_reminder r join social_post p on p.id = r.post_id
       where p.document->>'scheduledOn' between
         to_char((statement_timestamp() at time zone 'UTC') - interval '1 day', 'YYYY-MM-DD') and
         to_char((statement_timestamp() at time zone 'UTC') + interval '1 day', 'YYYY-MM-DD')`,
    );
    return rows.flatMap((row): Candidate[] => {
      const { post_id: postId, device_id: deviceId, document } = row;
      const publishAt = scheduledInstant(document);
      if (typeof postId !== 'string' || !isReminderId(deviceId) || publishAt === undefined) return [];
      return reminderOffsets.filter((minutes) => dueFor(row, publishAt, minutes))
        .map((minutes) => ({ postId, deviceId, publishAt, minutes }));
    });
  });
  let failed = false;
  for (let index = 0; index < candidates.length; index += 3) {
    const results = await Promise.allSettled(candidates.slice(index, index + 3).map((candidate) => deliver(candidate, send)));
    failed ||= results.some((result) => result.status === 'rejected');
  }
  if (failed) throw new Error('Social reminder delivery sweep had a database failure');
}

export function startSocialReminders(): () => void {
  const config = configuredVapid();
  if (!config) return () => {};
  const send = socialPushSender(config);
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  const tick = async () => {
    try {
      await sweepSocialReminders(send);
    } catch {
      process.stderr.write('Social reminder sweep failed\n');
    } finally {
      if (!stopped) timer = setTimeout(() => void tick(), 15_000).unref();
    }
  };
  void tick();
  return () => { stopped = true; clearTimeout(timer); };
}
