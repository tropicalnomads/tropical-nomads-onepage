import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { costCategories, emptyProduction, formatMoney, languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, for both the production build and Next start:
//   export API_BASE_URL=http://127.0.0.1:4989 ACCOUNT_SESSION_SECRET=synthetic-admin-mobile-finances-test-key
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4990
// With Playwright and WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/finances.browser.mjs
// Set FINANCE_SCREENSHOT to capture the synthetic 390 × 844 Portuguese Events view.
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4990';
const sessions = createSessionTools(() => 'synthetic-admin-mobile-finances-test-key');
const now = new Date();
const year = now.getUTCFullYear() - 1;
const futureYear = year + 2;
const longCity = 'São João do Vale — VilaInternacionalDasMontanhas'.repeat(3);
const longTitle = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospective'.repeat(2);
const nativeCosts = '/admin/events/finance-native?part=costs';
const sheetCosts = '/production/finance-loss?part=costs';
const lossCents = 123_456_789_012_345;
const poundsCents = 912_345_678_912_347;

function show(id, title, city, date, details = {}) {
  return Object.assign(emptyProduction({
    id, title, city, dateStart: `${date}T20:00:00Z`, venueName: 'Synthetic Hall',
    brand: 'tropical-nomads', currency: 'EUR', now: now.toISOString(),
    ...(details.partyId ? { partyId: details.partyId } : {}),
  }), details);
}

function line(id, kind, actualCents, category) {
  return { id, kind, actualCents, category, walletId: 'desk', description: id, at: '', hasInvoice: false, source: 'app' };
}

const first = show('finance-first', 'Porto Night Garden', 'Porto', `${year}-01-12`, {
  partyId: 'finance-native',
  lines: [line('Ticket sales', 'inflow', 437_555), line('Room rental', 'outflow', 292_520, 'venue')],
  scenarios: [{ id: 'actual', name: 'Door', kind: 'actual', lots: [
    { id: 'paid', name: 'Entry', priceCents: 1500, priceWithFeeCents: 1650, quantity: 180, free: false },
  ] }],
});
const second = show('finance-second', 'Lisbon — Neon Canopy', 'Lisboa', `${year}-02-14`, {
  ticketsSold: 219,
  lines: [line('Presales', 'inflow', 269_999), line('Artist fee', 'outflow', 332_125, 'lineup')],
});
const loss = show('finance-loss', longTitle, longCity, `${year}-10-10`, {
  lines: [
    line('Large accommodation expense', 'outflow', lossCents, 'accommodation'),
    line('Unassigned invoice', 'outflow', 501),
    ...costCategories.filter((category) => category !== 'accommodation').map((category, index) => line(category, 'outflow', 550 + index, category)),
  ],
});
const british = show('finance-gbp', 'London Afterlight', 'London', `${year}-04-03`, {
  currency: 'GBP', lines: [line('GBP tickets', 'inflow', poundsCents)],
});
const future = show('finance-future', 'Not yet held', 'Braga', `${futureYear}-04-04`);
const party = {
  id: first.partyId, origin: 'admin', publication: 'published', revisions: [],
  event: { id: first.partyId, title: first.title, dateStart: first.dateStart, description: '', timezone: 'Europe/Lisbon', offers: [],
    venue: { id: 'finance-hall', name: first.venueName, city: first.city } },
};
const cities = ['Braga', 'Berlin', 'Dublin', 'Utrecht', 'Faro', 'London', 'Coimbra', 'Lagos', 'Évora', 'Aveiro', 'Setúbal', 'Madrid'];
const productions = [
  first, second, loss, british, future,
  ...cities.map((city, index) => show(`city-${index}`, `${city} Sessions`, city, `${year}-03-${10 + index}`)),
];
const reads = new Map([
  ['admin-parties', [party]], ['list-productions', productions], ['admin-orders', []], ['accounts', { profiles: [] }],
]);
const doorSnapshot = { accounts: { profiles: [] }, tickets: [], orders: [], invites: [], guestLists: [],
  checkIns: [], traces: [], parties: [], eventIds: [], titles: [] };
const readout = {
  en: {
    title: 'Finances', reports: 'Finance reports', year: 'Year', scope: 'Which events', city: 'City', cityLinks: 'Cities',
    tabs: ['Overview', 'Events', 'Cities', 'Costs by category'], chart: 'Through the year', previous: 'Previous event', next: 'Next event',
    average: 'Average ticket', face: 'Ticket value', revenue: 'Revenue', expenses: 'Expenses', result: 'Result', running: 'Running total',
    allCities: 'All cities', cityNote: 'The running total still follows the whole year.', top: 'Accommodation',
    noCity: 'No events in Nowhere.', noEvents: 'No events match this year and scope.', noCosts: 'No costs recorded.',
    upcomingNote: '1 upcoming event stays out of these totals.', recordedNote: 'Upcoming events count only money already recorded.',
    loading: 'Loading…', add: 'Add expense', shell: 'Workspace navigation',
  },
  pt: {
    title: 'Finanças', reports: 'Relatórios financeiros', year: 'Ano', scope: 'Quais eventos', city: 'Cidade', cityLinks: 'Cidades',
    tabs: ['Visão geral', 'Eventos', 'Cidades', 'Custos por categoria'], chart: 'Ao longo do ano', previous: 'Evento anterior', next: 'Próximo evento',
    average: 'Ticket médio', face: 'Valor dos lotes', revenue: 'Receita', expenses: 'Despesas', result: 'Resultado', running: 'Acumulado',
    allCities: 'Todas as cidades', cityNote: 'O acumulado mantém o total do ano, mesmo com o filtro de cidade.', top: 'Alojamento',
    noCity: 'Não há eventos em Nowhere.', noEvents: 'Nenhum evento para este ano e filtro.', noCosts: 'Ainda não há custos registrados.',
    upcomingNote: '1 evento futuro fica de fora destes totais.', recordedNote: 'Eventos futuros entram apenas com valores já registrados.',
    loading: 'A carregar…', add: 'Adicionar despesa', shell: 'Navegação da área',
  },
};
const route = (selectedYear, suffix = '') => `/finances?year=${selectedYear}${suffix}`;

async function fixture() {
  let gate;
  const unexpected = [];
  const calls = [];
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    try {
      if (req.method === 'GET') {
        if (['/events', '/events/upcoming', '/events/past', '/partners'].includes(req.url)) return json({ events: [], partners: [] });
        if (req.url === '/ticket-sales') return json({ sales: [] });
      }
      if (req.method === 'POST' && req.url === '/private') {
        let body = '';
        for await (const chunk of req) body += chunk;
        const role = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
        const { action, input } = sessions.openPayload(JSON.parse(body).token) ?? {};
        const reply = (result) => json({ ok: true, result });
        calls.push({ role, action });
        if (action === 'session-profile' && ['admin', 'designer', 'door', 'user'].includes(role)) return reply({ sub: role, role, status: 'active' });
        if (role === 'door' && action === 'snapshot') return reply(doorSnapshot);
        if (role === 'admin' && reads.has(action)) {
          if (action === 'admin-parties' || action === 'list-productions') assert.deepEqual(input?.caller, { role: 'admin', actorId: role });
          if (gate?.action === action) {
            gate.arrived.resolve();
            await gate.until.promise;
          }
          return reply(reads.get(action));
        }
        throw new Error(`Unexpected private request: ${role} ${action}`);
      }
      throw new Error(`Unexpected ${req.method} ${req.url}`);
    } catch (error) {
      unexpected.push(error.message);
      return json({ ok: false, error: 'Unexpected finance fixture request' }, 405);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4989, '127.0.0.1', resolve);
  });
  return {
    calls, unexpected, close: () => server.close(),
    hold(action, context) {
      const arrived = Promise.withResolvers();
      const until = Promise.withResolvers();
      gate = { action, arrived, until };
      const release = () => { gate = undefined; until.resolve(); };
      context.after(release);
      return { arrived: arrived.promise, release };
    },
  };
}

async function open(browser, width, language, role = 'admin') {
  const mobile = width < 768;
  const viewport = { width, height: width === 320 ? 568 : 844 };
  const context = await browser.newContext({
    ...devices[mobile ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language, serviceWorkers: 'block',
  });
  await context.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language, key: languageStorageKey });
  await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  return { context, page, mobile };
}

async function target(locator) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `44px touch target: ${JSON.stringify(box)}`);
  return box;
}

async function noOverflow(page) {
  const overflow = await page.locator('main').evaluate((main) => {
    const viewport = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > viewport + 1) return 'document';
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('select, .sr-only, svg')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some((rect) => rect.left < -1 || rect.right > viewport + 1)) return node.textContent;
    }
    return null;
  });
  assert.equal(overflow, null, `${page.url()}: overflowed ${overflow}`);
}

test('finance reports, filters and drilldowns in production WebKit', { timeout: 240_000 }, async (t) => {
  const api = await fixture();
  t.after(api.close);
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const width of [320, 375, 390, 1280]) {
    for (const language of ['en', 'pt']) {
      await t.test(`${language} · ${width}px · all four reports`, async (sub) => {
        const { context, page, mobile } = await open(browser, width, language);
        sub.after(() => context.close());
        const text = readout[language];
        const pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(error.message));
        const nav = page.getByRole('navigation', { name: text.reports });
        const tabs = text.tabs.map((label) => nav.getByRole('link', { name: label, exact: true }));
        const expectTab = async (index) => {
          await page.getByRole('heading', { name: text.title, exact: true }).waitFor();
          await nav.locator('a[aria-current="page"]').filter({ hasText: text.tabs[index] }).waitFor();
          assert.equal(await nav.locator('a[aria-current="page"]').count(), 1);
        };
        const euro = (prefix) => page.locator(`section[aria-labelledby="${prefix}-EUR"]`);
        const eventRow = (id) => page.locator(`#show-${id}`);

        assert.equal((await page.goto(origin + route(year))).status(), 200);
        await expectTab(0);
        assert.equal(await page.locator('html').getAttribute('lang'), language);
        await page.getByText(text.average, { exact: true }).first().waitFor();
        await page.getByText(formatMoney(poundsCents, 'GBP'), { exact: true }).first().waitFor();
        const chart = euro('finance-chart');
        await chart.getByRole('heading', { name: text.chart }).waitFor();
        const previous = chart.getByRole('button', { name: text.previous });
        const next = chart.getByRole('button', { name: text.next });
        assert.equal(await next.isDisabled(), true);
        await chart.getByRole('link', { name: new RegExp(longTitle) }).waitFor();
        if (mobile) {
          await target(previous);
          await target(next);
          const tabBoxes = await Promise.all(tabs.map(target));
          assert.equal(tabBoxes[0].y, tabBoxes[1].y);
          assert.equal(tabBoxes[2].y, tabBoxes[3].y);
          assert.equal(tabBoxes[0].width, tabBoxes[3].width);
          await target(page.getByRole('combobox', { name: text.year }));
          await target(page.getByRole('combobox', { name: text.scope }));
        }
        await previous.focus();
        assert.equal(await previous.evaluate((node) => node.matches(':focus-visible') && getComputedStyle(node).boxShadow !== 'none'), true);
        await page.keyboard.press('Enter');
        await chart.getByRole('link', { name: /Madrid Sessions/ }).waitFor();
        await next.click();
        await chart.getByRole('link', { name: new RegExp(longTitle) }).waitFor();
        await noOverflow(page);
        await chart.locator('svg g.cursor-pointer').first().click();
        assert.equal(await chart.getByRole('link', { name: /Porto Night Garden/ }).getAttribute('href'), nativeCosts);
        await chart.getByText('€1.450,35', { exact: true }).first().waitFor();

        await tabs[1].click();
        await expectTab(1);
        await page.waitForURL(origin + route(year, '&view=parties'));
        const euroEvents = euro('finance-shows');
        const firstRow = eventRow('finance-first');
        const stressRow = eventRow(loss.id);
        await firstRow.getByText('€4.375,55', { exact: true }).waitFor();
        await firstRow.getByText('€2.925,20', { exact: true }).waitFor();
        assert.equal(await firstRow.getByText('€1.450,35', { exact: true }).count(), 2);
        await firstRow.getByText(`${text.face} €2.700,00`, { exact: true }).waitFor();
        const running = await stressRow.getByText(text.running, { exact: true }).locator('..').innerText();
        assert.match(running, /−€[\d.]+,\d{2}/);
        if (mobile) {
          const selector = euroEvents.getByRole('combobox', { name: text.city });
          await target(selector);
          assert.ok(await selector.locator('option').count() >= 15);
          const firstBox = await target(firstRow.getByRole('link'));
          assert.ok(firstBox.y + firstBox.height < (width === 320 ? 568 : 844), 'first result fits above the fold');
        } else {
          const amounts = await Promise.all([text.revenue, text.expenses, text.result, text.running].map((label) =>
            firstRow.getByText(label, { exact: true }).locator('..').boundingBox()));
          assert.ok(amounts.every((box) => box.y === amounts[0].y));
          assert.ok(amounts.every((box, index) => index === 0 || box.x > amounts[index - 1].x));
        }
        await noOverflow(page);
        if (width === 390 && language === 'pt' && process.env.FINANCE_SCREENSHOT) {
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: process.env.FINANCE_SCREENSHOT, animations: 'disabled' });
        }

        await tabs[2].click();
        await expectTab(2);
        const cityCard = page.getByRole('link', { name: new RegExp(longCity) });
        const cityURL = await cityCard.getAttribute('href');
        assert.equal(new URL(cityURL, origin).searchParams.get('city'), longCity);
        if (mobile) await target(cityCard);
        await noOverflow(page);
        await cityCard.click();
        await page.waitForURL(origin + cityURL);
        await expectTab(1);
        await page.getByText(text.cityNote, { exact: true }).first().waitFor();
        assert.equal(await stressRow.getByText(text.running, { exact: true }).locator('..').innerText(), running);
        assert.equal(await firstRow.count(), 0);
        if (mobile) {
          const picker = euroEvents.getByRole('combobox', { name: text.city });
          assert.equal(await picker.inputValue(), cityURL);
          await picker.selectOption({ label: text.allCities });
        } else {
          await euroEvents.getByRole('navigation', { name: text.cityLinks }).getByRole('link', { name: text.allCities }).click();
        }
        await firstRow.waitFor();
        await page.goBack();
        await page.waitForURL(origin + cityURL);
        await stressRow.waitFor();
        await noOverflow(page);

        await tabs[3].click();
        await expectTab(3);
        const costs = euro('finance-costs');
        assert.equal(await costs.locator('details').count(), costCategories.length + 1);
        const category = costs.locator('details').filter({ has: page.getByText(text.top, { exact: true }) });
        const summary = category.locator('summary');
        await summary.getByText(formatMoney(lossCents, 'EUR'), { exact: false }).first().waitFor();
        if (mobile) await target(summary);
        await summary.focus();
        await page.keyboard.press('Enter');
        const spend = category.getByRole('link', { name: new RegExp(longTitle) });
        await spend.waitFor();
        assert.equal(await spend.getAttribute('href'), sheetCosts);
        if (mobile) await target(spend);
        await noOverflow(page);
        if (width === 320 || width === 1280) {
          await spend.click();
          await page.waitForURL(origin + sheetCosts);
          await page.getByRole('button', { name: text.add, exact: true }).waitFor();
          await page.goto(origin + route(year, '&view=parties'));
          await firstRow.getByRole('link').click();
          await page.waitForURL(origin + nativeCosts);
          await page.getByRole('button', { name: text.add, exact: true }).waitFor();
        }
        assert.deepEqual(pageErrors, []);
      });
    }
  }

  for (const language of ['en', 'pt']) {
    await t.test(`${language} · filter history, slow loading and empty states`, async (sub) => {
      const text = readout[language];
      const { context, page } = await open(browser, 320, language);
      sub.after(() => context.close());
      await page.goto(origin + route(year, '&city=Nowhere'));
      await page.getByText(text.noCity, { exact: true }).first().waitFor();
      const yearPicker = page.getByRole('combobox', { name: text.year });
      const scopePicker = page.getByRole('combobox', { name: text.scope });
      const costs = page.getByRole('navigation', { name: text.reports }).getByRole('link', { name: text.tabs[3] });
      await scopePicker.selectOption(route(year, '&scope=all&city=Nowhere'));
      await page.waitForURL(origin + route(year, '&scope=all&city=Nowhere'));
      await page.getByText(text.noCity, { exact: true }).first().waitFor();
      const held = api.hold('list-productions', sub);
      await yearPicker.selectOption(route(futureYear, '&scope=all&view=parties'));
      await held.arrived;
      await page.getByText(text.loading, { exact: true }).first().waitFor({ state: 'attached' });
      assert.equal(await yearPicker.getAttribute('aria-busy'), 'true');
      assert.equal(await yearPicker.isEnabled(), true);
      assert.equal(await scopePicker.isDisabled(), true);
      assert.equal(await page.getByRole('combobox', { name: text.city }).first().isDisabled(), true);
      assert.equal(await costs.getAttribute('aria-disabled'), 'true');
      held.release();
      await page.waitForURL(origin + route(futureYear, '&scope=all&view=parties'));
      await page.getByText(text.recordedNote, { exact: true }).waitFor();
      await page.getByText('Not yet held', { exact: true }).waitFor();
      await scopePicker.selectOption(route(futureYear, '&view=parties'));
      await page.getByText(text.noEvents, { exact: true }).waitFor();
      await page.getByText(text.upcomingNote, { exact: true }).waitFor();
      await noOverflow(page);
      assert.equal(await scopePicker.isEnabled(), true);
      assert.equal(await costs.isEnabled(), true);
      await scopePicker.selectOption(route(futureYear, '&scope=all&view=parties'));
      await page.getByText('Not yet held', { exact: true }).waitFor();
      await costs.click();
      await page.getByText(text.noCosts, { exact: true }).waitFor();
      await noOverflow(page);
      await page.locator('header summary:visible').click();
      assert.equal(await page.getByRole('navigation', { name: text.shell }).getByRole('link', { name: text.title }).getAttribute('aria-current'), 'page');

      await page.goto(origin + route(year, '&view=cities'));
      const porto = page.getByRole('link', { name: /Porto/ });
      await porto.waitFor();
      const pendingCities = api.hold('list-productions', sub);
      await yearPicker.selectOption(route(futureYear, '&view=cities'));
      await pendingCities.arrived;
      assert.equal(await porto.getAttribute('aria-disabled'), 'true');
      await porto.click({ force: true });
      assert.equal(new URL(page.url()).searchParams.get('view'), 'cities');
      pendingCities.release();
      await page.waitForURL(origin + route(futureYear, '&view=cities'));
      await page.getByText(text.noEvents, { exact: true }).waitFor();
    });
  }

  await t.test('non-admins cannot load private finance records', async (sub) => {
    for (const role of [null, 'door', 'user', 'designer']) {
      const { context, page } = await open(browser, 320, 'en', role);
      sub.after(() => context.close());
      const before = api.calls.length;
      await page.goto(origin + route(year));
      if (role === null) await page.waitForURL(`${origin}/account/sign-in`);
      if (role === 'user' || role === 'door') await page.waitForURL(`${origin}/`);
      if (role === 'designer') await page.getByText(readout.en.noEvents, { exact: true }).waitFor();
      assert.ok(api.calls.slice(before).every(({ action }) => action === 'session-profile' || (role === 'door' && action === 'snapshot')));
      assert.equal(await page.getByText(first.title, { exact: true }).count(), 0);
    }
  });
  assert.deepEqual(api.unexpected, []);
});
