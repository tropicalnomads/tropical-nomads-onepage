import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSessionTools } from 'tropical-nomads-account';
import { attachVerifiedSignIn, parseSocialPost } from 'tropical-nomads-shared';
import { listen } from '../../api/src/server.ts';
import { commitCreateProduction } from '../../api/src/production.ts';

const secret = 'admin-loading-browser-fixtures-only-never-use-on-a-real-service';
assert.equal(process.env.ACCOUNT_SESSION_SECRET, secret);
for (const name of ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'ASSETS_BUCKET']) {
  assert.ok(!process.env[name], `Unset ${name}`);
}

const root = mkdtempSync(join(tmpdir(), 'admin-loading-'));
process.env.TROPICAL_NOMADS_OPERATIONAL_ROOT = root;
const sessions = createSessionTools(() => secret);
const stamp = '2026-12-01T10:00:00Z';
const profiles = ['admin', 'user', 'door'].map((role) => {
  const sub = `browser-${role}`;
  const result = attachVerifiedSignIn([], {
    sub, provider: 'cognito', providerSubject: sub, email: `${sub}@example.test`,
    emailVerified: true, username: sub, givenName: 'Browser', familyName: role,
  }, stamp);
  assert.ok(result.ok);
  return { ...result.value.profile, role };
});

function seed(file, content) {
  writeFileSync(join(root, `${file}.json`), JSON.stringify({ schemaVersion: 1, ...content }));
}

seed('profiles', { profiles, billingAddresses: [], paymentMethods: [] });
for (const file of ['orders', 'payment-traces', 'issued-tickets', 'check-ins', 'door-invites', 'guest-lists', 'stock-counts']) {
  seed(file, { records: [] });
}
const production = await commitCreateProduction({ role: 'admin', actorId: 'browser-admin' }, {
  title: 'Loading Fixture Event', dateStart: '2027-03-12', city: 'Dublin',
  venueName: 'Fixture Hall', currency: 'EUR', brand: 'tropical-groove',
}, root);
const post = parseSocialPost({
  id: 'loading-fixture-post', version: 1, partyId: 'geral', brand: '@tropicalnomads.events',
  accounts: ['@tropicalnomads.events'], collabAccounts: [], type: 'custom', kind: 'feed',
  medium: 'static', name: 'Loading Fixture Post', scheduledOn: '2027-03-12', hour: '18:00',
  timezone: 'Europe/Dublin', caption: 'Fixture caption', status: 'planned', designer: '',
  artDueOn: '2027-03-10', reviewDueOn: '2027-03-11', imported: false,
  channels: ['instagram'], createdAt: stamp, updatedAt: stamp,
});
assert.ok(post.ok, JSON.stringify(post));
seed('social-posts', { records: [
  post.value,
  { ...post.value, id: 'loading-fixture-post-en' },
  { ...post.value, id: 'loading-fixture-post-pt' },
  { ...post.value, id: 'loading-fixture-art-post', name: 'Loading Fixture Artwork' },
] });

const api = await listen(0, '127.0.0.1');
const upstream = `http://127.0.0.1:${api.address().port}`;
const publicReads = new Set(['/health', '/events', '/events/upcoming', '/events/past', '/artists', '/venues', '/partners']);
const privateActions = new Set([
  'session-profile', 'snapshot', 'admin-orders', 'admin-parties',
  'list-productions', 'read-production', 'change-production',
  'read-bookings', 'save-friend-party',
  'read-social-calendar', 'list-social', 'list-social-designers', 'read-social-post',
  'list-social-extras', 'save-social-post', 'add-social-post', 'upload-social-art', 'read-social-art',
]);
const traces = [];
let control;

const proxy = createServer(async (req, res) => {
  const json = (status, data) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
  try {
    if (req.url === '/fixture' && req.headers['x-fixture-key'] === secret) {
      if (req.method === 'GET') return json(200, { traces, productionId: production.id, control: control?.action });
      assert.equal(req.method, 'POST');
      control?.release?.();
      control = await readBody(req).then(JSON.parse);
      if (!control) return json(200, null);
      assert.ok(privateActions.has(control.action), `Unknown action ${control.action}`);
      assert.ok(['hold', 'fail'].includes(control.mode));
      return json(200, traces.length);
    }

    // Reject non-local targets and unlisted actions (mail, remote imports, etc.)
    // before contacting the application. Hono still checks the original auth.
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) return json(404, { error: 'Fixture route unavailable' });
    const url = new URL(req.url, upstream);
    assert.equal(url.origin, upstream);
    let body;
    let trace;
    if (req.method === 'POST' && url.pathname === '/private') {
      body = await readBody(req);
      const { action } = sessions.openPayload(JSON.parse(body).token) ?? {};
      if (!privateActions.has(action)) {
        console.error('Blocked fixture action:', action);
        return json(400, { error: 'Outside browser fixture' });
      }
      trace = { action, started: Date.now() };
      traces.push(trace);
      if (control?.action === action && !control.used) {
        control.used = true;
        if (control.mode === 'fail') {
          trace.status = 503;
          return json(503, { error: 'Injected local fixture failure' });
        }
        trace.held = true;
        const { promise, resolve } = Promise.withResolvers();
        control.release = resolve;
        const timer = setTimeout(resolve, 12_000);
        await promise;
        clearTimeout(timer);
        trace.released = Date.now();
      }
    } else if (req.method !== 'GET' || !publicReads.has(url.pathname)) {
      return json(404, { error: 'Outside browser fixture' });
    }
    const response = await fetch(url, {
      method: req.method, body, redirect: 'error',
      headers: { 'content-type': 'application/json', cookie: req.headers.cookie ?? '' },
    });
    if (trace) trace.status = response.status;
    res.writeHead(response.status, { 'content-type': 'application/json' }).end(await response.text());
  } catch (error) {
    console.error(error);
    json(500, { error: 'Fixture proxy failed' });
  }
});

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

const port = Number(process.env.ADMIN_LOADING_API_PORT ?? '4967');
proxy.listen(port, '127.0.0.1', () => {
  console.log(`Hono: ${upstream} | Proxy: http://127.0.0.1:${port} | Disposable JSON: ${root}`);
});
