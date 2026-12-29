import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { generateVAPIDKeys } from 'web-push';
import { runInTransaction } from '../../api/src/sql-store.ts';

// Use a disposable loopback database, production Admin build, and the API's
// listen() entry point (not main.ts). There is no live push worker in this test.
const require = createRequire(import.meta.url);
const { devices, webkit } = require('playwright');
const origin = 'http://127.0.0.1:4968';
const { ACCOUNT_SESSION_SECRET: secret } = process.env;
const db = (text, values = []) => runInTransaction((client) => client.query(text, values));

test('mobile WebKit opt-in, permission denial, recovery and private post link', async (t) => {
  assert.equal(process.env.DB_HOST, '127.0.0.1');
  assert.equal(process.env.DB_NAME, 'tn_reminder_qa');
  assert.equal(process.env.DB_SSL, 'false');
  assert.ok(secret?.length >= 32);
  const sessions = createSessionTools(() => secret);
  const suffix = randomUUID();
  const sub = `qa-${suffix}`;
  const otherSub = `qa-other-${suffix}`;
  const postId = `qa-announcement-${suffix}`;
  const otherPost = `qa-other-post-${suffix}`;
  const posts = [postId, otherPost];
  const accounts = [sub, otherSub];
  const createdAt = new Date().toISOString();
  const date = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const feature = 'Lembretes do post';
  const url = `${origin}/social/${postId}`;
  const endpoint = `https://web.push.apple.com/${suffix}`;
  const subscription = {
    endpoint, keys: { p256dh: generateVAPIDKeys().publicKey, auth: randomBytes(16).toString('base64url') },
  };
  t.after(async () => {
    await db('delete from social_post where id = any($1)', [posts]);
    await db('delete from social_push_device where actor_id = any($1)', [accounts]);
    await db('delete from profile where sub = any($1)', [accounts]);
  });
  for (const [index, account] of accounts.entries()) {
    const profile = {
      sub: account, email: `${account}@example.test`, username: `synthetics${index}`, givenName: 'Sintético',
      familyName: 'QA', emailVerified: true, providers: [{ provider: 'cognito', subject: account }],
      status: 'active', role: 'admin', createdAt, updatedAt: createdAt,
    };
    await db(
      `insert into profile (sub,email,email_verified,username,given_name,family_name,created_at,updated_at,status,role,document)
       values ($1,$2,true,$3,'Sintético','QA',$4,$4,'active','admin',$5)`,
      [account, profile.email, profile.username, createdAt, profile],
    );
  }
  for (const id of posts) {
    await db('insert into social_post (id, version, party_id, document) values ($1,1,$2,$3)',
      [id, 'geral', {
        id, partyId: 'geral', brand: 'tropical-nomads', name: id === postId ? 'Post de exemplo · QA' : 'Outro post · QA',
        type: 'custom', kind: 'feed', medium: 'static', version: 1, caption: 'Rascunho sintético para testar lembretes.',
        status: 'planned', scheduledOn: date, hour: '20:00', timezone: 'America/Sao_Paulo',
        artDueOn: date, reviewDueOn: date, createdAt, updatedAt: createdAt,
      }],
    );
  }

  const browser = await webkit.launch();
  t.after(() => browser.close());
  async function context({ installed, deny = false, actor = sub, locale = 'pt-BR' }) {
    const result = await browser.newContext({ ...devices['iPhone 13'], locale, deviceScaleFactor: 1 });
    await result.route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    if (actor) await result.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(actor), url: origin }]);
    await result.addInitScript(({ installed, deny, subscription }) => {
      // Linux WebKit cannot install an iPhone PWA or grant Apple device
      // permission. Keep the real service-worker registration and mock only
      // the OS-side permission and PushManager's provider subscription.
      Object.defineProperty(navigator, 'standalone', { value: installed });
      if (!('PushManager' in window)) Object.defineProperty(window, 'PushManager', { value: class {} });
      if (!('Notification' in window)) Object.defineProperty(window, 'Notification', { value: class {} });
      let permission = localStorage.getItem('mock-notifications') ?? 'default';
      window.subscriptionRequests = 0;
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => permission });
      const register = navigator.serviceWorker.register.bind(navigator.serviceWorker);
      const push = {
        endpoint: subscription.endpoint,
        options: { applicationServerKey: null },
        toJSON: () => subscription,
        unsubscribe: async () => { localStorage.removeItem('mock-endpoint'); return true; },
      };
      Object.defineProperty(navigator.serviceWorker, 'register', {
        value: async (...args) => {
          await register(...args);
          const worker = await navigator.serviceWorker.ready;
          return {
            active: worker.active,
            pushManager: {
              getSubscription: async () => localStorage.getItem('mock-endpoint') ? push : null,
              subscribe: async ({ userVisibleOnly, applicationServerKey }) => {
                if (!userVisibleOnly || applicationServerKey.length !== 65) throw new Error('invalid subscription options');
                window.subscriptionRequests++;
                if (deny) {
                  permission = 'denied';
                  throw new DOMException('Denied', 'NotAllowedError');
                }
                permission = 'granted';
                localStorage.setItem('mock-notifications', permission);
                localStorage.setItem('mock-endpoint', '1');
                return push;
              },
            },
          };
        },
      });
    }, { installed, deny, subscription });
    return result;
  }

  await t.test('regular Safari shows installation steps without asking for permission', async () => {
    const tab = await context({ installed: false, locale: 'en-GB' });
    try {
      const page = await tab.newPage();
      await page.goto(url);
      const card = page.getByRole('region', { name: 'Post reminders' });
      await card.getByText(/Home Screen/).waitFor();
      assert.equal(await card.getByRole('button').count(), 0);
      assert.equal(await page.evaluate(() => window.subscriptionRequests), 0);
    } finally { await tab.close(); }
  });

  await t.test('installed viewport requests permission on tap and scopes opt-in to a single saved post', async () => {
    const app = await context({ installed: true });
    try {
      const page = await app.newPage();
      await page.goto(url);
      const card = page.getByRole('region', { name: feature });
      const enable = card.getByRole('button', { name: 'Lembrar-me' });
      await enable.waitFor();
      assert.equal(await page.evaluate(() => window.subscriptionRequests), 0);
      await enable.click();
      await card.getByText('Lembretes ativados para este post.').waitFor();
      assert.equal(await page.evaluate(() => window.subscriptionRequests), 1);
      const response = await page.request.get(`${origin}/social-reminders-sw.js`);
      assert.equal(response.status(), 200);
      assert.match(response.headers()['content-type'], /javascript/);
      assert.equal(response.headers()['cache-control'], 'no-store');
      const { rows: [device] } = await db('select id from social_push_device where actor_id = $1', [sub]);
      assert.ok(device?.id);
      const rect = await card.boundingBox();
      assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 390 && rect.height >= 44);
      await app.clearCookies({ name: 'tn-social-push-device' });
      await page.reload();
      await card.getByRole('button', { name: 'Desativar para este post' }).waitFor();

      const { rows: [delivery] } = await db(
        `insert into social_reminder_delivery (post_id,device_id,publish_at,minutes_before,state,attempts)
         values ($1,$2,$3,60,'sent',1) returning id`, [postId, device.id, `${date}T23:00:00Z`],
      );
      const target = `${origin}/social/reminder/${delivery.id}`;
      await page.goto(target);
      await page.waitForURL(url);
      await card.getByRole('button', { name: 'Desativar para este post' }).waitFor();
      const other = await context({ installed: true, actor: otherSub });
      try {
        const page = await other.newPage();
        await page.goto(target);
        await page.waitForURL(`${origin}/social`);
      } finally { await other.close(); }
      const signedOut = await context({ installed: true, actor: null });
      try {
        const page = await signedOut.newPage();
        await page.goto(target);
        await page.waitForURL((value) =>
          value.pathname === '/account/sign-in' && value.searchParams.get('next') === `/social/reminder/${delivery.id}`);
      } finally { await signedOut.close(); }

      await page.goto(`${origin}/social/${otherPost}`);
      await enable.waitFor();
      assert.equal(await card.getByRole('button', { name: 'Desativar para este post' }).count(), 0);
      await page.goto(url);
      await card.getByRole('button', { name: 'Desativar para este post' }).click();
      await card.getByText('Lembretes desativados para este post.').waitFor();
      assert.equal((await db('select 1 from social_post_reminder where device_id = $1 and post_id = $2', [device.id, postId])).rowCount, 0);
      await enable.click();
      await card.getByText('Lembretes ativados para este post.').waitFor();
      for (const path of [process.env.SOCIAL_REMINDER_SCREENSHOT, process.env.SOCIAL_REMINDER_PR_SCREENSHOT]) {
        if (path) await page.screenshot({ path, animations: 'disabled' });
      }
      await app.clearCookies({ name: 'tn-social-push-device' });
      await card.getByRole('button', { name: 'Desativar neste dispositivo' }).click();
      await card.getByText('Lembretes desativados neste dispositivo.').waitFor();
      assert.equal((await db('select 1 from social_push_device where actor_id = $1', [sub])).rowCount, 0);
    } finally { await app.close(); }
  });

  await t.test('denied permission leaves no opt-in', async () => {
    const app = await context({ installed: true, deny: true, actor: otherSub });
    try {
      const page = await app.newPage();
      await page.goto(url);
      const card = page.getByRole('region', { name: feature });
      await card.getByRole('button', { name: 'Lembrar-me' }).click();
      await card.getByText(/As notificações estão bloqueadas/).waitFor();
      assert.equal(await page.evaluate(() => window.subscriptionRequests), 1);
      assert.equal((await db('select 1 from social_push_device where actor_id = $1', [otherSub])).rowCount, 0);
    } finally { await app.close(); }
  });
});
