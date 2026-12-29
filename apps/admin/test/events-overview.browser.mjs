import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { formatMoney, languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, set API_BASE_URL=http://127.0.0.1:4981 and
// ACCOUNT_SESSION_SECRET=synthetic-admin-events-overview-test-key for both:
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4982
// Then run `node --test apps/admin/test/events-overview.browser.mjs` with Playwright
// WebKit installed (NODE_PATH may point to an external installation).
const require = createRequire(import.meta.url);
const { devices, webkit } = require('playwright');
const origin = new URL(process.env.EVENTS_OVERVIEW_ORIGIN ?? 'http://127.0.0.1:4982');
assert.equal(`${origin.protocol}//${origin.hostname}`, 'http://127.0.0.1', 'Run only against the loopback test app');
const sessions = createSessionTools(() => 'synthetic-admin-events-overview-test-key');
const year = new Date().getUTCFullYear() + 1;

const nextTitle = 'Northern Lights: A New Year Gathering';
const longTitle = 'Tropical Sessions: An International Gathering for Music, Art and Community';
const unbrokenTitle = 'IntercontinentalPsychedelicGatheringAndSolsticeCelebration';
const promotedTitle = 'Equinox Festival: The Long Weekend';
const historyTitle = 'Winter Sessions: Closing Party';
const lossTitle = 'Tropical Sessions: An International Gathering for Music and Art';
const profitTitle = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospective';
const noMetricsTitle = 'Summer Closing Party';
const amount = 1_234_567.89;
const cost = 125_678_910;
const pastIncome = 234_567;
const pastTicketCount = 1_234;

function party(id, title, day, extra = {}, publication = 'draft', inYear = year) {
  const dateStart = `${inYear}-${day}T21:00:00.000Z`;
  return {
    id, origin: 'admin', publication, revisions: [], event: {
      id, title, dateStart, timezone: 'Europe/Lisbon', description: '', offers: [],
      venue: { id: 'fixture-venue', name: 'Northlight Warehouse', city: 'Utrecht' },
      ...extra,
    },
  };
}

const parties = [
  party('next', nextTitle, '01-15', { external: true }, 'published'),
  party('sessions', longTitle, '03-20', {
    dateEnd: `${year}-04-02T22:00:00.000Z`,
    images: { bannerLocal: '/events/banners/fixture-events.svg' },
    venue: { id: 'fixture-hall', name: 'The International Exhibition and Community Arts Centre', city: 'Amsterdam' },
  }),
  party('summer', unbrokenTitle, '05-23', {}, 'published'),
  party('equinox', promotedTitle, '10-02', { external: true }, 'published'),
  party('winter', historyTitle, '01-02', {}, 'published', year - 2),
  party('past-loss', lossTitle, '10-18', {
    dateEnd: `${year - 2}-10-20T22:00:00.000Z`,
    images: { bannerLocal: '/events/banners/fixture-events.svg' },
    venue: { id: 'fixture-hall', name: 'The International Exhibition and Community Arts Centre', city: 'Amsterdam' },
  }, 'published', year - 2),
  party('past-profit', profitTitle, '09-07', {}, 'published', year - 2),
  party('past-empty', noMetricsTitle, '08-24', {}, 'published', year - 2),
  party('blank', 'New event', '01-01', { venue: {} }, 'draft', year - 1),
];

function production(id, partyId, lines, activity = {}) {
  const { event } = parties.find((item) => item.id === partyId);
  return {
    id, partyId, title: event.title, dateStart: event.dateStart, city: event.venue.city ?? '', venueName: event.venue.name ?? '',
    brand: 'other', version: 1, status: 'planning', currency: 'EUR', source: 'app',
    wallets: [], stages: [], tasks: [], scenarios: [], travel: [], runs: [], debrief: [],
    lines: lines.map(([kind, actualCents], index) => ({ id: `line-${index}`, kind, actualCents, walletId: 'fixture-wallet' })),
    ...activity,
  };
}

const productions = [
  production('sessions-prod', 'sessions', [['outflow', cost]], { ticketing: 'platform', attendance: 82 }),
  production('summer-prod', 'summer', [['inflow', 12_345]], { ticketing: 'external', attendance: 102, ticketsSold: 110 }),
  production('winter-prod', 'winter', [], { ticketing: 'external', ticketsSold: 95 }),
  production('past-loss-prod', 'past-loss', [['inflow', pastIncome], ['outflow', cost]], { ticketing: 'platform', attendance: 82 }),
  production('past-profit-prod', 'past-profit', [['inflow', 123_456], ['outflow', 40_123]], { currency: 'GBP', ticketing: 'external', ticketsSold: 110 }),
  production('blank-prod', 'blank', []),
];

const copy = {
  en: {
    title: 'Events overview', years: 'Year', create: 'New event', coming: 'Coming up', promoted: 'Promoted',
    next: 'Next event', also: 'Also coming', sales: 'Ticket sales (EUR)', average: 'Avg. tickets per past event',
    phases: '1 Draft · 1 Published · 0 Ended', net: 'Recorded net', attendance: 'Across 2 events with attendance records',
    ended: 'Ended', costs: 'Recorded costs', income: 'Recorded revenue', ticketMoney: 'Ticket money',
    tickets: 'Tickets sold', people: 'People who went', checkIns: 'Checked in', externalTicketing: 'External ticketing',
  },
  pt: {
    title: 'Visão geral de eventos', years: 'Ano', create: 'Novo evento', coming: 'A seguir', promoted: 'Divulgadas',
    next: 'Próximo evento', also: 'Também a seguir', sales: 'Vendas de ingressos (EUR)', average: 'Média de ingressos por evento passado',
    phases: '1 Rascunho · 1 Publicado · 0 Encerrado', net: 'Saldo registrado', attendance: 'Em 2 eventos com público registrado',
    ended: 'Encerrados', costs: 'Custos registrados', income: 'Receita registrada', ticketMoney: 'Dinheiro dos ingressos',
    tickets: 'Ingressos vendidos', people: 'Pessoas que foram', checkIns: 'Validados', externalTicketing: 'Bilheteria externa',
  },
};

function startFixtures(unexpected, privateReads) {
  const snapshot = {
    accounts: { profiles: [] }, tickets: [], orders: [], invites: [], guestLists: [],
    checkIns: ['sessions', 'past-loss'].map((partyId) => ({ partyId, result: 'accepted' })), traces: [], parties: [], eventIds: [], titles: [],
  };
  const orders = [
    { partyId: 'sessions', quantity: 1234, total: amount },
    { partyId: 'past-loss', quantity: pastTicketCount, total: pastIncome / 100 },
  ].map(({ partyId, quantity, total }) => ({
    id: `${partyId}-order`, status: 'confirmed', purpose: 'tickets', currency: 'EUR', amount: total,
    createdAt: parties.find((party) => party.id === partyId).event.dateStart,
    city: 'Utrecht', country: 'NL', buyer: 'Fixture buyer',
    lines: [{ kind: 'ticket', name: 'Ticket', detail: 'General admission', partyId, quantity }],
  }));
  const server = createServer(async (req, res) => {
    function json(result) {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result));
    }
    if (req.method === 'GET' && ['/catalog', '/venues', '/artists', '/ticket-sales', '/events', '/events/upcoming', '/events/past', '/partners'].includes(req.url)) {
      return json({ events: [], artists: [], venues: [], sales: [] });
    }
    if (req.method !== 'POST' || req.url !== '/private') {
      unexpected.push(`${req.method} ${req.url}`);
      return res.writeHead(404).end();
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    const sub = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
    const { action } = sessions.openPayload(JSON.parse(body).token) ?? {};
    const reply = (result) => json({ ok: true, result });
    if (!sub || !['admin', 'door', 'designer', 'user'].includes(sub)) return res.writeHead(403).end();
    privateReads.push({ sub, action });
    if (action === 'session-profile') return reply({ sub, role: sub, status: 'active' });
    if (action === 'snapshot') return reply(snapshot);
    if (sub === 'admin') {
      if (action === 'admin-parties') return reply(parties);
      if (action === 'admin-orders') return reply(orders);
      if (action === 'list-productions') return reply(productions);
      if (action === 'guest-lists') return reply([]);
    }
    if (sub === 'designer' && ['list-social', 'list-social-designers', 'read-social-calendar'].includes(action)) return reply([]);
    unexpected.push(`${sub}: ${action}`);
    return res.writeHead(405, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: 'Fixture rejects this request' }));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4981, '127.0.0.1', () => resolve(server));
  });
}

async function assertTextFits(element, limit = element) {
  const bounds = await limit.boundingBox();
  const overflow = await element.evaluate((root, box) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()];
      if (rects.some(({ left, right }) => left < box.x - 1 || right > box.x + box.width + 1)) return node.textContent;
    }
    return null;
  }, bounds);
  assert.equal(overflow, null, 'Every line of visible text fits its container');
}

async function assertTarget(target) {
  const box = await target.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44, '44×44 CSS pixel target');
  return box;
}

async function assertKeyboardTarget(page, target) {
  await target.evaluate((element) => { element.focus(); });
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  assert.ok(await target.evaluate((element) => (
    element === document.activeElement && element.matches(':focus-visible') && getComputedStyle(element).boxShadow !== 'none'
  )), 'Keyboard tab restores visible focus');
}

async function openContext(browser, { width, height, language, standalone, role = 'admin' }) {
  const context = await browser.newContext({
    ...devices[width < 640 ? 'iPhone 13' : 'Desktop Safari'],
    viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 1,
  });
  await context.addInitScript(({ installed, lang, storageKey }) => {
    Object.defineProperty(navigator, 'standalone', { value: installed });
    localStorage.setItem(storageKey, lang);
  }, { installed: standalone, lang: language, storageKey: languageStorageKey });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin.origin }]);
  // Even an unexpected request cannot reach the live app, API, or CDN.
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin.origin) return route.abort();
    if (url.pathname === '/catalog-assets/banners/fixture-events.svg') {
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120"><rect width="90" height="120" fill="#132f34"/><path d="M0 94 27 50 42 73 59 44 90 94v26H0z" fill="#1d7771"/><circle cx="45" cy="33" r="16" fill="#ffd43b"/><path d="M0 109q23-29 45 0t45 0v11H0z" fill="#0b1c2a"/></svg>',
      });
    }
    return route.continue();
  });
  return context;
}

test('Authenticated production Events overview fits mobile WebKit and keeps its desktop layout', async (t) => {
  const unexpected = [];
  const privateReads = [];
  const fixtures = await startFixtures(unexpected, privateReads);
  t.after(() => fixtures.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  const sizes = [[320, 568], [375, 667], [390, 844]];
  const matrix = sizes.flatMap(([width, height]) => ['en', 'pt'].flatMap((language) =>
    [false, true].map((standalone) => ({ width, height, language, standalone }))));
  matrix.push({ width: 1280, height: 900, language: 'en', standalone: false });

  for (const options of matrix) {
    const { width, height, language, standalone } = options;
    await t.test(`${width}×${height} ${language} ${standalone ? 'simulated standalone' : 'browser'}`, async () => {
      const context = await openContext(browser, options);
      try {
        const page = await context.newPage();
        await page.goto(new URL(`/events?year=${year}`, origin).href);
        const main = page.getByRole('main');
        const labels = copy[language];
        await main.getByRole('heading', { name: labels.title, exact: true }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => navigator.standalone), standalone);
        const years = main.getByRole('navigation', { name: labels.years });
        const selected = years.locator('[aria-current=page]');
        assert.equal(await selected.textContent(), String(year));
        const yearBox = await assertTarget(selected);
        for (const link of await years.getByRole('link').all()) {
          const box = await assertTarget(link);
          assert.ok(Math.abs(box.y - yearBox.y) < 3, 'Three year choices fit in one row');
        }
        const create = main.getByRole('button', { name: labels.create, exact: true });
        const createBox = await assertTarget(create);
        assert.ok(createBox.x >= yearBox.x + yearBox.width && Math.abs(createBox.y - yearBox.y) < 3, 'Primary action sits alongside the year selector');

        assert.ok(await main.getByText(formatMoney(12345 - cost, 'EUR'), { exact: true }).isVisible(), 'Year result preserved');
        assert.ok(await main.getByText(labels.phases, { exact: true }).isVisible(), 'Year status counts preserved');
        const locale = language === 'pt' ? 'pt-BR' : 'en';
        const salesValue = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(amount + 123.45);
        const sales = main.getByText(labels.sales, { exact: true }).locator('..');
        assert.ok(await sales.getByText(salesValue, { exact: true }).isVisible(), 'Large localized ticket-sales amount visible');
        assert.ok(await main.getByText(labels.attendance, { exact: true }).isVisible(), 'Coverage hint preserved');

        const spotlight = main.getByRole('region');
        assert.ok(await spotlight.getByText(labels.next, { exact: true }).isVisible());
        assert.ok(await spotlight.getByText(labels.also, { exact: true }).isVisible());
        assert.ok(await main.getByRole('heading', { name: labels.coming, exact: true }).isVisible());
        assert.ok(await main.getByRole('heading', { name: labels.promoted, exact: true }).isVisible());
        const next = spotlight.getByRole('link', { name: new RegExp(nextTitle) });
        const queue = spotlight.getByRole('list');
        assert.ok(await queue.getByText(longTitle, { exact: true }).isVisible());
        assert.ok(await queue.getByText(unbrokenTitle, { exact: true }).isVisible());
        const queueLinks = await queue.getByRole('link').all();
        assert.equal(queueLinks.length, 3);
        for (const link of queueLinks) {
          await assertTarget(link);
          await assertTextFits(link);
          assert.match(await link.innerText(), language === 'pt' ? /em \d+ dias/ : /in \d+ days/);
        }
        const own = main.getByRole('link').filter({ hasText: labels.net }).filter({ hasText: longTitle });
        assert.equal(await own.getAttribute('href'), '/admin/events/sessions');
        assert.ok(await own.getByText(formatMoney(-cost, 'EUR'), { exact: true }).isVisible());
        assert.match(await own.locator('time[datetime]').first().textContent(), /\s–\s/);
        assert.equal(await next.getAttribute('href'), '/admin/events/next?part=details');
        const promoted = main.getByRole('link').filter({ hasText: promotedTitle });
        assert.equal(await promoted.last().getAttribute('href'), '/admin/events/equinox?part=details');
        for (const row of [next, own, promoted.last()]) {
          await assertTarget(row);
          await assertTextFits(row);
        }
        await assertTextFits(main);
        const titleBox = await main.getByRole('heading', { name: labels.title, exact: true }).boundingBox();
        const nextBox = await next.boundingBox();
        const yearResult = await main.getByText(formatMoney(12345 - cost, 'EUR'), { exact: true }).boundingBox();
        const salesBox = await sales.boundingBox();
        if (process.env.EVENTS_OVERVIEW_SCREENSHOT && width === 390 && language === 'en' && standalone) {
          await page.screenshot({ path: process.env.EVENTS_OVERVIEW_SCREENSHOT, fullPage: true, animations: 'disabled' });
        }
        const pageBox = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
          contentHeight: document.documentElement.scrollHeight,
        }));
        assert.equal(pageBox.viewport, width, 'Layout stays at the requested width');
        assert.equal(pageBox.scroll, pageBox.viewport, 'Page has no horizontal scroll');
        if (width < 640) {
          assert.ok(titleBox.y < 105 && nextBox.y < Math.min(height - 24, 545), `Compact header and metrics leave room for the next event (title ${titleBox.y}, next ${nextBox.y})`);
          assert.ok(salesBox.y > yearResult.y && pageBox.contentHeight > height, 'Mobile metrics stack and the feed naturally scrolls');
        } else {
          assert.ok(salesBox.x > yearResult.x, 'Desktop keeps the result next to ticket metrics');
          const nextTitleBox = await next.getByText(nextTitle).boundingBox();
          const countdownBox = await next.getByText(/^\d+$/).boundingBox();
          assert.ok(countdownBox.x + countdownBox.width < nextTitleBox.x, 'Desktop retains the side-by-side spotlight');
        }

        for (const control of [selected, create, next, queueLinks[0], own, promoted.last()]) {
          await assertKeyboardTarget(page, control);
        }
        await years.getByRole('link', { name: String(year - 2) }).click();
        await page.waitForURL(new URL(`/events?year=${year - 2}`, origin).href);
        assert.ok(await main.getByText(historyTitle, { exact: true }).isVisible());
        const average = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format((95 + pastTicketCount + 110) / 3);
        assert.equal(await main.getByText(labels.average, { exact: true }).locator('..').locator('dd').first().textContent(), average);

        const ended = main.locator('section').filter({ has: page.getByRole('heading', { name: labels.ended, exact: true }) });
        const loss = ended.getByRole('link', { name: new RegExp(lossTitle) });
        const profit = ended.getByRole('link', { name: new RegExp(profitTitle) });
        const empty = ended.getByRole('link', { name: new RegExp(noMetricsTitle) });
        const sparse = ended.getByRole('link', { name: new RegExp(historyTitle) });
        await page.evaluate(() => document.fonts.ready);
        for (const [row, title, id] of [
          [loss, lossTitle, 'past-loss'], [profit, profitTitle, 'past-profit'],
          [empty, noMetricsTitle, 'past-empty'], [sparse, historyTitle, 'winter'],
        ]) {
          assert.equal(await row.getAttribute('href'), `/admin/events/${id}`);
          assert.ok(await row.getByText(title, { exact: true }).isVisible());
          await assertTarget(row);
          await assertTextFits(row);
        }
        assert.match(await loss.locator('time[datetime]').first().textContent(), /18–20/);
        await loss.locator('img').scrollIntoViewIfNeeded();
        await loss.locator('img').evaluate((image) => image.decode());
        assert.ok(await loss.getByText(/The International Exhibition and Community Arts Centre/).isVisible());
        assert.ok(await profit.getByText(labels.externalTicketing, { exact: true }).isVisible());
        assert.equal(await empty.locator('dl').count(), 0, 'No metrics panel when nothing was recorded');
        assert.deepEqual(await sparse.locator('dl dt').allTextContents(), [labels.tickets]);
        assert.ok(await sparse.locator('dl dd').getByText('95', { exact: true }).isVisible());

        for (const [row, currency, incomeLabel, income, costs] of [
          [loss, 'EUR', labels.income, pastIncome, cost],
          [profit, 'GBP', labels.ticketMoney, 123_456, 40_123],
        ]) {
          const costMetric = row.getByText(labels.costs, { exact: true }).locator('..');
          const netMetric = row.getByText(labels.net, { exact: true }).and(row.locator(':visible')).locator('..');
          assert.equal(await costMetric.locator('dd').textContent(), formatMoney(costs, currency));
          assert.equal(await row.getByText(incomeLabel, { exact: true }).locator('..').locator('dd').textContent(), formatMoney(income, currency));
          assert.ok(await netMetric.getByText(formatMoney(income - costs, currency), { exact: true }).isVisible());
          const costBox = await costMetric.boundingBox();
          const netBox = await netMetric.boundingBox();
          if (width < 640) {
            assert.ok(Math.abs(costBox.y - netBox.y) < 2 && costBox.x + costBox.width <= netBox.x, 'Costs and net share the compact grid row');
            for (const metric of await row.locator('dl > div').all()) {
              await assertTextFits(metric);
            }
            const metricsBox = await row.locator('dl').boundingBox();
            assert.ok(metricsBox.height <= 110, `Metrics fit in three compact rows (${metricsBox.height}px)`);
            const cardBox = await row.boundingBox();
            const maximum = currency === 'EUR' && width === 320 ? 275 : 240;
            assert.ok(cardBox.height <= maximum, `Long titles and amounts still fit in a compact card (${cardBox.height}px)`);
          } else {
            assert.ok(netBox.x > costBox.x + costBox.width && netBox.y < costBox.y, 'Desktop keeps net beside the title and metrics');
          }
        }
        assert.equal(await loss.getByText(labels.checkIns, { exact: true }).locator('..').locator('dd').textContent(), '1');
        assert.equal(await loss.getByText(labels.people, { exact: true }).locator('..').locator('dd').textContent(), '82');
        assert.equal(await profit.getByText(labels.checkIns, { exact: true }).count(), 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'Past cards do not widen the page');
        if (process.env.PAST_EVENTS_SCREENSHOT && width === 390 && language === 'pt' && standalone) {
          await page.screenshot({ path: process.env.PAST_EVENTS_SCREENSHOT, fullPage: true, animations: 'disabled' });
        }
        await assertKeyboardTarget(page, loss);

        if (width === 390 && language === 'en' && !standalone) {
          await loss.click();
          await page.waitForURL(new URL('/admin/events/past-loss', origin).href);
          await page.getByRole('heading', { name: lossTitle, exact: true }).waitFor();
          await page.goBack();
          await years.getByRole('link', { name: String(year) }).click();
          await next.click();
          await page.waitForURL(new URL('/admin/events/next?part=details', origin).href);
          await page.getByRole('heading', { name: nextTitle, exact: true }).waitFor();
          await page.goBack();
          await create.click(); // Existing untouched local draft, with the fixture rejecting all API writes.
          await page.waitForURL(new URL('/admin/events/blank?part=details', origin).href);
          await page.getByRole('heading', { name: 'New event', exact: true }).waitFor();
        }
      } finally {
        await context.close();
      }
    });
  }

  const protectedUrl = new URL(`/events?year=${year}`, origin).href;
  const protectedMarkers = [nextTitle, longTitle, unbrokenTitle, promotedTitle, 'Northlight Warehouse'];
  const representations = [
    { type: 'HTML', url: protectedUrl, headers: { Accept: 'text/html' }, contentType: /^text\/html\b/ },
    // Next redirects RSC requests to their canonical cache-busting URL.
    // The router-state hash is empty for a full RSC request (no state header).
    { type: 'RSC', url: `${protectedUrl}&_rsc`, headers: { RSC: '1' }, contentType: /^text\/x-component\b/ },
  ];

  const admin = await openContext(browser, { width: 390, height: 844, language: 'en', standalone: false });
  try {
    for (const { type, url, headers, contentType } of representations) {
      const before = privateReads.length;
      const response = await admin.request.get(url, { headers, maxRedirects: 0 });
      assert.equal(response.status(), 200, `${type} contains the authorized stream`);
      assert.match(response.headers()['content-type'], contentType);
      assert.match(response.headers()['cache-control'] ?? '', /\bprivate\b/i, `${type} is not publicly cacheable`);
      assert.match(response.headers()['cache-control'] ?? '', /\bno-store\b/i, `${type} cannot be stored`);
      const body = await response.text();
      assert.ok(body.includes(nextTitle), `Positive control: ${type} contains the authorized event`);
      assert.ok(privateReads.slice(before).some(({ sub, action }) => sub === 'admin' && action === 'admin-parties'));
    }
  } finally {
    await admin.close();
  }

  for (const [role, destination] of [[null, '/account/sign-in'], ['user', '/'], ['door', '/'], ['designer', '/social']]) {
    await t.test(`${role ?? 'signed out'} cannot view Events overview`, async () => {
      const context = await openContext(browser, { width: 390, height: 844, language: 'en', standalone: false, role });
      try {
        for (const { type, url, headers, contentType } of representations) {
          const before = privateReads.length;
          const response = await context.request.get(url, { headers, maxRedirects: 0 });
          assert.match(response.headers()['cache-control'] ?? '', /\bprivate\b/i, `${type} denial is not publicly cacheable`);
          assert.match(response.headers()['cache-control'] ?? '', /\bno-store\b/i, `${type} denial cannot be stored`);
          const body = await response.text();
          for (const marker of protectedMarkers) {
            assert.ok(!body.includes(marker), `Full ${type} denial payload excludes ${marker}`);
          }
          if (response.status() === 200 && role) {
            assert.match(response.headers()['content-type'], contentType);
            assert.ok(body.includes(`NEXT_REDIRECT;replace;${destination};307;`), `${type} redirects to ${destination}`);
            if (type === 'HTML') assert.match(body, /<meta[^>]+http-equiv="refresh"/i);
          } else {
            assert.equal(response.status(), 307);
            assert.equal(new URL(response.headers().location, origin).pathname, destination);
          }
          assert.deepEqual(privateReads.slice(before), role ? [{ sub: role, action: 'session-profile' }] : [],
            `${type} rechecks the caller and never fetches protected event data`);
        }
        const page = await context.newPage();
        await page.goto(protectedUrl);
        await page.waitForURL(new URL(destination, origin).href);
        assert.equal(await page.getByText(nextTitle, { exact: true }).count(), 0);
      } finally {
        await context.close();
      }
    });
  }
  assert.deepEqual(unexpected, [], 'No write requests or unhandled API reads');
});
