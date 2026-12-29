import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../public/social-reminders-sw.js', import.meta.url), 'utf8');

test('push worker shows only generic EN/PT alerts, dedupes by tag and opens only a same-origin reminder link', async () => {
  const origin = 'https://admin.example.test';
  const id = 'a7654321-d86e-1111-2222-123456789abc';
  const opened: string[] = [];
  const notifications: { title: string; options: NotificationOptions }[] = [];
  const events = new Map<string, (event: unknown) => void>();
  const self = {
    location: { origin },
    clients: { openWindow: async (target: string) => { opened.push(target); } },
    registration: {
      showNotification: async (title: string, options: NotificationOptions) => { notifications.push({ title, options }); },
    },
    addEventListener: (name: string, callback: (event: unknown) => void) => events.set(name, callback),
  };
  runInNewContext(script, { self, URL });
  assert.equal(events.has('fetch'), false, 'no interception or offline cache for private pages');

  const waitUntil = (work: Promise<unknown>) => { void work; };
  for (const [language, minutes] of [['pt', 5], ['en', 60]] as const) {
    events.get('push')?.({
      data: { json: () => ({ id, language, minutes, caption: 'Private caption', title: 'Private title' }) }, waitUntil,
    });
  }
  assert.equal(notifications.length, 2);
  assert.match(notifications[0].options.body ?? '', /5 minutos/);
  assert.match(notifications[1].options.body ?? '', /1 hour/);
  assert.equal(notifications[0].options.tag, notifications[1].options.tag);
  assert.doesNotMatch(JSON.stringify(notifications), /Private|caption/);
  let closed = 0;
  for (const value of ['https://elsewhere.test/', '../social', id]) {
    events.get('notificationclick')?.({ notification: { data: { id: value }, close: () => { closed++; } }, waitUntil });
  }
  assert.equal(closed, 3);
  assert.deepEqual(opened, [`${origin}/social/reminder/${id}`]);
});
