import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { emptyProduction, languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, set API_BASE_URL=http://127.0.0.1:4981 and
// ACCOUNT_SESSION_SECRET=synthetic-admin-events-overview-test-key for build and start:
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4982
// Then run `node --test apps/admin/test/admin-mobile-menu.browser.mjs` with
// Playwright and WebKit installed. NODE_PATH may point to an external installation.
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4982';
const sessions = createSessionTools(() => 'synthetic-admin-events-overview-test-key');
const eventId = 'menu-fixture';
const eventPath = `/admin/events/${eventId}`;
const now = new Date();
const dateStart = `${now.toISOString().slice(0, 10)}T21:00:00.000Z`;
const party = {
  id: eventId, origin: 'admin', publication: 'draft', revisions: [],
  event: { id: eventId, title: 'Tropical Sessions', dateStart, description: '', timezone: 'Europe/Lisbon', offers: [] },
};
const production = emptyProduction({
  id: `${eventId}-production`, title: party.event.title, dateStart,
  brand: 'tropical-groove', currency: 'EUR', now: now.toISOString(), partyId: eventId,
});
const profiles = ['admin', 'door', 'designer', 'user'].map((role) => ({ sub: role, role, status: 'active' }));
const snapshot = {
  accounts: { profiles }, tickets: [], orders: [], invites: [], guestLists: [],
  checkIns: [], traces: [], parties: [], eventIds: [], titles: [],
};
const reads = new Map([
  ['snapshot', snapshot], ['accounts', snapshot.accounts], ['admin-parties', [party]],
  ['list-productions', [production]], ['admin-orders', []], ['admin-shop-products', []], ['list-social', []],
  ['guest-lists', []],
  ['read-bookings', { desk: { tours: [], pitches: [] }, parties: [], outsideEurope: [] }],
]);

async function startFixture() {
  const unexpected = [];
  const fixture = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET') {
      if (['/catalog', '/artists', '/venues', '/partners', '/events', '/events/upcoming', '/events/past'].includes(req.url)) {
        return json({ events: [], artists: [], venues: [], partners: [] });
      }
      if (req.url === '/ticket-sales') return json({ sales: [] });
    } else if (req.method === 'POST' && req.url === '/private') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const { action } = sessions.openPayload(JSON.parse(raw).token) ?? {};
      const sub = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
      const profile = profiles.find((row) => row.sub === sub);
      if (profile) {
        const reply = (result) => json({ ok: true, result });
        if (action === 'session-profile') return reply(profile);
        if (sub === 'admin' && reads.has(action)) return reply(reads.get(action));
        if (sub === 'door' && action === 'snapshot') return reply(snapshot);
        if (sub === 'designer' && action === 'list-social') return reply([]);
      }
      unexpected.push(`${sub}: ${action}`);
      return json({ ok: false, error: 'Unexpected fixture action' }, 405);
    }
    unexpected.push(`${req.method} ${req.url}`);
    return res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => {
    fixture.once('error', reject);
    fixture.listen(4981, '127.0.0.1', resolve);
  });
  return { unexpected, close: () => fixture.close() };
}

const paths = {
  events: ['/events', '/finances', '/admin/events', '/admin/artists', '/social', '/check-in'],
  bookings: ['/bookings', '/bookings/tours', '/bookings/parties', '/bookings/artists', '/bookings/mail'],
  shop: ['/admin/shops/dashboard', '/admin/shops', '/admin/orders'],
  door: ['/', '/check-in'],
};
const labels = {
  en: {
    area: 'Events', nav: 'Workspace navigation', switchArea: 'Switch workspace', signOut: 'Sign out',
    links: ['Overview', 'Finances', 'Event catalog', 'Artists', 'Social Media', 'Check-in'],
  },
  pt: {
    area: 'Eventos', nav: 'Navegação da área', switchArea: 'Trocar de área', signOut: 'Sair',
    links: ['Visão geral', 'Finanças', 'Catálogo de eventos', 'Artistas', 'Redes sociais', 'Validar ingressos'],
  },
};

async function openPage(browser, { width = 320, height = 568, lang = 'en', installed = false, role = 'admin' } = {}) {
  const viewport = { width, height };
  const context = await browser.newContext({
    ...devices[width < 1024 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: lang === 'pt' ? 'pt-PT' : 'en-GB',
    serviceWorkers: 'block',
  });
  await context.addInitScript(({ installed, lang, key }) => {
    // Model iOS's standalone flag; the Linux runner cannot install a Home Screen app.
    Object.defineProperty(navigator, 'standalone', { value: installed });
    localStorage.setItem(key, lang);
  }, { installed, lang, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const proxy = /^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/;
    return url.origin === origin && !proxy.test(url.pathname) ? route.continue() : route.abort();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  return { context, page, header: page.getByRole('banner'), trigger: page.locator('header summary:visible') };
}

async function target(locator, width, height) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `44px target: ${await locator.innerText()} (${JSON.stringify(box)})`);
  assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, 'Target fits horizontally');
  if (height) assert.ok(box.y >= 0 && box.y + box.height <= height, 'Target is visible without scrolling');
  return box;
}

async function hrefs(nav) {
  return nav.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

async function activeLink(nav, name, current) {
  assert.equal(await nav.locator('[aria-current]').count(), 1);
  assert.equal(await nav.getByRole('link', { name, exact: true }).getAttribute('aria-current'), current);
}

test('shared workspace header with synthetic sessions and API', { timeout: 100_000 }, async (t) => {
  const fixture = await startFixture();
  t.after(() => fixture.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const lang of ['en', 'pt']) {
      for (const installed of [false, true]) {
        await t.test(`${width}x${height} ${lang}${installed ? ' simulated standalone' : ' browser'}`, async (t) => {
          const { context, page, header, trigger } = await openPage(browser, { width, height, lang, installed });
          t.after(() => context.close());
          const text = labels[lang];
          await page.goto(`${origin}/finances`);
          await page.evaluate(() => document.fonts.ready);
          assert.equal(await page.evaluate(() => navigator.standalone), installed);
          const home = header.getByRole('link', { name: text.area, exact: true });
          assert.equal(await home.getAttribute('href'), '/events');
          await home.getByText(text.links[1], { exact: true }).waitFor();
          const a = await target(home, width, height);
          const b = await target(trigger, width, height);
          assert.ok(Math.abs((a.y + a.height / 2) - (b.y + b.height / 2)) <= 1, 'Header controls center on the same row');
          const nav = header.getByRole('navigation', { name: text.nav });
          assert.equal(await nav.count(), 0, 'Closed disclosure hides its links from the accessible tree');
          await trigger.tap();
          await nav.waitFor();
          assert.deepEqual(await hrefs(nav), paths.events);
          assert.deepEqual(await nav.getByRole('link').allTextContents(), text.links);
          await activeLink(nav, text.links[1], 'page');
          for (const link of await nav.getByRole('link').all()) await target(link, width, height);
          const area = header.getByRole('link', { name: text.switchArea });
          const logout = header.getByRole('button', { name: text.signOut });
          assert.equal(await area.getAttribute('href'), '/');
          const switchBox = await target(area, width, height);
          const signOutBox = await target(logout, width, height);
          assert.equal(switchBox.y, signOutBox.y, 'Secondary actions align');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          assert.equal(await header.evaluate((element) => {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const range = document.createRange();
              range.selectNodeContents(walker.currentNode);
              if (!walker.currentNode.parentElement.closest('.sr-only') &&
                [...range.getClientRects()].some((rect) => rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1))) {
                return walker.currentNode.textContent;
              }
            }
            return null;
          }), null, 'No visible text runs outside the viewport');
          if (width === 320 && lang === 'pt' && installed && process.env.ADMIN_MENU_SCREENSHOT) {
            await page.screenshot({ path: process.env.ADMIN_MENU_SCREENSHOT, animations: 'disabled' });
          }
          await header.tap({ position: { x: 5, y: 8 } });
          await nav.waitFor({ state: 'hidden' });
          await trigger.focus();
          await page.keyboard.press('Enter');
          await nav.waitFor();
          const current = nav.getByRole('link', { name: text.links[1], exact: true });
          await current.focus();
          assert.ok(await current.evaluate((node) => node.matches(':focus-visible') && getComputedStyle(node).outlineStyle !== 'none'));
          await page.keyboard.press('Escape');
          await nav.waitFor({ state: 'hidden' });
          assert.ok(await trigger.evaluate((node) => document.activeElement === node));
          await page.keyboard.press('Space');
          await nav.waitFor();
          await page.getByRole('main').getByRole('link').first().focus();
          await nav.waitFor({ state: 'hidden' });
          await trigger.tap();
          await current.tap();
          await nav.waitFor({ state: 'hidden' });
        });
      }
    }
  }

  await t.test('links stay open while loading and close on path or query navigation', async (t) => {
    const { context, page, header, trigger } = await openPage(browser);
    t.after(() => context.close());
    await page.goto(`${origin}/finances`);
    const gate = Promise.withResolvers();
    await page.route((url) => url.pathname === '/events', async (route) => {
      await gate.promise;
      await route.continue();
    });
    const nav = header.getByRole('navigation');
    await trigger.tap();
    const overview = nav.getByRole('link', { name: 'Overview', exact: true });
    try {
      await overview.tap();
      await overview.locator('[data-admin-link-pending]').waitFor();
      await overview.getByRole('status').filter({ hasText: 'Loading…' }).waitFor({ state: 'attached' });
      await activeLink(nav, 'Finances', 'page');
    } finally {
      gate.resolve();
    }
    await page.waitForURL(`${origin}/events`);
    await nav.waitFor({ state: 'hidden' });
    await trigger.tap();
    await activeLink(nav, 'Overview', 'page');
    await page.goto(`${origin}/events?year=${now.getUTCFullYear()}`);
    await trigger.tap();
    await overview.tap();
    await page.waitForURL(`${origin}/events`);
    await nav.waitFor({ state: 'hidden' });
    await trigger.tap();
    await header.getByRole('link', { name: 'Switch workspace' }).tap();
    await page.waitForURL(`${origin}/`);
    assert.equal(await trigger.count(), 0);
  });

  await t.test('booking and shop menus retain routes with short-height scrolling and nested current state', async (t) => {
    const { context, page, header, trigger } = await openPage(browser, { height: 300, lang: 'pt' });
    const workspaceNav = header.getByRole('navigation', { name: labels.pt.nav });
    t.after(() => context.close());
    for (const [area, url, current] of [['bookings', '/bookings', 'Visão geral'], ['shop', '/admin/shops/dashboard', 'Painel']]) {
      await page.goto(origin + url);
      await trigger.tap();
      assert.deepEqual(await hrefs(workspaceNav), paths[area]);
      await activeLink(workspaceNav, current, 'page');
      await header.getByRole('button', { name: 'Sair' }).scrollIntoViewIfNeeded();
      await target(header.getByRole('button', { name: 'Sair' }), 320, 300);
    }
    await header.getByRole('link', { name: 'Produtos', exact: true }).tap();
    await page.waitForURL(`${origin}/admin/shops`);
    await trigger.tap();
    await activeLink(workspaceNav, 'Produtos', 'page');
    await page.goto(origin + eventPath);
    await page.getByRole('main').getByRole('heading', { name: party.event.title, exact: true }).waitFor();
    await trigger.tap();
    await activeLink(workspaceNav, 'Catálogo de eventos', 'location');
  });

  for (const [lang, role] of [['pt', 'door'], ['en', 'designer'], ['en', 'user'], ['en', null]]) {
    await t.test(`${role ?? 'signed-out'} only sees authorized navigation`, async (t) => {
      const { context, page, header, trigger } = await openPage(browser, { lang, role, installed: true });
      t.after(() => context.close());
      await page.goto(origin + eventPath);
      if (role === 'door') {
        await page.waitForURL(`${origin}/`);
        await page.getByRole('heading', { name: 'Seus eventos' }).waitFor();
        await trigger.tap();
        const nav = header.getByRole('navigation');
        assert.deepEqual(await hrefs(nav), paths.door);
        await activeLink(nav, 'Eventos atribuídos', 'page');
        assert.equal(await header.getByRole('link', { name: 'Trocar de área' }).count(), 0);
        await target(header.getByRole('button', { name: 'Sair' }), 320, 568);
        await nav.getByRole('link', { name: 'Validar ingressos' }).tap();
        await page.waitForURL(`${origin}/check-in`);
        await trigger.tap();
        await activeLink(nav, 'Validar ingressos', 'page');
      } else if (role === 'designer') {
        await page.waitForURL(`${origin}/social`);
        assert.deepEqual(await hrefs(header.getByRole('navigation')), ['/social']);
        await target(header.getByRole('link', { name: 'Design studio Social Media' }), 320, 568);
        await target(header.getByRole('button', { name: 'Sign out' }), 320, 568);
        assert.equal(await trigger.count(), 0);
      } else {
        await page.waitForURL(`${origin}${role ? '/' : '/account/sign-in'}`);
        assert.equal(await page.locator('[data-admin-area]').count(), 0);
      }
    });
  }

  await t.test('sign-out retains delayed status, disabled state and real redirect', async (t) => {
    const { context, page, header, trigger } = await openPage(browser, { lang: 'pt' });
    t.after(() => context.close());
    await page.goto(`${origin}/finances`);
    const gate = Promise.withResolvers();
    let posts = 0;
    await page.route('**/finances', async (route) => {
      if (route.request().method() === 'POST') {
        posts++;
        await gate.promise;
      }
      await route.continue();
    });
    await trigger.tap();
    const button = header.getByRole('button', { name: /Sair/ });
    const completion = page.waitForResponse((response) =>
      response.url() === `${origin}/finances` && response.request().method() === 'POST');
    try {
      await button.tap();
      await button.getByRole('status').filter({ hasText: 'A sair…' }).waitFor({ state: 'attached' });
      assert.ok(await button.isDisabled());
      assert.ok(await header.getByRole('navigation').isVisible());
    } finally {
      gate.resolve();
    }
    await page.waitForURL(`${origin}/account/sign-in`);
    // The production action expires a Secure cookie; plain loopback HTTP in WebKit does not apply it.
    const cookies = await (await completion).headerValues('set-cookie');
    assert.ok(cookies.some((cookie) =>
      cookie.startsWith(`${sessionCookieName}=;`) && /;\s*Max-Age=0\b/i.test(cookie) && /;\s*Secure\b/i.test(cookie)),
    'The sign-out response expires the production session cookie');
    assert.equal(posts, 1);
  });

  await t.test('normal and compact desktop layouts retain their original navigation', async (t) => {
    const { context, page, header, trigger } = await openPage(browser, { width: 1280, height: 900 });
    t.after(() => context.close());
    await page.goto(`${origin}/finances`);
    const sidebar = page.getByRole('complementary').getByRole('navigation', { name: labels.en.nav });
    assert.deepEqual(await hrefs(sidebar), paths.events);
    await activeLink(sidebar, 'Finances', 'page');
    assert.equal(await trigger.count(), 0);
    for (const url of ['/finances', eventPath]) {
      await page.goto(origin + url);
      assert.ok(await header.getByRole('link', { name: 'Switch workspace' }).isVisible());
      assert.ok(await header.getByRole('button', { name: 'Sign out' }).isVisible());
    }
    assert.equal(await sidebar.count(), 0);
    await trigger.click();
    const nav = header.getByRole('navigation', { name: labels.en.nav });
    assert.deepEqual(await hrefs(nav), paths.events);
    await activeLink(nav, 'Event catalog', 'location');
  });

  assert.deepEqual(fixture.unexpected, []);
});
