import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, set API_BASE_URL=http://127.0.0.1:4961 and
// ACCOUNT_SESSION_SECRET=synthetic-admin-shop-orders-test-key for build and start:
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4962
// Run with Playwright and WebKit installed (NODE_PATH may point to their installation):
//   node --test apps/admin/test/shop-orders.browser.mjs
// Set ORDERS_TEST_PORT if Next was started on a different port.
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = `http://127.0.0.1:${Number(process.env.ORDERS_TEST_PORT ?? 4962)}`;
const sessions = createSessionTools(() => 'synthetic-admin-shop-orders-test-key');
const orderId = 'shop-' + 'longorderidentifier'.repeat(7);
const buyer = 'Ágata ' + 'LongBuyerName'.repeat(9);
const city = 'São Paulo ' + 'VeryLongPlaceName'.repeat(7);
const item = 'Camiseta ' + 'UnbrokenProductName'.repeat(7);
const ticketDetail = 'Door' + 'LongTicketDetail'.repeat(7);
const createdAt = '2026-11-17T12:00:00.000Z';
const unpaid = {
  id: orderId, buyer, city, country: 'Brasil', createdAt, purpose: 'shop', status: 'pending_provider',
  amount: 123.45, currency: 'EUR', lines: [{ kind: 'shop', name: item, detail: 'GG', quantity: 3 }],
};
const paid = {
  id: 'ticket-example', buyer: '', city: '', country: '', createdAt, purpose: 'tickets', status: 'confirmed',
  amount: 20, currency: 'GBP', lines: [{ kind: 'ticket', name: 'Friday pass', detail: ticketDetail, quantity: 1 }],
};
const noLines = { ...paid, id: 'empty-order-details', purpose: 'shop', lines: [] };
const labels = {
  en: {
    title: 'Orders', type: 'Order type', status: 'Payment status', tickets: 'Tickets', paid: 'Paid',
    details: 'Order details', clear: 'Clear filters', empty: 'No orders match these filters.',
    noOrders: 'No orders yet.', noItems: 'No items listed.', mark: 'Mark as paid', count: '1 of 3 orders',
  },
  pt: {
    title: 'Pedidos', type: 'Tipo de pedido', status: 'Status do pagamento', tickets: 'Ingressos', paid: 'Pago',
    details: 'Detalhes do pedido', clear: 'Limpar filtros', empty: 'Nenhum pedido corresponde aos filtros.',
    noOrders: 'Ainda não há pedidos.', noItems: 'Nenhum item listado.', mark: 'Marcar como pago', count: '1 de 3 pedidos',
  },
};

async function startFixture() {
  const unexpected = [];
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const reply = (result) => json({ ok: true, result });
    if (req.method === 'POST' && req.url === '/private') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const { action } = sessions.openPayload(JSON.parse(raw).token) ?? {};
      const sub = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
      if (sub === 'admin' || sub === 'empty') {
        if (action === 'session-profile') return reply({ sub, role: 'admin', status: 'active' });
        if (action === 'admin-orders') return reply(sub === 'empty' ? [] : [unpaid, paid, noLines]);
      }
      unexpected.push(`${sub}: ${action}`);
    } else {
      unexpected.push(`${req.method} ${req.url}`);
    }
    return json({ ok: false, error: 'Unexpected fixture request' }, 404);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4961, '127.0.0.1', resolve);
  });
  return { unexpected, close: () => server.close() };
}

async function openOrders(browser, t, { width = 320, language = 'en', account = 'admin' } = {}) {
  const viewport = { width, height: width < 1000 ? 568 : 900 };
  const context = await browser.newContext({
    ...devices[width < 1000 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language === 'pt' ? 'pt-BR' : 'en-GB',
    serviceWorkers: 'block',
  });
  t.after(() => context.close());
  await context.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language, key: languageStorageKey });
  await context.route('**/*', (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(account), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  page.setDefaultNavigationTimeout(60_000);
  return { page, main: page.getByRole('main') };
}

async function assertFits(main, width, ...controls) {
  await main.evaluate(() => document.fonts.ready);
  assert.equal(await main.evaluate(() => document.documentElement.scrollWidth), width);
  for (const control of controls) {
    const box = await control.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 0.5,
      `${await control.evaluate((node) => node.outerHTML)} must fit and be at least 44 px`);
  }
  assert.equal(await main.evaluate((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.parentElement.closest('.sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      if ([...range.getClientRects()].some((rect) => rect.width > 0 && (rect.left < -0.5 || rect.right > innerWidth + 0.5))) {
        return walker.currentNode.textContent;
      }
    }
    return null;
  }), null, 'No visible text runs outside the viewport');
}

test('Shop Orders in WebKit with loopback-only data', { timeout: 150_000 }, async (t) => {
  const fixture = await startFixture();
  t.after(fixture.close);
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const language of ['en', 'pt']) {
    await t.test(`320 px ${language}: long data, deep link, keyboard and empty states`, async (t) => {
      const { page, main } = await openOrders(browser, t, { language });
      const text = labels[language];
      await page.goto(`${origin}/admin/orders?type=shop&id=${encodeURIComponent(orderId)}`);
      await main.getByRole('heading', { name: text.title, level: 1 }).waitFor();
      const card = main.getByRole('article').filter({ hasText: buyer });
      const search = main.getByRole('searchbox');
      const type = main.getByRole('combobox', { name: new RegExp(`^${text.type},`) });
      const status = main.getByRole('combobox', { name: new RegExp(`^${text.status},`) });
      const clear = main.getByRole('button', { name: text.clear });
      const disclosure = card.locator('summary');
      await card.getByText(item, { exact: true }).waitFor();
      assert.equal(await search.inputValue(), orderId);
      assert.equal((await disclosure.innerText()).trim(), `${text.details} · 3`);
      await assertFits(main, 320, search, type, status, clear, disclosure, card.getByRole('button', { name: text.mark }));
      const [typeBox, statusBox] = await Promise.all([type.boundingBox(), status.boundingBox()]);
      assert.equal(typeBox.y, statusBox.y);
      assert.equal(typeBox.height, statusBox.height);
      await disclosure.press('Enter');
      await card.getByText(item, { exact: true }).waitFor({ state: 'hidden' });
      await disclosure.press('Space');
      await card.getByText(item, { exact: true }).waitFor();
      assert.ok(await disclosure.evaluate((node) => node.matches(':focus-visible') && getComputedStyle(node).outlineStyle !== 'none'));
      assert.ok(await card.getByText('€123.45', { exact: true }).isVisible());
      assert.ok(await card.getByText(`${city} · Brasil`, { exact: true }).isVisible());

      await clear.press('Enter');
      assert.ok(await search.evaluate((node) => node === document.activeElement));
      await search.fill('agata sao paulo camiseta');
      await main.getByRole('status').filter({ hasText: text.count }).waitFor();
      await search.fill('');
      await type.press('End');
      const tickets = page.getByRole('option', { name: text.tickets, exact: true });
      await tickets.waitFor();
      await assertFits(main, 320, tickets);
      await page.keyboard.press('Enter');
      await status.press('End');
      await page.getByRole('option', { name: text.paid, exact: true }).waitFor();
      await page.keyboard.press('Enter');
      const ticket = main.getByRole('article').filter({ hasText: 'ticket-example' });
      await ticket.locator('summary').press('Enter');
      await ticket.getByText(ticketDetail, { exact: true }).waitFor();
      assert.ok(await ticket.getByText('20 GBP', { exact: true }).isVisible());
      assert.equal(await main.getByRole('article').count(), 1);
      await assertFits(main, 320, search, type, status, clear, ticket.locator('summary'));
      await search.fill('no-result');
      await main.getByText(text.empty, { exact: true }).waitFor();
      await assertFits(main, 320, clear);
      await clear.press('Enter');
      const emptyDetails = main.getByRole('article').filter({ hasText: 'empty-order-details' });
      await emptyDetails.locator('summary').press('Enter');
      await emptyDetails.getByText(text.noItems, { exact: true }).waitFor();

      const empty = await openOrders(browser, t, { language, account: 'empty' });
      await empty.page.goto(`${origin}/admin/orders`);
      await empty.main.getByText(text.noOrders, { exact: true }).waitFor();
      assert.equal(await empty.main.getByRole('article').count(), 0);
      await assertFits(empty.main, 320, empty.main.getByRole('searchbox'));
    });
  }

  await t.test('desktop search and filters stay on one row', async (t) => {
    const { page, main } = await openOrders(browser, t, { width: 1280 });
    await page.goto(`${origin}/admin/orders?type=shop&status=unpaid`);
    await main.getByRole('heading', { name: labels.en.title, level: 1 }).waitFor();
    const controls = [main.getByRole('searchbox'), ...await main.getByRole('combobox').all()];
    await assertFits(main, 1280, ...controls);
    const boxes = await Promise.all(controls.map((control) => control.boundingBox()));
    assert.ok(boxes.every((box) => box.y === boxes[0].y));
    assert.equal(await main.getByRole('article').count(), 1);
    assert.ok(await main.getByRole('article').getByRole('heading', { name: buyer }).isVisible());
  });
  assert.deepEqual(fixture.unexpected, []);
});
