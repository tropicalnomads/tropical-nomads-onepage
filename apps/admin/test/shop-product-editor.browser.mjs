import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { sessionCookieName } from 'tropical-nomads-account';
import { attachVerifiedSignIn, languageStorageKey } from 'tropical-nomads-shared';
import { readShopProductDraft } from '../../api/src/shop-products.ts';
import { apiPort, origin, sessions } from './shop-workspace.fixture.mjs';

// Use the loopback production build/start configuration in shop-workspace.browser.mjs.
// NODE_PATH may point to an external Playwright install with WebKit available.
// Match SHOP_QA_API_PORT and SHOP_QA_APP_PORT if using alternate ports.
// node --test apps/admin/test/shop-product-editor.browser.mjs
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const id = 'fixture-shirt';
const title = 'InternationalTropicalNomadsAnniversaryEdition'.repeat(2).slice(0, 80);
const description = `**Fixture**\n\n${'LongUnbrokenProductDetails'.repeat(32)}`;
const submittedDescription = description.replaceAll('\n', '\r\n');
const stock = { P: 1, M: 2, G: 0, GG: 999, '2XL': 5 };
const product = {
  id, name: title, description: { en: description, pt: 'Existing Portuguese description' },
  image: `/shop/media/${id}`, imageAlt: title, amount: 49.95, currency: 'EUR', hidden: true,
  stock: Object.entries(stock).map(([code, count]) => ({ code, count })),
};
const en = {
  title: 'Title', description: 'Description', amount: 'Price (EUR)', visibility: 'Shop visibility',
  new: 'Add product', edit: 'Edit product', empty: 'No image yet', upload: 'Upload image',
  replace: 'Replace image', remove: 'Remove image', crop: 'Crop product image', use: 'Use this photo', zoom: 'Zoom',
  imageError: /Choose a JPEG/, productImage: 'Product image', review: 'Review product', check: 'Check before saving',
  editAgain: 'Back to edit', save: 'Save changes', saving: 'Saving…', created: 'Product created',
  saved: 'Changes saved', continue: 'Continue editing', retry: /wasn’t saved/, bold: 'Bold',
  delete: 'Delete product', confirm: 'Yes, delete product', deleting: 'Deleting…', deleteError: /could not be deleted/,
  cancel: 'Cancel', missing: 'Product not found', backShop: 'Back to shop',
};
const pt = {
  title: 'Título', description: 'Descrição', amount: 'Preço (EUR)', visibility: 'Visibilidade na loja',
  new: 'Adicionar produto', edit: 'Editar produto', empty: 'Ainda sem imagem', upload: 'Enviar imagem',
  replace: 'Trocar imagem', remove: 'Remover imagem', crop: 'Recortar imagem do produto', use: 'Usar esta foto', zoom: 'Zoom',
  imageError: /Escolha uma imagem JPEG/, productImage: 'Imagem do produto', review: 'Revisar produto', check: 'Confira antes de salvar',
  editAgain: 'Voltar para editar', save: 'Salvar alterações', saving: 'Salvando…', created: 'Produto criado',
  saved: 'Alterações salvas', continue: 'Continuar editando', retry: /não foi salvo/, bold: 'Negrito',
  delete: 'Excluir produto', confirm: 'Sim, excluir produto', deleting: 'Excluindo…', deleteError: /Não foi possível excluir/,
  cancel: 'Cancelar', missing: 'Produto não encontrado', backShop: 'Voltar à loja',
};

function profile(role) {
  const parsed = attachVerifiedSignIn([], {
    sub: role, provider: 'cognito', providerSubject: role, email: `${role}@example.test`,
    emailVerified: true, username: role, givenName: 'Fixture', familyName: role,
  }, '2026-01-01T10:00:00Z');
  assert.ok(parsed.ok);
  return { ...parsed.value.profile, role };
}

async function fixture() {
  const profiles = new Map(['admin', 'designer', 'door', 'user'].map((role) => [role, profile(role)]));
  const writes = [];
  const savedDrafts = [];
  let gate;
  const server = createServer(async (request, response) => {
    const json = (body, status = 200) =>
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const reply = (result) => json({ ok: true, result });
    if (request.method !== 'POST' || request.url !== '/private') return json({}, 404);
    try {
      const cookie = request.headers.cookie?.split('; ').find((part) => part.startsWith(`${sessionCookieName}=`));
      const role = sessions.readSessionSub(cookie && decodeURIComponent(cookie.slice(sessionCookieName.length + 1)));
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const { action, input } = sessions.openPayload(JSON.parse(Buffer.concat(chunks).toString()).token);
      if (action === 'session-profile') return reply(profiles.get(role));
      if (role !== 'admin') return json({ error: 'request was not accepted' }, 403);
      if (action === 'admin-shop-product') return reply(input.id === id ? product : null);
      if (action === 'admin-shop-products') return reply([]);
      if (action === 'admin-shop-orders') return reply([]);
      if (action !== 'save-shop-product' && action !== 'delete-shop-product') return json({}, 404);
      writes.push({ action, input });
      const draft = action === 'save-shop-product' ? readShopProductDraft(input) : undefined;
      if (gate?.action === action) {
        const failed = gate;
        gate = undefined;
        failed.arrive();
        await failed.wait;
        return json({}, 422);
      }
      if (draft) savedDrafts.push(draft);
      return reply({ id: input.id ?? 'new-fixture-shirt' });
    } catch (issue) {
      return json({ ok: false, error: issue instanceof Error ? issue.message : 'request failed' }, 400);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(apiPort, '127.0.0.1', resolve);
  });
  return {
    writes, savedDrafts,
    close: () => server.close(),
    failAfterHold(action) {
      assert.equal(gate, undefined);
      const { promise: arrived, resolve: arrive } = Promise.withResolvers();
      const { promise: wait, resolve: release } = Promise.withResolvers();
      gate = { action, arrive, wait };
      return { arrived, release };
    },
  };
}

async function open(browser, png, width, language, role = 'admin') {
  const device = devices[width === 320 ? 'iPhone 13' : 'Desktop Safari'];
  const viewport = { width, height: width === 320 ? 568 : 900 };
  const context = await browser.newContext({ ...device, viewport, screen: viewport, deviceScaleFactor: 1, locale: language, serviceWorkers: 'block' });
  await context.addInitScript(({ language, key }) => {
    localStorage.setItem(key, language);
  }, { language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    // Intercept the canonical URL before Next can proxy it to the public site.
    if (url.pathname.startsWith('/shop/media/')) {
      return url.pathname === product.image
        ? route.fulfill({ contentType: 'image/png', body: png })
        : route.fulfill({ status: 404 });
    }
    return route.continue();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  return context;
}

async function gotoReady(page, path, heading, editable = true) {
  await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  await page.getByRole('heading', { name: heading, exact: true }).waitFor();
  if (editable) {
    // Verify the visible form is interactive before simulating user input. An
    // SSR language that already matches the device need not mutate <html>.
    const visibility = page.getByRole('switch');
    const initial = await visibility.getAttribute('aria-checked');
    try {
      await page.waitForFunction((initial) => {
        const toggle = document.querySelector('main [role="switch"]');
        if (!toggle) return false;
        if (toggle.getAttribute('aria-checked') !== initial) return true;
        toggle.click();
        return false;
      }, initial, { polling: 250, timeout: 60_000 });
    } finally {
      if (await visibility.getAttribute('aria-checked') !== initial) {
        await visibility.evaluate((button) => button.click());
      }
    }
    await page.locator(`main [role="switch"][aria-checked="${initial}"]`).waitFor();
  }
  await page.evaluate(() => document.fonts.ready);
}

async function fits(scope) {
  const overflow = await scope.evaluate((root) => {
    const width = document.documentElement.clientWidth;
    const errors = [];
    if (document.documentElement.scrollWidth > width) errors.push('document');
    const horizontalOverflow = (rect) => rect.width > 0 && (rect.left < -1 || rect.right > width + 1);
    for (const element of root.querySelectorAll('button, input, textarea, a, img')) {
      if (!element.closest('.sr-only') && horizontalOverflow(element.getBoundingClientRect())) {
        errors.push(element.getAttribute('aria-label') || element.textContent.trim() || element.tagName);
      }
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('.sr-only, script, style, svg')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some(horizontalOverflow)) errors.push(node.textContent.trim().slice(0, 80));
    }
    return errors;
  });
  assert.deepEqual(overflow, []);
}

async function target(locator, inViewportY = false) {
  const { width, height, x, y } = await locator.boundingBox() ?? {};
  const viewport = locator.page().viewportSize();
  assert.ok(width >= 43.5 && height >= 43.5 && x >= -1 && x + width <= viewport.width + 1,
    `Expected 44px touch target for ${await locator.innerText()} (${JSON.stringify({ width, height, x, y })})`);
  if (inViewportY) assert.ok(y >= 0 && y + height <= viewport.height, `Action should be in view: ${y}, ${height}`);
}

async function focused(locator) {
  assert.ok(await locator.evaluate((element) => document.activeElement === element));
}

test('admin shop editor with in-memory writes and WebKit', async (t) => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const imagePage = await browser.newPage();
  const png = Buffer.from(await imagePage.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#008080';
    ctx.fillRect(0, 0, 240, 300);
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(60, 75, 120, 150);
    return canvas.toDataURL('image/png').split(',')[1];
  }), 'base64');
  await imagePage.close();
  const api = await fixture();
  t.after(() => api.close());
  const imageFile = { name: 'fixture.png', mimeType: 'image/png', buffer: png };

  for (const [language, text, validAmount] of [['en', en, '53.25'], ['pt', pt, '53']]) {
    await t.test(`320px ${language}: new, crop, price rejection and create confirmation`, async () => {
      const context = await open(browser, png, 320, language);
      try {
        const page = await context.newPage();
        const main = page.getByRole('main');
        await gotoReady(page, '/admin/shop/new', text.new);
        const firstWrite = api.writes.length;
        const firstSave = api.savedDrafts.length;
        const review = main.getByRole('button', { name: text.review });
        const upload = main.getByRole('button', { name: text.upload });
        const file = main.locator('input[type=file]');
        await main.getByText(text.empty).waitFor();
        assert.equal(await main.getByRole('button', { name: text.delete }).count(), 0);
        await fits(main);
        await target(upload);
        await target(review, true);
        await review.tap();
        assert.equal(await page.locator('dialog[open]').count(), 0);
        await focused(main.getByRole('textbox', { name: text.title }));
        await file.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
        await main.getByRole('alert').filter({ hasText: text.imageError }).waitFor();

        await file.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not a PNG') });
        const crop = page.getByRole('dialog', { name: text.crop });
        await crop.getByRole('alert').filter({ hasText: text.imageError }).waitFor();
        assert.ok(await crop.getByRole('button', { name: text.use }).isDisabled());
        await crop.getByRole('button', { name: text.cancel }).tap();
        await focused(upload);

        await file.setInputFiles(imageFile);
        const use = crop.getByRole('button', { name: text.use });
        await crop.getByRole('heading').waitFor();
        await focused(crop.getByRole('heading'));
        const zoom = crop.getByRole('slider', { name: new RegExp(text.zoom) });
        await target(zoom);
        await zoom.press('ArrowRight');
        assert.notEqual(await zoom.inputValue(), '1');
        await fits(crop);
        await target(use, true);
        await use.tap();
        await crop.waitFor({ state: 'hidden' });
        const preview = main.getByRole('img', { name: text.productImage });
        await preview.waitFor();
        await preview.evaluate((image) => image.decode());
        assert.deepEqual(await preview.evaluate(({ naturalWidth, naturalHeight }) => [naturalWidth, naturalHeight]), [1000, 1250]);
        await focused(main.getByRole('button', { name: text.replace }));

        await main.getByRole('textbox', { name: text.title }).fill(title);
        const desc = main.getByRole('textbox', { name: text.description });
        await desc.fill('Nomad');
        await desc.selectText();
        const bold = main.getByRole('button', { name: text.bold, exact: true });
        await target(bold);
        await bold.tap();
        assert.equal(await desc.inputValue(), '**Nomad**');
        await desc.fill(description);
        const amount = main.getByRole('textbox', { name: text.amount });
        await amount.fill('53,25');
        await main.getByRole('switch', { name: text.visibility }).press('Space');
        await fits(main);
        await review.tap();
        const check = page.getByRole('dialog', { name: text.check });
        await check.waitFor();
        await focused(check.getByRole('heading', { name: text.check }));
        assert.equal(api.writes.length, firstWrite);
        await fits(check);
        await target(check.getByRole('button', { name: text.editAgain }), true);
        await page.keyboard.press('Escape');
        await check.waitFor({ state: 'hidden' });
        await focused(review);
        await review.tap();
        const save = check.getByRole('button', { name: text.save });
        await save.tap();
        await check.getByRole('alert').filter({ hasText: text.retry }).waitFor();
        assert.deepEqual(api.writes.slice(firstWrite).map(({ action, input }) => [action, input.amount]), [
          ['save-shop-product', '53,25'],
        ]);
        assert.equal(api.savedDrafts.length, firstSave);

        await check.getByRole('button', { name: text.editAgain }).tap();
        await check.waitFor({ state: 'hidden' });
        assert.equal(await amount.inputValue(), '53,25');
        await amount.fill(validAmount);
        await review.tap();
        await save.tap();
        const success = page.getByRole('dialog', { name: text.created });
        await success.waitFor();
        await fits(success);
        assert.equal(api.writes.length, firstWrite + 2);
        const { action, input } = api.writes[firstWrite + 1];
        assert.equal(action, 'save-shop-product');
        assert.deepEqual({ ...input, imageBase64: Boolean(input.imageBase64) }, {
          name: title, description: submittedDescription, amount: validAmount, stock: { P: 0, M: 0, G: 0, GG: 0, '2XL': 0 },
          imageAction: 'keep', hidden: true, imageBase64: true,
        });
        assert.deepEqual(api.savedDrafts.slice(firstSave).map((draft) => draft.amount), [Number(validAmount)]);
        await gotoReady(page, '/admin/shop/unknown-shirt', text.missing, false);
        const back = main.getByRole('link', { name: text.backShop });
        assert.equal(await back.getAttribute('href'), '/admin/shops');
        await target(back);
      } finally {
        await context.close();
      }
    });
  }

  for (const [width, language, text] of [[320, 'pt', pt], [1280, 'en', en]]) {
    await t.test(`${width}px ${language}: edit, image removal, save and delete pending/error`, async () => {
      const context = await open(browser, png, width, language);
      try {
        const page = await context.newPage();
        const main = page.getByRole('main');
        await gotoReady(page, `/admin/shop/${id}`, text.edit);
        const firstWrite = api.writes.length;
        const image = main.getByRole('img', { name: text.productImage });
        await image.evaluate((img) => img.decode());
        assert.deepEqual(await image.evaluate(({ naturalWidth, naturalHeight }) => [naturalWidth, naturalHeight]), [240, 300]);
        assert.equal(await main.getByRole('textbox', { name: text.title }).inputValue(), title);
        assert.equal(await main.getByRole('textbox', { name: text.description }).inputValue(), description);
        assert.equal(await main.getByRole('textbox', { name: text.amount }).inputValue(), '49.95');
        assert.equal(await main.getByRole('switch', { name: text.visibility }).getAttribute('aria-checked'), 'false');
        for (const [size, count] of Object.entries(stock)) {
          const field = main.locator(`input[name="stock-${size}"]`);
          assert.equal(await field.inputValue(), String(count));
          await target(field);
        }
        if (width > 320) {
          const [photo, name] = await Promise.all([image.boundingBox(), main.getByRole('textbox', { name: text.title }).boundingBox()]);
          assert.ok(photo.x + photo.width < name.x, 'Desktop photo is beside the details');
        }
        await fits(main);
        const file = main.locator('input[type=file]');
        await file.setInputFiles(imageFile);
        const crop = page.getByRole('dialog', { name: text.crop });
        await crop.waitFor();
        await page.keyboard.press('Escape');
        await crop.waitFor({ state: 'hidden' });
        assert.equal(await image.getAttribute('src'), product.image);
        await focused(main.getByRole('button', { name: text.replace }));
        const review = main.getByRole('button', { name: text.review });
        await review.click();
        const check = page.getByRole('dialog', { name: text.check });
        const save = check.getByRole('button', { name: new RegExp(text.save) });
        const saving = api.failAfterHold('save-shop-product');
        try {
          await save.click();
          await saving.arrived;
          await check.getByRole('status').filter({ hasText: text.saving }).waitFor();
          assert.ok(await save.isDisabled());
          await page.keyboard.press('Escape');
          assert.ok(await check.isVisible());
          await fits(check);
        } finally {
          saving.release();
        }
        await check.getByRole('alert').filter({ hasText: text.retry }).waitFor();
        assert.equal(api.writes.length, firstWrite + 1);
        const existingDetails = { id, name: title, description: submittedDescription, amount: '49.95', stock, hidden: true };
        assert.deepEqual(api.writes[firstWrite].input, { ...existingDetails, imageAction: 'keep' });
        await target(save, true);
        await check.getByRole('button', { name: text.editAgain }).click();
        await focused(review);
        await main.getByRole('button', { name: text.remove }).click();
        await focused(main.getByRole('button', { name: text.upload }));
        await review.click();
        await check.getByText(text.empty).waitFor();
        await save.click();
        const success = page.getByRole('dialog', { name: text.saved });
        await success.waitFor();
        await success.getByRole('button', { name: text.continue }).click();
        await focused(review);
        assert.deepEqual(api.writes[firstWrite + 1].input, { ...existingDetails, imageAction: 'remove' });

        const deleteButton = main.getByRole('button', { name: text.delete });
        await deleteButton.click();
        const deletion = page.getByRole('dialog', { name: text.delete });
        const cancel = deletion.getByRole('button', { name: text.cancel });
        await focused(cancel);
        await fits(deletion);
        await cancel.click();
        await focused(deleteButton);
        assert.equal(api.writes.length, firstWrite + 2);
        await deleteButton.click();
        const confirm = deletion.getByRole('button', { name: new RegExp(text.confirm) });
        const deleting = api.failAfterHold('delete-shop-product');
        try {
          await confirm.click();
          await deleting.arrived;
          await deletion.getByRole('status').filter({ hasText: text.deleting }).waitFor();
          assert.ok(await confirm.isDisabled());
          await page.keyboard.press('Escape');
          assert.ok(await deletion.isVisible());
          await fits(deletion);
        } finally {
          deleting.release();
        }
        await deletion.getByRole('alert').filter({ hasText: text.deleteError }).waitFor();
        await target(confirm, true);
        await confirm.click();
        await page.waitForURL(`${origin}/admin/shops`, { waitUntil: 'commit', timeout: 90_000 });
        assert.deepEqual(api.writes.slice(firstWrite + 2), [
          { action: 'delete-shop-product', input: { id } },
          { action: 'delete-shop-product', input: { id } },
        ]);
      } finally {
        await context.close();
      }
    });
  }

  await t.test('both routes deny signed-out and restricted roles', async () => {
    const before = api.writes.length;
    for (const [role, destination] of [[null, '/account/sign-in'], ['user', '/'], ['door', '/'], ['designer', null]]) {
      const context = await open(browser, png, 320, 'en', role);
      try {
        const page = await context.newPage();
        for (const path of ['/admin/shop/new', `/admin/shop/${id}`]) {
          await page.goto(`${origin}${path}`, { waitUntil: 'commit', timeout: 90_000 });
          // A streamed redirect can finish after the editor response commits.
          await page.waitForURL(`${origin}${destination ?? path}`, { waitUntil: 'domcontentloaded' });
          if (!destination) await page.getByRole('heading', { name: 'Events are closed', exact: true }).waitFor();
          assert.equal(await page.getByRole('button', { name: en.review }).count(), 0);
        }
      } finally {
        await context.close();
      }
    }
    assert.equal(api.writes.length, before);
  });
});
