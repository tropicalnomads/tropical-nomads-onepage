import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, use a loopback API for the production build and Next start:
//   export API_BASE_URL=http://127.0.0.1:4991 ACCOUNT_SESSION_SECRET=synthetic-admin-shop-catalog-test
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4992
// With Playwright and WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/admin-shop.browser.mjs
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4992';
const session = createSessionTools(() => 'synthetic-admin-shop-catalog-test');
const catalog = '/admin/shops';
const dashboard = `${catalog}/dashboard`;
// Match the unbroken labels used in the cross-workspace Shop QA fixture.
const longProduct = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospectiveCommemorativeEdition';
const longBuyer = 'NorthAtlanticIntercontinentalFestivalCrewCollectiveWithoutSpacesAtCheckout';
const photo = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="80"><rect width="64" height="80" fill="teal"/></svg>';

function product(id, name, counts, { hidden = false, image = '' } = {}) {
  const stock = Object.entries(counts).map(([code, count]) => ({ code, count }));
  return { id, name, hidden, image, imageAlt: '', amount: 25.5, currency: 'EUR', stock };
}

const products = [
  product('lagoon', 'Camiseta Edição Atlântica', { M: 9, G: 4 }, { image: '/shop/media/lagoon' }),
  product('hidden', 'Hidden studio edition', { P: 1 }, { hidden: true }),
  product('sold-out', 'Sold out release', {}, { image: '/shop/media/missing' }),
  product('saopaulo', 'São Paulo', { M: 1 }),
  product('last-five', longProduct, { M: 2, GG: 3 }),
];

function order(id, day, status, amount, currency, buyer = '', purpose = 'shop') {
  return { id, createdAt: `2026-02-0${day}T12:00:00Z`, purpose, status, amount, currency, buyer, city: '', country: '', lines: [] };
}

const orders = [
  order('old', 1, 'confirmed', 10, 'EUR', 'Early buyer'),
  order('newest', 3, 'pending_provider', 60, 'EUR', longBuyer),
  order('ticket', 4, 'confirmed', 100, 'EUR', 'Ticket customer', 'tickets'),
  order('middle', 2, 'confirmed', 300, 'BRL'),
];

async function startFixture() {
  const calls = [];
  const unexpected = [];
  let mode = 'full';
  let gate;
  const api = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET') {
      if (['/events', '/events/upcoming', '/events/past', '/partners'].includes(req.url)) return json({ events: [], partners: [] });
      if (req.url === '/ticket-sales') return json({ sales: [] });
    }
    if (req.method === 'POST' && req.url === '/private') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const { action } = session.openPayload(JSON.parse(raw).token) ?? {};
      const role = session.readSessionSub(req.headers.cookie?.split('=')[1]);
      calls.push({ action, role });
      const reply = (result) => json({ ok: true, result });
      if (action === 'session-profile' && ['admin', 'designer', 'door', 'user'].includes(role)) {
        return reply({ sub: role, role, status: 'active' });
      }
      if (role === 'door' && action === 'snapshot') return reply({ parties: [], tickets: [], invites: [] });
      if (role === 'admin' && action === 'admin-shop-products') {
        if (gate) {
          gate.arrived.resolve();
          await gate.release.promise;
        }
        return mode === 'products-error' ? json({ ok: false, error: 'Synthetic products failure' }, 503)
          : reply(mode === 'empty' ? [] : products);
      }
      if (role === 'admin' && action === 'admin-orders') {
        return mode === 'orders-error' ? json({ ok: false, error: 'Synthetic orders failure' }, 503)
          : reply(mode === 'empty' ? [] : orders);
      }
    }
    unexpected.push(`${req.method} ${req.url}`);
    return json({ ok: false, error: 'Outside the synthetic Shop fixture' }, 403);
  });
  await new Promise((resolve, reject) => {
    api.once('error', reject);
    api.listen(4991, '127.0.0.1', resolve);
  });
  return {
    calls, unexpected,
    setMode(next) { mode = next; },
    delayProducts() {
      const current = { arrived: Promise.withResolvers(), release: Promise.withResolvers() };
      gate = current;
      return { arrived: current.arrived.promise, release() { gate = undefined; current.release.resolve(); } };
    },
    close() { gate?.release.resolve(); api.close(); },
  };
}

const copy = {
  en: {
    dashboard: 'Shop dashboard', catalog: 'Product catalog', add: 'Add product',
    pending: 'Awaiting payment', sales: 'Paid sales', search: 'Search products', filter: 'Filter products',
    clear: 'Clear filters', noMatch: 'No products match these filters.', noProducts: 'No products yet.', noImage: 'No image yet',
    noStock: 'No visible products need restocking.', noOrders: 'No shop orders yet.',
    loading: 'Loading Shop…', error: 'Couldn’t load the page', retry: 'Try again', count: '1 of 5 products',
  },
  pt: {
    dashboard: 'Painel da loja', catalog: 'Catálogo de produtos', add: 'Adicionar produto',
    pending: 'Aguardando pagamento', sales: 'Vendas pagas', search: 'Buscar produtos', filter: 'Filtrar produtos',
    clear: 'Limpar filtros', noMatch: 'Nenhum produto corresponde aos filtros.', noProducts: 'Ainda não há produtos.', noImage: 'Ainda sem imagem',
    noStock: 'Nenhum produto visível precisa de reposição.', noOrders: 'Ainda não há pedidos da loja.',
    loading: 'Carregando a loja…', error: 'Não foi possível carregar a página', retry: 'Tentar novamente', count: '1 de 5 produtos',
  },
};

async function openPage(browser, width, language, role = 'admin') {
  const viewport = { width, height: width < 768 ? 568 : 900 };
  const context = await browser.newContext({
    ...devices[width < 768 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language === 'pt' ? 'pt-BR' : 'en-GB', serviceWorkers: 'block',
  });
  await context.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname === '/shop/media/missing') return route.abort();
    if (url.pathname === '/shop/media/lagoon') return route.fulfill({ contentType: 'image/svg+xml', body: photo });
    return route.continue();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: session.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.setDefaultNavigationTimeout(30_000);
  return { context, page };
}

async function fits(locator, width, touch = false) {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `Fits ${width}px: ${JSON.stringify(box)}`);
  if (touch) assert.ok(box.width >= 44 && box.height >= 44, `44px target: ${JSON.stringify(box)}`);
  return box;
}

async function checkText(locator) {
  assert.equal(await locator.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('.sr-only, option')) continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some((rect) => rect.width > 0 && (rect.left < left - 1 || rect.right > right + 1))) {
        return node.textContent;
      }
    }
    return null;
  }), null, 'Shop text fits inside its container');
}

async function noOverflow(page, width) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await checkText(page.locator('main'));
}

const hrefs = (links) => links.evaluateAll((elements) => elements.map((link) => link.getAttribute('href')));
const productLinks = (page) => page.locator('main article a');
const visit = (page, path) => page.goto(`${origin}${path}`, { waitUntil: 'commit' });

test('authenticated Shop dashboard and catalog in production WebKit', { timeout: 480_000 }, async (t) => {
  const api = await startFixture();
  t.after(() => api.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const language of ['en', 'pt']) {
    const text = copy[language];
    for (const width of [320, 1440]) {
      await t.test(`${language.toUpperCase()} ${width}px: dashboard, product order and filters`, async (t) => {
        const { context, page } = await openPage(browser, width, language);
        t.after(() => context.close());
        await visit(page, dashboard);
        const main = page.locator('main');
        await main.getByRole('heading', { name: text.dashboard, exact: true }).waitFor();
        await noOverflow(page, width);
        const dashAdd = main.getByRole('link', { name: text.add, exact: true });
        await fits(dashAdd, width, true);
        assert.equal(await dashAdd.getAttribute('href'), '/admin/shop/new');
        const pending = main.getByRole('link', { name: `${text.pending} 1`, exact: true });
        await fits(pending, width, true);
        assert.equal(await pending.getAttribute('href'), '/admin/orders?type=shop&status=unpaid');
        assert.equal(await main.locator('a[href="/admin/orders?type=shop&status=paid"]').count(), 1);
        const sales = main.locator('li').filter({ hasText: text.sales });
        assert.match(await sales.innerText(), /300 BRL\s+€10/);
        const recent = main.locator('a[href*="&id="]');
        assert.deepEqual(await hrefs(recent), ['newest', 'middle', 'old'].map((id) => `/admin/orders?type=shop&id=${id}`));
        await fits(recent.first(), width, true);
        assert.equal(await recent.first().getByText(longBuyer, { exact: true }).count(), 1);
        await checkText(recent.first());
        assert.match(await recent.nth(1).innerText(), /^middle/);
        assert.deepEqual(await hrefs(main.locator('section a[href^="/admin/shop/"]')),
          ['sold-out', 'saopaulo', 'last-five'].map((id) => `/admin/shop/${id}`));
        await checkText(main.locator('a[href="/admin/shop/last-five"]'));

        const catalogLink = main.getByRole('link', { name: text.catalog, exact: true });
        await fits(catalogLink, width, true);
        await catalogLink.click();
        await page.waitForURL(`${origin}${catalog}`, { waitUntil: 'commit' });
        const add = main.getByRole('link', { name: text.add, exact: true });
        await fits(add, width, true);
        assert.equal(await add.getAttribute('href'), '/admin/shop/new');
        const search = main.getByRole('searchbox', { name: text.search, exact: true });
        const filter = main.getByRole('combobox', { name: text.filter, exact: true });
        const searchBox = await fits(search, width, true);
        const filterBox = await fits(filter, width, true);
        if (width < 640) assert.ok(searchBox.y < filterBox.y, 'Filters stack on phones');
        else assert.equal(searchBox.y, filterBox.y, 'Filters align on desktop');
        for (const link of await productLinks(page).all()) await fits(link, width, true);
        assert.deepEqual(await hrefs(productLinks(page)), products.map(({ id }) => `/admin/shop/${id}`));
        const cards = main.locator('article');
        await page.waitForFunction(() => document.querySelector('main article img')?.naturalWidth > 0);
        await cards.nth(2).scrollIntoViewIfNeeded();
        await cards.nth(2).getByText(text.noImage, { exact: true }).waitFor();
        assert.deepEqual(await cards.first().locator('dd').allTextContents(), ['0', '9', '4', '0', '0']);
        const longCard = cards.filter({ has: page.getByRole('heading', { name: longProduct, exact: true }) });
        await checkText(longCard);
        assert.deepEqual(await longCard.locator('dd').allTextContents(), ['0', '2', '0', '3', '0']);
        for (const cell of await longCard.locator('dl > div').all()) await checkText(cell);
        await noOverflow(page, width);

        if (width === 1440) {
          await search.focus();
          await page.keyboard.press('Tab');
          assert.equal(await filter.evaluate((el) => el === document.activeElement && getComputedStyle(el).outlineWidth === '2px'), true);
        }
        await search.fill('SAO saopaulo');
        assert.deepEqual(await hrefs(productLinks(page)), ['/admin/shop/saopaulo']);
        assert.equal(await main.getByRole('status').filter({ hasText: text.count }).count(), 1);
        await filter.selectOption('out');
        await main.getByText(text.noMatch, { exact: true }).waitFor();
        const clear = main.getByRole('button', { name: text.clear, exact: true });
        await fits(clear, width, true);
        await clear.click();
        assert.equal(await search.evaluate((el) => el === document.activeElement), true);
        assert.equal(await search.inputValue(), '');
        assert.equal(await filter.inputValue(), 'all');
        for (const [value, ids] of [['low', ['hidden', 'saopaulo', 'last-five']], ['out', ['sold-out']], ['hidden', ['hidden']]]) {
          await filter.selectOption(value);
          assert.deepEqual(await hrefs(productLinks(page)), ids.map((id) => `/admin/shop/${id}`));
        }
      });
    }

    await t.test(`${language.toUpperCase()} 320px: pending, empty and retry`, async (t) => {
      const { context, page } = await openPage(browser, 320, language);
      t.after(() => context.close());
      t.after(() => api.setMode('full'));
      await visit(page, dashboard);
      const gate = api.delayProducts();
      try {
        await page.locator('main').getByRole('link', { name: text.catalog, exact: true }).click();
        await gate.arrived;
        const pending = page.locator('[data-admin-route-loading]:visible').filter({ hasText: text.loading });
        await pending.waitFor();
        await fits(pending, 320);
        api.setMode('empty');
      } finally {
        gate.release();
      }
      await page.getByText(text.noProducts, { exact: true }).waitFor();
      assert.equal(await page.getByRole('searchbox').count(), 0);
      await noOverflow(page, 320);
      await visit(page, dashboard);
      await page.getByText(text.noOrders, { exact: true }).waitFor();
      await page.getByText(text.noStock, { exact: true }).waitFor();

      for (const [mode, path, recovered] of [
        ['products-error', catalog, page.getByRole('searchbox', { name: text.search })],
        ['orders-error', dashboard, page.getByRole('heading', { name: text.dashboard })],
      ]) {
        api.setMode(mode);
        await visit(page, path);
        await page.getByRole('heading', { name: text.error, exact: true }).waitFor();
        const retry = page.getByRole('button', { name: text.retry, exact: true });
        await fits(retry, 320, true);
        api.setMode('full');
        await retry.click();
        await recovered.waitFor();
        await noOverflow(page, 320);
      }
    });
  }

  await t.test('both Shop routes retain private access checks', async () => {
    for (const [role, destination] of [[null, '/account/sign-in'], ['door', '/'], ['user', '/'], ['designer', null]]) {
      const { context, page } = await openPage(browser, 320, 'en', role);
      try {
        for (const route of [dashboard, catalog]) {
          await visit(page, route);
          await page.waitForURL(`${origin}${destination ?? route}`, { waitUntil: 'commit' });
          if (role === 'designer') await page.getByRole('heading', { name: 'Events are closed', exact: true }).waitFor();
          assert.equal(await page.locator('main a[href="/admin/shop/new"]').count(), 0);
          assert.equal(await page.getByRole('searchbox', { name: copy.en.search }).count(), 0);
        }
        assert.equal(api.calls.some((call) => call.role === role && ['admin-shop-products', 'admin-orders'].includes(call.action)), false);
      } finally {
        await context.close();
      }
    }
  });

  assert.deepEqual(api.unexpected, []);
});
