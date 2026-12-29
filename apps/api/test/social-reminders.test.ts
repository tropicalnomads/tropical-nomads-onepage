import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { generateVAPIDKeys } from 'web-push';
import { createSessionTools, sessionCookieName } from '../../../packages/account/src/session.ts';
import { handlePrivate } from '../src/private-api.ts';
import { isDue, reminderDue, scheduledInstant, subscriptionFrom, type ReminderSubscription } from '../src/social-reminder-policy.ts';
import { socialPushSender, sweepSocialReminders } from '../src/social-reminder-worker.ts';
import { socialReminderRequest } from '../src/social-reminders.ts';
import { runInTransaction } from '../src/sql-store.ts';

const sample = {
  id: 'post-fixture', partyId: 'geral', brand: 'tropical-nomads', name: 'Private fixture title', version: 1,
  type: 'custom', kind: 'feed', medium: 'static', status: 'planned', scheduledOn: '2027-01-10', hour: '00:20',
  timezone: 'Europe/Berlin', artDueOn: '2027-01-08', reviewDueOn: '2027-01-09',
  createdAt: '2027-01-01T00:00:00Z', updatedAt: '2027-01-01T00:00:00Z',
  caption: 'Private fixture caption',
};

function subscription(token = randomUUID()): ReminderSubscription {
  return {
    endpoint: `https://web.push.apple.com/${token}`,
    keys: { p256dh: generateVAPIDKeys().publicKey, auth: randomBytes(16).toString('base64url') },
  };
}

test('cutoffs use the saved date, wall time and timezone (including DST and date rollover)', () => {
  const publish = scheduledInstant(sample);
  assert.equal(publish, Date.parse('2027-01-09T23:20:00Z'));
  assert.equal(reminderDue(publish, 60), Date.parse('2027-01-09T22:20:00Z'));
  assert.equal(reminderDue(publish, 5), Date.parse('2027-01-09T23:15:00Z'));
  assert.equal(scheduledInstant({ ...sample, timezone: 'America/Sao_Paulo' }), Date.parse('2027-01-10T03:20:00Z'));
  assert.equal(scheduledInstant({ ...sample, scheduledOn: '2027-10-31', hour: '02:30' }), Date.parse('2027-10-31T00:30:00Z'));
  assert.equal(scheduledInstant({ ...sample, scheduledOn: '2027-03-28', hour: '02:30' }), undefined);
  assert.equal(scheduledInstant({ ...sample, scheduledOn: '2027-02-29' }), undefined);
  assert.equal(scheduledInstant({ ...sample, timezone: 'not/a_timezone' }), undefined);
  assert.equal(scheduledInstant({ ...sample, status: 'skipped' }), undefined);
  assert.equal(scheduledInstant({ ...sample, channelPosts: { instagram: { status: 'posted' } } }), undefined);
  assert.equal(scheduledInstant({ ...sample, channelPosts: { instagram: { status: 'scheduled' } } }), publish);
});

test('enrollment and reschedule never backfill a cutoff; a task restart only catches up inside the delivery window', () => {
  const publish = Date.parse('2027-01-10T12:00:00Z');
  for (const minutes of [60, 5] as const) {
    const due = reminderDue(publish, minutes);
    assert.equal(isDue(publish, minutes, due - 1, due - 1), false);
    assert.equal(isDue(publish, minutes, due - 1, due), true);
    assert.equal(isDue(publish, minutes, due - 1, due + 89_999), true);
    assert.equal(isDue(publish, minutes, due + 1, due + 15_000), false);
    assert.equal(isDue(publish, minutes, due - 1, due + 90_000), false);
    assert.equal(isDue(publish, minutes, due - 1, publish), false);
  }
});

test('accepts known push origins and creates a bounded encrypted request without network access', async () => {
  const push = subscription();
  assert.deepEqual(subscriptionFrom(push), push);
  assert.ok(subscriptionFrom({ ...push, endpoint: 'https://fcm.googleapis.com/fcm/send/browser:token' }));
  assert.ok(subscriptionFrom({ ...push, endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/browser-token' }));
  for (const endpoint of [
    'https://example.test/endpoint', 'https://web.push.apple.com.example.test/token',
    'https://web.push.apple.com:443/token', 'https://web.push.apple.com/token?other=where',
    'http://web.push.apple.com/token', 'https://web.push.apple.com/a/../token',
  ]) assert.equal(subscriptionFrom({ ...push, endpoint }), undefined);

  const text = '{"minutes":5,"language":"pt"}';
  const topic = randomUUID().replaceAll('-', '');
  const transport = socialPushSender({ subject: 'https://admin.example.test', ...generateVAPIDKeys() },
    async (url, init) => {
      assert.equal(url, push.endpoint);
      assert.equal(init?.method, 'POST');
      assert.equal(init?.redirect, 'manual');
      assert.ok(init?.signal);
      const headers = new Headers(init.headers);
      assert.equal(headers.get('content-encoding'), 'aes128gcm');
      assert.equal(headers.get('topic'), topic);
      assert.equal(headers.get('ttl'), '60');
      assert.match(headers.get('authorization') ?? '', /^vapid /i);
      assert.ok(init.body instanceof Uint8Array);
      assert.ok(!Buffer.from(init.body).includes(text));
      return new Response(null, { status: 429, headers: { 'Retry-After': '20' } });
    },
  );
  assert.deepEqual(await transport(push, text, topic, 60), { status: 429, retryAfter: '20' });
});

const db = (text: string, values?: readonly unknown[]) => runInTransaction((client) => client.query(text, values));
const envEnabled = process.env.SOCIAL_REMINDER_DB_QA === '1';

test('PostgreSQL: authorization, opt-in, reschedule, deduplication, retries and cancellation', { skip: !envEnabled }, async (t) => {
  assert.equal(process.env.DB_HOST, '127.0.0.1');
  assert.equal(process.env.DB_NAME, 'tn_reminder_qa');
  assert.equal(process.env.DB_SSL, 'false');
  const run = randomUUID();
  const [admin, other, designer] = ['admin', 'other', 'designer'].map((role) => `${role}-${run}`);
  const ids = ['hour', 'five', 'cancel', 'deleted', 'revoked', 'long-past', 'near'].map((id) => `${id}-${run}`);
  const [hour, five, cancel, deleted, revoked, longPast, near] = ids;
  const secret = randomBytes(32).toString('hex');
  process.env.ACCOUNT_SESSION_SECRET = secret;
  const sessions = createSessionTools(() => secret);
  const credentials = (sub: string) => `${sessionCookieName}=${sessions.createSessionToken(sub)}`;
  const request = (sub: string | null, input: unknown) =>
    handlePrivate({ token: sessions.sealPayload({ action: 'social-post-reminder', input }, 60) }, sub ? credentials(sub) : undefined);
  const optIn = (actorId: string, postId: string, push: ReminderSubscription) =>
    socialReminderRequest(actorId, { operation: 'enable', postId, subscription: push, language: 'pt' });
  const userStatus = (actorId: string, postId: string, deviceId: string, observedEndpoint?: string | null) =>
    socialReminderRequest(actorId, { operation: 'status', postId, deviceId, observedEndpoint });
  const publish = (minutes: number) => Math.floor(Date.now() / 60_000) * 60_000 + minutes * 60_000;
  const document = (id: string, instant: number) => {
    const iso = new Date(instant).toISOString();
    return { ...sample, id, timezone: 'UTC', scheduledOn: iso.slice(0, 10), hour: iso.slice(11, 16) };
  };
  const inserted = (value: ReturnType<typeof document>) => db(
    'insert into social_post (id, version, party_id, document) values ($1,$2,$3,$4)',
    [value.id, value.version, value.partyId, value],
  );
  const update = (id: string, patch: unknown) =>
    db('update social_post set document = document || $2::jsonb where id = $1', [id, JSON.stringify(patch)]);
  const beforeCutoffs = async (id: string) => {
    await db("update social_post set reminder_schedule_since = now() - interval '1 day' where id = $1", [id]);
    await db("update social_post_reminder set enabled_at = now() - interval '1 day' where post_id = $1", [id]);
  };
  t.after(async () => {
    await db('delete from social_post where id = any($1)', [ids]);
    await db('delete from social_push_device where actor_id = any($1)', [[admin, other, designer]]);
    await db('delete from profile where sub = any($1)', [[admin, other, designer]]);
    delete process.env.SOCIAL_WEB_PUSH_VAPID;
    delete process.env.ACCOUNT_SESSION_SECRET;
  });
  for (const sub of [admin, other, designer]) {
    const role = sub === designer ? 'designer' : 'admin';
    const profile = {
      sub, email: `${sub}@example.test`, username: sub, givenName: 'Synthetic', familyName: role,
      emailVerified: true, providers: [{ provider: 'cognito', subject: sub }], status: 'active', role,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    await db(
      `insert into profile (sub,email,email_verified,username,given_name,family_name,created_at,updated_at,status,role,document)
       values ($1,$2,true,$1,'Synthetic',$3,$4,$4,'active',$3,$5)`, [sub, profile.email, role, profile.createdAt, profile],
    );
  }
  for (const id of ids) await inserted(document(id, publish(id === longPast ? -1 : id === near ? 30 : 180)));
  delete process.env.SOCIAL_WEB_PUSH_VAPID;
  assert.deepEqual((await request(admin, { operation: 'status', postId: hour })).body.result,
    { publicKey: null, device: false, enabled: false, offsets: [] });
  const vapid = generateVAPIDKeys();
  process.env.SOCIAL_WEB_PUSH_VAPID = JSON.stringify(vapid);
  assert.equal((await request(null, { operation: 'status', postId: hour })).body.ok, false);
  assert.equal((await request(designer, { operation: 'status', postId: hour })).body.ok, false);
  assert.deepEqual((await request(admin, { operation: 'status', postId: hour })).body.result,
    { publicKey: vapid.publicKey, device: false, enabled: false, offsets: [60, 5] });
  const iphone = subscription();
  const secondDevice = subscription();
  const secondAdmin = subscription();
  assert.equal(await optIn(admin, longPast, iphone), 'too-late');
  assert.deepEqual((await optIn(admin, near, iphone) as { status: { offsets: number[] } }).status.offsets, [5]);
  const enroll = async (actor: string, post: string, push: ReminderSubscription) => {
    const result = await optIn(actor, post, push) as { id: string; status: { enabled: boolean } };
    assert.equal(result.status.enabled, true);
    return result.id;
  };
  const iphoneId = await enroll(admin, hour, iphone);
  await enroll(admin, five, iphone);
  const otherDeviceId = await enroll(admin, hour, secondDevice);
  const otherAdminId = await enroll(other, five, secondAdmin);
  assert.equal(await optIn(other, hour, iphone), 'other-account');
  for (const id of [cancel, deleted, revoked]) await enroll(admin, id, iphone);
  await update(cancel, { channelPosts: { instagram: { status: 'posted' } } });
  await update(cancel, { channelPosts: { instagram: { status: 'scheduled' } } });
  assert.equal((await db('select 1 from social_post_reminder where post_id = $1', [cancel])).rowCount, 0);
  await db('delete from social_post where id = $1', [deleted]);
  assert.equal((await db('select 1 from social_post_reminder where post_id = $1', [deleted])).rowCount, 0);
  await socialReminderRequest(admin, { operation: 'disable', postId: revoked, deviceId: iphoneId });
  await socialReminderRequest(other, { operation: 'disable', postId: hour, deviceId: iphoneId });
  await socialReminderRequest(other, { operation: 'clear-device', observedEndpoint: iphone.endpoint });
  assert.equal((await userStatus(admin, hour, iphoneId) as { enabled: boolean }).enabled, true);
  assert.equal((await userStatus(other, hour, iphoneId) as { enabled: boolean }).enabled, false);
  assert.equal((await userStatus(admin, hour, randomUUID(), iphone.endpoint) as { deviceId: string }).deviceId, iphoneId);

  const calls: { id: string; minutes: number; endpoint: string }[] = [];
  let first = true;
  const send = async (push: ReminderSubscription, payload: string, topic: string, ttl: number) => {
    const data = JSON.parse(payload);
    assert.deepEqual(Object.keys(data).sort(), ['id', 'language', 'minutes']);
    assert.equal(data.language, 'pt');
    assert.equal(topic, data.id.replaceAll('-', ''));
    assert.ok(ttl > 0 && ttl <= 90);
    calls.push({ id: data.id, minutes: data.minutes, endpoint: push.endpoint });
    if (push.endpoint === secondAdmin.endpoint) return { status: 410 };
    if (data.minutes === 5 && first) {
      first = false;
      return { status: 503, retryAfter: '5' };
    }
    return { status: 201 };
  };
  await update(hour, document(hour, publish(60)));
  await update(five, document(five, publish(5)));
  await sweepSocialReminders(send);
  assert.equal(calls.length, 0, 'rescheduling after the cutoff does not backfill');
  await beforeCutoffs(hour);
  await beforeCutoffs(five);
  // Capture the active intervals without waiting for wall-clock publication.
  await update(hour, { caption: 'An unrelated edit' });
  await Promise.all([sweepSocialReminders(send), sweepSocialReminders(send)]);
  assert.deepEqual(calls.map((entry) => entry.minutes).sort(), [5, 5, 60, 60]);
  assert.equal((await db('select 1 from social_push_device where id = $1', [otherAdminId])).rowCount, 0);
  await db("update social_reminder_delivery set retry_at = now() - interval '1 second' where post_id = $1 and state = 'retry'", [five]);
  await sweepSocialReminders(send);
  await sweepSocialReminders(send);
  assert.equal(calls.length, 5);
  const fiveCalls = calls.filter((entry) => entry.minutes === 5 && entry.endpoint === iphone.endpoint);
  assert.equal(fiveCalls.length, 2);
  assert.equal(fiveCalls[0].id, fiveCalls[1].id);
  const deliveryId = fiveCalls[0].id;
  assert.equal((await request(admin, { operation: 'resolve', deliveryId })).body.result, five);
  assert.equal((await request(other, { operation: 'resolve', deliveryId })).body.result, null);
  assert.equal((await request(null, { operation: 'resolve', deliveryId })).body.ok, false);
  await update(hour, document(hour, publish(180)));
  assert.deepEqual((await userStatus(admin, hour, iphoneId) as { offsets: number[] }).offsets, [60, 5]);
  await sweepSocialReminders(send);
  assert.equal(calls.length, 5, 'rescheduling keeps enrollment but does not send before the new cutoffs');

  // Losing permission or the subscription removes all reminders for just that device.
  await userStatus(admin, five, iphoneId, null);
  assert.equal((await db('select 1 from social_post_reminder where device_id = $1', [iphoneId])).rowCount, 0);
  assert.equal((await userStatus(admin, hour, otherDeviceId) as { enabled: boolean }).enabled, true);
  await db("update profile set role = 'user' where sub = $1", [admin]);
  await sweepSocialReminders(send);
  assert.equal((await db('select 1 from social_push_device where id = $1', [otherDeviceId])).rowCount, 0);
  assert.equal(calls.length, 5, 'no sends after permission or admin revocation');
});
