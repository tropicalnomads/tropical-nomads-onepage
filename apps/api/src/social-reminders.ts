import { usingDatabase } from './database.ts';
import { runInTransaction, type StoredQuery } from './sql-store.ts';
import {
  isReminderId, record, reminderDue, reminderOffsets, scheduledInstant, subscriptionFrom, type ReminderOffset,
} from './social-reminder-policy.ts';

export interface ReminderStatus {
  publicKey: string | null;
  device: boolean;
  enabled: boolean;
  offsets: ReminderOffset[];
}

export interface VapidKeys {
  subject: string;
  publicKey: string;
  privateKey: string;
}

export function configuredVapid(): VapidKeys | undefined {
  if (!usingDatabase() || !process.env.SOCIAL_WEB_PUSH_VAPID) return undefined;
  try {
    const { publicKey, privateKey } = record(JSON.parse(process.env.SOCIAL_WEB_PUSH_VAPID));
    if (typeof publicKey === 'string' && /^B[A-Za-z0-9_-]{86}$/.test(publicKey) &&
        typeof privateKey === 'string' && /^[A-Za-z0-9_-]{43}$/.test(privateKey)) {
      return { subject: 'https://admin.tropical-nomads.com', publicKey, privateKey };
    }
  } catch {
    // Missing or malformed configuration must never activate the worker.
  }
  return undefined;
}

export async function reminderSchemaReady(db: StoredQuery): Promise<boolean> {
  const { rows } = await db.query("select to_regclass('social_reminder_delivery') is not null as ready");
  return rows[0]?.ready === true;
}

export async function activeReminderAdmin(db: StoredQuery, actorId: string): Promise<boolean> {
  const { rows } = await db.query("select sub from profile where sub = $1 and status = 'active' and role = 'admin' for share", [actorId]);
  return rows.length > 0;
}

async function readStatus(db: StoredQuery, actorId: string, postId: string, deviceId: string | null, publicKey: string): Promise<ReminderStatus> {
  const { rows } = await db.query(
    `select p.document, d.id as device, r.enabled_at, clock_timestamp() as checked_at
     from social_post p
     left join social_push_device d on d.id = $2 and d.actor_id = $3
     left join social_post_reminder r on r.post_id = p.id and r.device_id = d.id
     where p.id = $1`, [postId, deviceId, actorId],
  );
  const row = rows[0];
  const publishAt = scheduledInstant(row?.document);
  return {
    publicKey: row ? publicKey : null,
    device: Boolean(row?.device),
    enabled: Boolean(row?.enabled_at),
    offsets: publishAt === undefined ? [] : reminderOffsets.filter((minutes) =>
      reminderDue(publishAt, minutes) > timestamp(row?.checked_at)),
  };
}

export async function socialReminderRequest(actorId: string, input: unknown): Promise<unknown> {
  const { operation, deviceId, postId, subscription, language, observedEndpoint, deliveryId } = record(input);
  const device = isReminderId(deviceId) ? deviceId : null;
  const endpoint = typeof observedEndpoint === 'string' && observedEndpoint.length > 0 && observedEndpoint.length <= 1800 ? observedEndpoint : null;
  const config = configuredVapid();
  const unavailable: ReminderStatus = { publicKey: null, device: false, enabled: false, offsets: [] };
  if (!usingDatabase() || (!config && operation !== 'clear-device' && operation !== 'resolve')) {
    return operation === 'status' ? unavailable : null;
  }

  return runInTransaction(async (db) => {
    if (!await reminderSchemaReady(db) || !await activeReminderAdmin(db, actorId)) return operation === 'status' ? unavailable : null;
    if (operation === 'resolve' && isReminderId(deliveryId)) {
      const { rows } = await db.query(
        `select l.post_id from social_reminder_delivery l join social_push_device d on d.id = l.device_id
         where l.id = $1 and d.actor_id = $2 and l.state in ('attempted', 'sent')`, [deliveryId, actorId],
      );
      return typeof rows[0]?.post_id === 'string' ? rows[0].post_id : null;
    }
    if (operation === 'clear-device') {
      await db.query(
        'delete from social_push_device where actor_id = $2 and (endpoint = $3 or ($3 is null and id = $1))',
        [device, actorId, endpoint],
      );
      return true;
    }
    if (!config || typeof postId !== 'string' || postId.length < 1 || postId.length > 512) return null;
    if (operation === 'status') {
      if (observedEndpoint === null || endpoint) {
        await db.query('delete from social_push_device where id = $1 and actor_id = $2 and endpoint is distinct from $3',
          [device, actorId, endpoint]);
        if (endpoint) {
          const { rows: [found] } = await db.query('select id from social_push_device where endpoint = $1 and actor_id = $2',
            [endpoint, actorId]);
          if (isReminderId(found?.id)) {
            return { ...await readStatus(db, actorId, postId, found.id, config.publicKey), deviceId: found.id };
          }
        }
      }
      return readStatus(db, actorId, postId, device, config.publicKey);
    }
    if (operation === 'disable') {
      await db.query(
        `delete from social_post_reminder r using social_push_device d
         where r.device_id = d.id and r.post_id = $1 and d.actor_id = $3 and (d.endpoint = $4 or ($4 is null and d.id = $2))`,
        [postId, device, actorId, endpoint],
      );
      return true;
    }
    if (operation !== 'enable' || (language !== 'pt' && language !== 'en')) return null;
    const push = subscriptionFrom(subscription);
    if (!push) return 'unsupported';
    const { rows: posts } = await db.query('select document from social_post where id = $1 for share', [postId]);
    const publishAt = scheduledInstant(posts[0]?.document);
    if (publishAt === undefined) return 'too-late';
    const { rows } = await db.query(
      `select clock_timestamp() as now
       where clock_timestamp() < $1`, [new Date(reminderDue(publishAt, 5))],
    );
    if (!rows.length) return 'too-late';
    const { rows: devices } = await db.query(
      `insert into social_push_device (actor_id, endpoint, p256dh, auth, language) values ($1,$2,$3,$4,$5)
       on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, language = excluded.language
       where social_push_device.actor_id = excluded.actor_id returning id`,
      [actorId, push.endpoint, push.keys.p256dh, push.keys.auth, language],
    );
    const id = devices[0]?.id;
    if (!isReminderId(id)) return 'other-account';
    if (device && device !== id) await db.query('delete from social_push_device where id = $1 and actor_id = $2', [device, actorId]);
    await db.query(
      `insert into social_post_reminder (post_id, device_id, enabled_at)
       select $1, $2, clock_timestamp() where clock_timestamp() < $3
       on conflict do nothing`,
      [postId, id, new Date(reminderDue(publishAt, 5))],
    );
    return { id, status: await readStatus(db, actorId, postId, id, config.publicKey) };
  });
}

export function timestamp(value: unknown): number {
  return value instanceof Date ? value.getTime() : Number.NaN;
}
