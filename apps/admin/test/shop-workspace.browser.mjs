import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { sessionCookieName } from 'tropical-nomads-account';
import { languageStorageKey } from 'tropical-nomads-shared';
import {
  accentName, hiddenName, longBuyer, longDescription, longProduct, lowId, origin, paidId,
  sessions, soldOutId, startFixture, stockId, ticketId, unpaidId,
} from './shop-workspace.fixture.mjs';

// From the repo root, build and start Next with both fixture variables:
// export API_BASE_URL=http://127.0.0.1:4991 ACCOUNT_SESSION_SECRET=synthetic-admin-shop-browser-test-key
// pnpm --filter tropical-nomads-admin build
// NODE_OPTIONS="--import=$PWD/apps/admin/test/shop-workspace.loopback.mjs" \
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4992
// NODE_PATH=/path/to/playwright/node_modules node --test apps/admin/test/shop-workspace.browser.mjs
// For alternate ports, set SHOP_QA_API_PORT and SHOP_QA_APP_PORT for the test,
// match API_BASE_URL at build/start, and match the Next start port.
// Set SHOP_QA_SCREENSHOT to an output PNG path to capture the populated 320px dashboard.
const { devices, webkit } = createRequire(import.meta.url)('playwright');

const dashboard = '/admin/shops/dashboard';
const catalog = '/admin/shops';
const orders = '/admin/orders';
const create = '/admin/shop/new';
const edit = (id) => `/admin/shop/${id}`;
const media = (id) => `/shop/media/${id}`;
const paths = [dashboard, catalog, orders, create, edit(lowId)];
const navPaths = [dashboard, catalog, orders];
const copy = {
  en: {
    nav: 'Workspace navigation', menu: 'Menu', sections: ['Dashboard', 'Products', 'Orders'], switchArea: 'Switch workspace', signOut: 'Sign out',
    titles: ['Shop dashboard', 'Shop', 'Orders', 'Add product', 'Edit product'],
    empty: ['No shop orders yet.', 'No products yet.', 'No orders yet.'], noStock: 'No visible products need restocking.',
    filter: 'Filter products', search: 'Search products',
    clear: 'Clear filters', nothing: 'No products match these filters.', orderType: 'Order type', orderStatus: 'Payment status',
    paid: 'Paid', unpaid: 'Unpaid', missing: 'Product not found', back: 'Back to shop', noImage: 'No image yet', denied: 'Events are closed',
    reviewProduct: 'Review product', review: 'Check before saving', cancelReview: 'Back to edit', commit: 'Save changes',
    remove: 'Remove image', removeProduct: 'Delete product', cancel: 'Cancel',
  },
  pt: {
    nav: 'Navegação da área', menu: 'Menu', sections: ['Painel', 'Produtos', 'Pedidos'], switchArea: 'Trocar de área', signOut: 'Sair',
    titles: ['Painel da loja', 'Loja', 'Pedidos', 'Adicionar produto', 'Editar produto'],
    empty: ['Ainda não há pedidos da loja.', 'Ainda não há produtos.', 'Ainda não há pedidos.'], noStock: 'Nenhum produto visível precisa de reposição.',
    filter: 'Filtrar produtos', search: 'Buscar produtos',
    clear: 'Limpar filtros', nothing: 'Nenhum produto corresponde aos filtros.', orderType: 'Tipo de pedido', orderStatus: 'Status do pagamento',
    paid: 'Pago', unpaid: 'Não pago', missing: 'Produto não encontrado', back: 'Voltar à loja', noImage: 'Ainda sem imagem', denied: 'Eventos fechados',
    reviewProduct: 'Revisar produto', review: 'Confira antes de salvar', cancelReview: 'Voltar para editar', commit: 'Salvar alterações',
    remove: 'Remover imagem', removeProduct: 'Excluir produto', cancel: 'Cancelar',
  },
};

async function openPage(t, browser, fixture, { width = 320, language = 'en', role = 'admin' } = {}) {
  const phone = width < 768;
  const viewport = { width, height: phone ? 568 : 900 };
  const context = await browser.newContext({
    ...devices[phone ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language, serviceWorkers: 'block',
    // Let SSR start in the other locale so a saved-language change proves that
    // hydration happened; a same-value html lang assignment is not observable reliably.
    extraHTTPHeaders: { 'accept-language': language === 'en' ? 'pt' : 'en' },
  });
  t.after(() => context.close());
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/shop/media/')) {
      // The deployed rewrite goes to the public site. Stub bytes at the canonical
      // browser URL; the application, session checks and mutations still run in Next.
      const image = fixture.image(url.pathname.slice('/shop/media/'.length));
      return image
        ? route.fulfill({ contentType: image.contentType, body: Buffer.from(image.bytes, 'base64') })
        : route.fulfill({ status: 404 });
    }
    return route.continue();
  });
  await context.addInitScript(({ language, key }) => {
    localStorage.setItem(key, language);
    // LanguageProvider's effect runs on hydration, even when SSR used the same language.
    const observer = new MutationObserver((records) => {
      if (!records.some(({ target }) => target === document.documentElement && target.lang === language)) return;
      document.documentElement.dataset.shopQaHydrated = '';
      observer.disconnect();
    });
    observer.observe(document, { subtree: true, attributeFilter: ['lang'] });
  }, { language, key: languageStorageKey });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  return { context, page, main: page.getByRole('main') };
}

async function goto(page, path, final = path) {
  const response = await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded', timeout: 25_000 });
  assert.equal(response?.status(), 200, path);
  await arrived(page, final);
}

async function arrived(page, path) {
  await page.waitForURL(`${origin}${path}`, { waitUntil: 'commit', timeout: 15_000 });
  await page.locator('html[data-shop-qa-hydrated]').waitFor({ state: 'attached', timeout: 25_000 });
}

function link(scope, path) {
  return scope.locator(`a[href="${path}"]`);
}

function follow(anchor) {
  return anchor.click({ noWaitAfter: true });
}

function heading(scope, name) {
  return scope.getByRole('heading', { name, exact: true });
}

function button(scope, name) {
  return scope.getByRole('button', { name, exact: true });
}

function card(main, name) {
  return main.getByRole('article').filter({ has: heading(main.page(), name) });
}

async function choose(page, control, item) {
  await page.getByRole('combobox', { name: new RegExp(`^${control},`) }).click();
  await page.getByRole('option', { name: item, exact: true }).click();
}

async function inspectLayout(findings, page, label, scope = page.locator('main')) {
  await page.evaluate(async () => {
    // Measure the rendered fallback too if a font stalls on a constrained runner.
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 3_000))]);
  });
  const width = page.viewportSize().width;
  const result = await scope.evaluate((root, width) => {
    const overflow = new Set();
    const srOnly = '.sr-only, [class~="max-md:sr-only"], [class~="max-sm:sr-only"]';
    const outside = (rect) => rect.width > 0 && (rect.left < -1 || rect.right > width + 1);
    if (document.documentElement.scrollWidth > width + 1) overflow.add(`document width ${document.documentElement.scrollWidth}`);
    for (const element of root.querySelectorAll('a, button, input, select, textarea, summary')) {
      if (!element.closest(srOnly) && outside(element.getBoundingClientRect())) {
        overflow.add(`${element.tagName}: ${element.getAttribute('aria-label') || element.name || element.textContent.trim().slice(0, 60)}`);
      }
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest(`${srOnly}, script, style, select, svg`)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some(outside)) overflow.add(node.textContent.trim().slice(0, 75));
    }
    return [...overflow];
  }, width);
  if (result.length) findings.push({ label, overflow: result });
}

async function openReview(page, text) {
  await button(page.getByRole('main'), text.reviewProduct).click();
  const review = page.getByRole('dialog').filter({ has: heading(page, text.review) });
  await review.waitFor();
  return review;
}

function count(fixture, productId, code) {
  return fixture.product(productId)?.stock.find((size) => size.code === code)?.count;
}

test('authenticated Shop workspace against production Next in WebKit', { timeout: 720_000 }, async (t) => {
  const fixture = await startFixture();
  t.after(() => fixture.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const findings = [];

  for (const [language, text] of Object.entries(copy)) {
    await t.test(`320px ${language}: all five screens, navigation, filters and long data`, { timeout: 180_000 }, async (t) => {
      const { page, main } = await openPage(t, browser, fixture, { language });
      await goto(page, dashboard);
      await heading(main, text.titles[0]).waitFor();
      const dashboardLinks = [
        create, catalog, edit(lowId), edit('shop-out'), `${orders}?type=shop`, `${orders}?type=shop&status=unpaid`,
        `${orders}?type=shop&status=paid`, ...[unpaidId, soldOutId, paidId].map((id) => `${orders}?type=shop&id=${id}`),
      ];
      for (const path of dashboardLinks) await link(main, path).first().waitFor();
      await link(main, `${orders}?type=shop&status=unpaid`).getByText('2', { exact: true }).waitFor();
      await link(main, `${orders}?type=shop&status=paid`).getByText('1', { exact: true }).waitFor();
      assert.equal(await main.getByText(hiddenName, { exact: true }).count(), 0);
      assert.equal(await main.getByText('Ticket fixture buyer', { exact: true }).count(), 0);
      await inspectLayout(findings, page, `320px ${language} dashboard`);
      if (language === 'en' && process.env.SHOP_QA_SCREENSHOT) {
        await page.screenshot({ path: process.env.SHOP_QA_SCREENSHOT, fullPage: true, animations: 'disabled' });
      }
      t.diagnostic('Dashboard counts and links checked');

      await follow(link(main, `${orders}?type=shop&id=${unpaidId}`));
      await arrived(page, `${orders}?type=shop&id=${unpaidId}`);
      await heading(main, longBuyer).waitFor();
      assert.equal(await main.getByRole('article').count(), 1);
      assert.equal(await card(main, longBuyer).locator('details').getAttribute('open'), '');
      await inspectLayout(findings, page, `320px ${language} order deep link`);

      const menu = page.locator('header summary:visible').filter({ hasText: text.menu });
      await menu.tap();
      const nav = page.getByRole('navigation', { name: text.nav });
      for (const [index, path] of navPaths.entries()) {
        const item = nav.getByRole('link', { name: text.sections[index], exact: true });
        assert.equal(await item.getAttribute('href'), path);
        assert.equal(await item.getAttribute('aria-current'), path === orders ? 'page' : null);
      }
      assert.equal(await page.getByRole('link', { name: text.switchArea, exact: true }).getAttribute('href'), '/');
      await button(page, text.signOut).waitFor();
      await follow(link(nav, catalog));
      await arrived(page, catalog);
      await heading(main, text.titles[1]).waitFor();
      await inspectLayout(findings, page, `320px ${language} catalog`);
      if (await menu.isVisible()) {
        await menu.tap();
        assert.equal(await link(nav, catalog).getAttribute('aria-current'), 'page');
        await page.keyboard.press('Escape');
        assert.equal(await menu.evaluate((node) => node.closest('details').open), false);
      } else {
        findings.push(await page.evaluate((label) => ({
          label, issue: 'Mobile Shop menu not visible after navigation',
          viewport: window.innerWidth, document: document.documentElement.scrollWidth,
          shell: document.querySelector('[data-admin-area]')?.getAttribute('data-admin-area'),
        }), `320px ${language} catalog navigation`));
      }
      assert.equal(await main.getByRole('article').count(), 4);
      const filter = main.getByRole('combobox', { name: text.filter, exact: true });
      for (const [value, expected, count] of [['low', longProduct, 2], ['out', 'Sold out release', 1], ['hidden', hiddenName, 1], ['all', accentName, 4]]) {
        await filter.selectOption(value);
        await heading(main, expected).waitFor();
        if (value !== 'all') await heading(main, accentName).waitFor({ state: 'hidden' });
        assert.equal(await main.getByRole('article').count(), count, `catalog filter: ${value}`);
      }
      const search = main.getByRole('searchbox', { name: text.search });
      await search.fill('no-fixture-match');
      await main.getByText(text.nothing).waitFor();
      assert.equal(await main.getByRole('article').count(), 0);
      await button(main, text.clear).click();
      await search.fill('edicao atlantica');
      await heading(main, accentName).waitFor();
      assert.equal(await main.getByRole('article').count(), 1);
      t.diagnostic('Dashboard-to-Orders and menu-to-catalog navigation checked; catalog filters checked');

      await follow(link(main, create));
      await arrived(page, create);
      await heading(main, text.titles[3]).waitFor();
      await main.getByText(text.noImage, { exact: true }).waitFor();
      assert.equal(await main.locator('input[name=name]').inputValue(), '');
      await inspectLayout(findings, page, `320px ${language} new product`);
      await follow(main.getByRole('link', { name: text.back, exact: true }));
      await arrived(page, catalog);
      const editLink = link(card(main, longProduct), edit(lowId));
      await Promise.all([arrived(page, edit(lowId)), editLink.tap()]);
      await heading(main, text.titles[4]).waitFor();
      assert.equal(await main.locator('input[name=name]').inputValue(), longProduct);
      assert.equal(await main.locator('textarea[name=description]').inputValue(), longDescription);
      assert.equal(await main.locator('input[name=stock-GG]').inputValue(), '3');
      await inspectLayout(findings, page, `320px ${language} edit product`);
      const review = await openReview(page, text);
      await heading(review, longProduct).waitFor();
      await inspectLayout(findings, page, `320px ${language} review long product`, review);
      await button(review, text.cancelReview).first().click();
      await review.waitFor({ state: 'hidden' });
      await button(main, text.removeProduct).click();
      const deletion = page.getByRole('dialog');
      await inspectLayout(findings, page, `320px ${language} delete long product`, deletion);
      await button(deletion, text.cancel).click();
      await deletion.waitFor({ state: 'hidden' });
      assert.deepEqual(fixture.writes(), [], 'Review and delete cancellation do not write');
      t.diagnostic('New/edit screens and cancellation checked');

      await goto(page, `${orders}?type=shop&status=paid`);
      await heading(main, 'Paid fixture buyer').waitFor();
      assert.equal(await main.getByRole('article').count(), 1);
      await card(main, 'Paid fixture buyer').locator('summary').click();
      await card(main, 'Paid fixture buyer').getByText(longProduct, { exact: true }).waitFor();
      await inspectLayout(findings, page, `320px ${language} expanded order with a long product`);
      await choose(page, text.orderStatus, text.unpaid);
      await heading(main, longBuyer).waitFor();
      assert.equal(await main.getByRole('article').count(), 2);
      await choose(page, text.orderStatus, language === 'en' ? 'All payment statuses' : 'Todos os pagamentos');
      await choose(page, text.orderType, language === 'en' ? 'Tickets' : 'Ingressos');
      await heading(main, 'Ticket fixture buyer').waitFor();
      assert.equal(await main.getByRole('article').count(), 1);
    });

    await t.test(`320px ${language}: empty dashboard, catalog, Orders and missing editor`, { timeout: 100_000 }, async (t) => {
      fixture.reset({ empty: true });
      t.after(() => fixture.reset());
      const { page, main } = await openPage(t, browser, fixture, { language });
      for (const [index, path] of navPaths.entries()) {
        await goto(page, path);
        await main.getByText(text.empty[index], { exact: true }).waitFor();
        if (path === dashboard) await main.getByText(text.noStock, { exact: true }).waitFor();
        await inspectLayout(findings, page, `320px ${language} empty ${path}`);
      }
      await goto(page, edit('missing-fixture-product'));
      await heading(main, text.missing).waitFor();
      const back = main.getByRole('link', { name: text.back, exact: true });
      assert.equal(await back.getAttribute('href'), catalog);
      await follow(back);
      await arrived(page, catalog);
    });
  }

  await t.test('desktop sidebar, canonical routes and aliases', { timeout: 180_000 }, async (t) => {
    const { page, main } = await openPage(t, browser, fixture, { width: 1440 });
    await goto(page, '/');
    await link(main, dashboard).waitFor();
    for (const [index, path] of paths.entries()) {
      await goto(page, path);
      await heading(main, copy.en.titles[index]).waitFor();
      const switchArea = page.getByRole('link', { name: copy.en.switchArea, exact: true });
      assert.equal(await switchArea.getAttribute('href'), '/');
      const nav = page.getByRole('navigation', { name: copy.en.nav });
      assert.deepEqual(await nav.getByRole('link').evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href'))), navPaths);
      const current = index < 3 ? path : catalog;
      assert.equal(await link(nav, current).getAttribute('aria-current'), index < 3 ? 'page' : 'location');
      await inspectLayout(findings, page, `desktop ${path}`);
    }
    for (const path of ['/shop', '/admin/shop', '/admin?tab=shop']) await goto(page, path, catalog);
  });

  await t.test('role boundaries for all protected Shop pages', { timeout: 180_000 }, async (t) => {
    const readsBefore = fixture.privateReads().length;
    for (const [role, destination] of [[null, '/account/sign-in'], ['unknown', '/'], ['user', '/'], ['disabled-admin', '/'], ['door', '/'], ['designer', null]]) {
      const { context, page, main } = await openPage(t, browser, fixture, { role });
      await Promise.all(paths.map(async (path) => {
        const response = await context.request.get(`${origin}${path}`, {
          maxRedirects: 0, timeout: 20_000, headers: { 'accept-language': 'en' },
        });
        const label = `${role ?? 'signed-out'} ${path}`;
        if (response.status() === 307) {
          assert.ok(destination, label);
          assert.equal(new URL(response.headers().location, origin).pathname, destination, label);
        } else {
          assert.equal(response.status(), 200, label);
          const html = await response.text();
          // A route that started streaming can only send a Next redirect marker.
          assert.ok(destination ? html.includes(`NEXT_REDIRECT;replace;${destination};307;`)
            : html.includes(copy.en.denied), label);
          assert.doesNotMatch(html, /data-admin-area="shop"|name="stock-M"/, label);
        }
      }));
      // Check the user-visible result in WebKit once per role; the responses above
      // verify every protected entry without loading the same static assets 30 times.
      await goto(page, destination ?? dashboard);
      if (role === 'designer') await heading(main, copy.en.denied).waitFor();
      assert.equal(await page.locator('[data-admin-area=shop]').count(), 0, `${role}: Shop shell hidden`);
    }
    assert.equal(fixture.privateReads().length, readsBefore, 'no private Shop reads for non-admin requests');
    assert.deepEqual(fixture.writes(), []);
  });

  await t.test('320px product review, retry, crop upload, update, and confirmed deletion', { timeout: 120_000 }, async (t) => {
    const { page, main } = await openPage(t, browser, fixture);
    const text = copy.en;
    const id = 'loopback-qa-product';
    await goto(page, create);
    await button(main, text.reviewProduct).click();
    assert.equal(await page.getByRole('dialog').count(), 0, 'required fields stop an empty form');
    await main.locator('input[name=name]').fill('Loopback QA Product');
    await main.locator('textarea[name=description]').fill('**Limited release**\n\nFixture only.');
    await main.locator('input[name=amount]').fill('38.25');
    await main.locator('input[name=stock-M]').fill('8');
    await main.getByRole('switch').click();
    const imageInput = main.locator('input[type=file]');
    await imageInput.setInputFiles({ name: 'not-an-image.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
    await main.getByText('Choose a JPEG, PNG, or WebP image up to 5 MB.', { exact: true }).waitFor();
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 150;
      canvas.getContext('2d').fillRect(0, 0, 120, 150);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await imageInput.setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    const crop = page.getByRole('dialog');
    await heading(crop, 'Crop product image').waitFor();
    await inspectLayout(findings, page, '320px crop dialog', crop);
    await button(crop, 'Use this photo').click();
    await crop.waitFor({ state: 'hidden' });
    const preview = main.locator('img[src^="blob:"]');
    const dimensions = await preview.evaluate(async (node) => {
      await node.decode();
      return [node.naturalWidth, node.naturalHeight];
    });
    assert.deepEqual(dimensions, [1000, 1250], 'the selected image is cropped to the Shop aspect ratio');

    const review = await openReview(page, text);
    assert.equal(await review.locator('strong').getByText('Limited release').count(), 1);
    assert.deepEqual(fixture.writes(), []);
    fixture.failNext('save-shop-product', 'product was not saved');
    await button(review, text.commit).click();
    await review.getByRole('alert').waitFor();
    assert.equal(fixture.product(id), undefined);
    const gate = fixture.holdNext('save-shop-product');
    try {
      await button(review, text.commit).click();
      await gate.arrived;
      await review.getByRole('status').filter({ hasText: 'Saving…' }).waitFor({ state: 'attached' });
      const pending = review.getByRole('button', { name: /^Save changes/ });
      assert.equal(await pending.isDisabled(), true);
      await page.keyboard.press('Escape');
      assert.equal(await review.isVisible(), true);
      assert.equal(fixture.writes().length, 2, 'one failed write and one retry');
      assert.equal(fixture.product(id), undefined, 'no state change until confirmation succeeds');
    } finally {
      gate.release();
    }
    await heading(page.getByRole('dialog'), 'Product created').waitFor();
    const stored = fixture.product(id);
    assert.equal(stored.amount, 38.25);
    assert.deepEqual(stored.description, { en: '**Limited release**\n\nFixture only.', pt: '**Limited release**\n\nFixture only.' });
    assert.equal(stored.hidden, true);
    assert.equal(count(fixture, id, 'M'), 8);
    assert.equal(stored.image, media(id));
    assert.match(fixture.image(id).contentType, /^image\/(?:webp|png)$/, 'WebKit may fall back to PNG canvas encoding');
    await link(page.getByRole('dialog'), create).waitFor();
    await follow(link(page.getByRole('dialog'), catalog));
    await arrived(page, catalog);
    await follow(link(card(main, stored.name), edit(id)));
    await arrived(page, edit(id));

    await main.locator('input[name=stock-M]').fill('6');
    await main.getByRole('switch').click();
    await button(await openReview(page, text), text.commit).click();
    await heading(page.getByRole('dialog'), 'Changes saved').waitFor();
    assert.equal(count(fixture, id, 'M'), 6);
    assert.equal(fixture.product(id).hidden, false);
    assert.equal(fixture.product(id).image, media(id), 'normal edit keeps the image');
    await button(page.getByRole('dialog'), 'Continue editing').click();
    await button(main, text.remove).click();
    await button(await openReview(page, text), text.commit).click();
    await heading(page.getByRole('dialog'), 'Changes saved').waitFor();
    assert.equal(fixture.product(id).image, '');
    assert.equal(fixture.image(id), undefined);
    await button(page.getByRole('dialog'), 'Continue editing').click();

    await button(main, text.removeProduct).click();
    const deletion = page.getByRole('dialog');
    fixture.failNext('delete-shop-product', 'product was not deleted');
    await button(deletion, 'Yes, delete product').click();
    await deletion.getByRole('alert').waitFor();
    assert.equal(count(fixture, id, 'M'), 6);
    await button(deletion, 'Yes, delete product').click();
    await arrived(page, catalog);
    assert.equal(fixture.product(id), undefined);
    assert.equal(await link(main, edit(id)).count(), 0);
    await goto(page, edit(id));
    await heading(main, text.missing).waitFor();
    assert.deepEqual(fixture.writes().map(({ action }) => action), [
      'save-shop-product', 'save-shop-product', 'save-shop-product', 'save-shop-product',
      'delete-shop-product', 'delete-shop-product',
    ]);
  });

  await t.test('320px Orders cancel, sold-out rollback, and one confirmed stock decrement', { timeout: 90_000 }, async (t) => {
    const { page, main } = await openPage(t, browser, fixture, { language: 'pt' });
    const mark = (buyer) => button(card(main, buyer), 'Marcar como pago');
    const markWrites = () => fixture.writes().filter(({ action }) => action === 'mark-order-paid');
    await goto(page, `${orders}?type=shop`);
    const before = count(fixture, stockId, 'M');
    page.once('dialog', (dialog) => dialog.dismiss());
    await mark(longBuyer).click();
    assert.deepEqual(markWrites(), []);
    assert.equal(fixture.order(unpaidId).status, 'pending_provider');

    page.once('dialog', (dialog) => dialog.accept());
    await mark('Second fixture buyer').click();
    await card(main, 'Second fixture buyer').getByRole('alert').getByText(/continua não pago/).waitFor();
    assert.equal(fixture.order(soldOutId).status, 'pending_provider');
    assert.equal(count(fixture, stockId, 'M'), before, 'failed confirmation makes no partial decrement');

    const gate = fixture.holdNext('mark-order-paid');
    try {
      page.once('dialog', (dialog) => dialog.accept());
      await mark(longBuyer).click();
      await gate.arrived;
      assert.equal(await mark('Second fixture buyer').isDisabled(), true);
      assert.equal(fixture.order(unpaidId).status, 'pending_provider');
    } finally {
      gate.release();
    }
    const paid = card(main, longBuyer);
    await paid.getByText(copy.pt.paid, { exact: true }).waitFor();
    assert.equal(await mark(longBuyer).count(), 0);
    assert.equal(fixture.order(unpaidId).status, 'confirmed');
    assert.equal(count(fixture, stockId, 'M'), before - 2);
    await goto(page, `${orders}?type=shop&status=paid`);
    await heading(main, longBuyer).waitFor();
    assert.deepEqual(markWrites().map(({ input }) => input.orderId), [soldOutId, unpaidId]);
    assert.equal(fixture.order(ticketId).status, 'confirmed');
  });

  await t.test('product media session gate and canonical browser URLs with stubbed bytes', { timeout: 90_000 }, async (t) => {
    const { context: signedOut } = await openPage(t, browser, fixture, { role: null });
    // APIRequestContext bypasses Playwright's browser interception, so this is Next's gate.
    const anonymous = await signedOut.request.get(`${origin}${media(lowId)}`, { maxRedirects: 0 });
    assert.equal(anonymous.status(), 307);
    assert.equal(new URL(anonymous.headers().location, origin).pathname, '/account/sign-in');
    const { page, main } = await openPage(t, browser, fixture);
    for (const path of [catalog, edit(lowId)]) {
      await goto(page, path);
      const image = main.locator(`img[src="${media(lowId)}"]`);
      await image.waitFor();
      const rawSrc = await image.getAttribute('src');
      assert.equal(rawSrc, media(lowId), `canonical product image for ${path}`);
      const rendered = await image.evaluate(async (node) => {
        await node.decode();
        return { url: node.currentSrc, width: node.naturalWidth, height: node.naturalHeight };
      });
      assert.deepEqual(rendered, { url: `${origin}${media(lowId)}`, width: 4, height: 5 });
    }
  });

  await t.test('all tested content fits the viewport', () => assert.deepEqual(findings, []));
  assert.deepEqual(fixture.unexpected, []);
});
