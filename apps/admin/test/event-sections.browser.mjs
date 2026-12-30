import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { sessionCookieName } from 'tropical-nomads-account';
import { languageStorageKey } from 'tropical-nomads-shared';
import { eventParts } from '../src/event-parts.ts';
import { base, emptyBase, looseBase, origin, promotedBase, sessions, startFixture, tickets, title } from './event-sections.fixture.mjs';

// From the repo root, set API_BASE_URL=http://127.0.0.1:4981 and
// ACCOUNT_SESSION_SECRET=synthetic-admin-events-overview-test-key for build and start:
// pnpm --filter tropical-nomads-admin build
// pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4982
// NODE_PATH may point to an external Playwright install with WebKit available.
// node --test apps/admin/test/event-sections.browser.mjs
// EVENT_SECTIONS_SCREENSHOT optionally saves the verified phone-width PNG.
// EVENT_HEADER_SCREENSHOT optionally saves the Portuguese 320px Lists header PNG.
const { devices, webkit } = createRequire(import.meta.url)('playwright');

const copy = {
  en: {
    menu: 'Event sections',
    back: 'Events overview', workspace: 'Workspace navigation',
    links: ['Dashboard', 'Details', 'Lineup', 'Social', 'Offers', 'Sales', 'Lists', 'Door', 'Costs', 'Balances', 'Tasks', 'Logistics'],
    headings: ['At a glance', 'Event details', 'Stage timelines', 'Campaign posts', 'Offers and availability', 'Participant roster', 'Guest lists', 'Door staff & check-in', 'Event expenses', 'Balances & transfers', 'Production tasks', 'Artist logistics'],
    start: 'Start time', end: 'End time', lineup: 'Open Lineup', edit: 'Edit set', cancel: 'Cancel',
    addStage: 'Add stage', noSets: 'No sets scheduled yet.', close: 'Edit closing time', clear: 'Clear override',
    closing: 'Uses event closing time', rename: 'Rename stage', save: 'Save', addSet: 'Add set',
    b2b: 'B2B set', remove: 'Remove set', booking: 'Booking', saveBooking: 'Save booking',
    savedBooking: 'Booking saved.', failed: /data changed|could not/i, checkIn: 'Open check-in desk',
    taskEmpty: 'No tasks yet.', costAdd: 'Add expense', expenseSearch: 'Search expenses',
    socialSettings: 'Campaign settings', addPost: 'Add post', addArrangement: 'Add arrangement',
  },
  pt: {
    menu: 'Seções do evento',
    back: 'Visão geral de eventos', workspace: 'Navegação da área',
    links: ['Painel', 'Detalhes', 'Lineup', 'Social', 'Ofertas', 'Vendas', 'Listas', 'Portaria', 'Custos', 'Balanços', 'Tarefas', 'Logística'],
    headings: ['Visão geral', 'Detalhes do evento', 'Horários por palco', 'Posts da campanha', 'Ofertas e disponibilidade', 'Lista de participantes', 'Listas', 'Equipe da porta e check-in', 'Despesas do evento', 'Saldos e transferências', 'Tarefas de produção', 'Logística dos artistas'],
    start: 'Hora de início', end: 'Hora de fim', lineup: 'Abrir Lineup', edit: 'Editar set', cancel: 'Cancelar',
    addStage: 'Adicionar palco', noSets: 'Ainda não há sets agendados.', close: 'Editar encerramento', clear: 'Limpar hora do palco',
    savedBooking: 'Reserva salva.', failed: /dados mudaram|não foi possível/i, checkIn: 'Abrir mesa de check-in',
    taskEmpty: 'Ainda não há tarefas.', costAdd: 'Adicionar despesa', expenseSearch: 'Pesquisar despesas',
    socialSettings: 'Definições da campanha', addPost: 'Adicionar post', addArrangement: 'Adicionar logística',
  },
};

async function openPage(browser, width, language, role = 'admin', standalone = false) {
  const phone = width < 768;
  const viewport = { width, height: width === 320 ? 568 : phone ? 844 : 900 };
  const context = await browser.newContext({
    ...devices[phone ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language, serviceWorkers: 'block',
  });
  await context.addInitScript(({ language, key, standalone }) => {
    Object.defineProperty(navigator, 'standalone', { value: standalone });
    localStorage.setItem(key, language);
    // LanguageProvider applies this attribute in its first client effect.
    // A rendered form alone isn't ready for WebKit input and pointer events.
    const observer = new MutationObserver((records) => {
      if (!records.some(({ target }) => target === document.documentElement && target.lang === language)) return;
      document.documentElement.dataset.fixtureHydrated = '';
      observer.disconnect();
    });
    observer.observe(document, { subtree: true, attributeFilter: ['lang'] });
  }, { language, key: languageStorageKey, standalone });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const proxy = /^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/.test(url.pathname);
    return url.origin === origin && !proxy ? route.continue() : route.abort();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(6_000);
  return { context, page, main: page.getByRole('main') };
}

async function gotoReady(page, path) {
  await page.goto(`${origin}${path}`);
  await page.locator('html[data-fixture-hydrated]').waitFor({ state: 'attached' });
}

function summary(scope, name) {
  return scope.locator('summary').filter({ hasText: name }).first();
}

function intent(scope, name) {
  return scope.locator('form').filter({ has: scope.page().locator(`input[name="intent"][value="${name}"]`) });
}

async function target(locator, width = 320) {
  await locator.waitFor();
  const rect = await locator.evaluate((element) => element.getBoundingClientRect().toJSON());
  assert.ok(rect && rect.width >= 44 && rect.height >= 44 && rect.x >= -1 && rect.x + rect.width <= width + 1,
    `Expected an on-screen 44px target for ${await locator.innerText()} (${JSON.stringify(rect)})`);
}

async function fits(scope, width) {
  const overflow = await scope.evaluate((root, width) => {
    const messages = [];
    const clippedForScreenReaders = '.sr-only, [class~="max-md:sr-only"], [class~="max-sm:sr-only"]';
    if (document.documentElement.scrollWidth > width) messages.push(`page width ${document.documentElement.scrollWidth}`);
    for (const element of root.querySelectorAll('button, input, select, textarea, summary, table')) {
      if (element.closest(clippedForScreenReaders)) continue;
      const { width: w, left, right } = element.getBoundingClientRect();
      if (w && element.getClientRects().length && (left < -1 || right > width + 1)) {
        messages.push(`${element.tagName}: ${element.getAttribute('aria-label') || element.name || element.textContent.trim().slice(0, 60)}`);
      }
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest(`${clippedForScreenReaders}, script, style, select, svg`)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some((rect) => rect.width > 0 && (rect.left < -1 || rect.right > width + 1))) {
        messages.push(node.textContent.trim().slice(0, 100));
      }
    }
    return messages;
  }, width);
  assert.deepEqual(overflow, [], 'Visible content must fit without horizontal scrolling');
}

function eventMenu(page, text) {
  const header = page.getByRole('banner');
  return {
    menu: header.locator('summary:visible').filter({ hasText: /^Menu$/ }),
    nav: header.getByRole('navigation', { name: text.menu, exact: true }),
  };
}

async function selectPart(page, text, part, path = base) {
  const { menu, nav } = eventMenu(page, text);
  await menu.click();
  const link = nav.getByRole('link', { name: text.links[eventParts.indexOf(part)], exact: true });
  await target(link, page.viewportSize().width);
  await link.click();
  await page.waitForURL(`${origin}${path}?part=${part}`);
  await nav.waitFor({ state: 'hidden' });
  assert.equal(await menu.evaluate((node) => node.closest('details').open), false);
}

test('individual event sections in production WebKit', async (t) => {
  const fixture = await startFixture();
  t.after(() => fixture.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const language of ['en', 'pt']) {
    const text = copy[language];
    for (const [index, part] of eventParts.entries()) {
      await t.test(`320px ${language}: ${part}, populated and empty`, async () => {
        const { context, page, main } = await openPage(browser, 320, language, 'admin', language === 'pt');
        const marker = main.getByRole('heading', { name: text.headings[index], exact: true }).first();
        try {
          await gotoReady(page, `${base}?part=${part}`);
          await marker.waitFor();
          await page.evaluate(() => document.fonts.ready);
          await fits(main, 320);
          const { menu, nav } = eventMenu(page, text);
          const back = main.getByRole('link', { name: text.back, exact: true });
          await target(back);
          await target(menu);
          assert.equal(await main.locator('summary').filter({ hasText: text.menu }).count(), 0);
          assert.equal(await main.getByRole('navigation', { name: text.menu }).count(), 0);
          assert.equal(await nav.isVisible(), false);
          if (part === 'lists' && language === 'pt' && process.env.EVENT_HEADER_SCREENSHOT) {
            await page.screenshot({ path: process.env.EVENT_HEADER_SCREENSHOT, animations: 'disabled' });
          }
          await menu.press('Enter');
          await nav.waitFor();
          assert.deepEqual(await nav.getByRole('link').allTextContents(), text.links);
          await fits(page.getByRole('banner'), 320);
          const current = nav.locator('[aria-current=page]');
          assert.equal(await current.getAttribute('href'), `${base}?part=${part}`);
          await target(current);
          await current.press('Escape');
          await nav.waitFor({ state: 'hidden' });
          assert.ok(await menu.evaluate((element) => document.activeElement === element));

          if (part === 'lineup') {
            const editor = summary(main, text.edit);
            await target(editor);
            await editor.tap();
            const time = main.locator('input[name=startsAt]:visible').first();
            await target(time);
            await fits(main, 320);
            if (language === 'pt') {
              const edit = intent(main, 'save-slot').filter({ has: page.locator('input[name=startsAt]:visible') });
              const save = edit.locator('button[type=submit]');
              const gate = fixture.hold('save-slot');
              fixture.failNext('save-slot');
              try {
                await time.fill('22:15');
                await save.tap();
                await edit.getByRole('status').filter({ hasText: 'A processar…' }).waitFor();
                await gate.arrived;
                assert.ok(await save.isDisabled());
                await fits(main, 320);
              } finally {
                gate.release();
              }
              await edit.getByRole('alert').filter({ hasText: text.failed }).waitFor();
              assert.equal(await time.inputValue(), '22:15');
              await fits(main, 320);
            }
            await main.getByRole('button', { name: text.cancel, exact: true }).click();
            assert.ok(await editor.evaluate((element) => document.activeElement === element));
            const closing = summary(main, text.close);
            await target(closing);
            await closing.tap();
            await target(main.getByRole('button', { name: text.clear, exact: true }));
            await fits(main, 320);
            await closing.press('Escape');
            await main.getByText(text.noSets, { exact: true }).waitFor();
          } else if (part === 'details') {
            await target(main.getByLabel(text.start, { exact: true }));
            await target(main.getByLabel(text.end, { exact: true }));
            await target(main.getByRole('link', { name: text.lineup, exact: true }));
          } else if (part === 'social') {
            await target(summary(main, text.socialSettings));
            await summary(main, text.socialSettings).click();
            await target(summary(main, text.addPost));
            await summary(main, text.addPost).click();
            await fits(main, 320);
          } else if (part === 'costs') {
            const add = main.getByRole('button', { name: text.costAdd, exact: true });
            await target(add);
            await add.click();
            const dialog = page.getByRole('dialog', { name: text.costAdd });
            await dialog.waitFor();
            await fits(dialog, 320);
            await page.keyboard.press('Escape');
            await dialog.waitFor({ state: 'hidden' });
            assert.ok(await add.evaluate((element) => document.activeElement === element));
            await target(main.getByRole('searchbox', { name: text.expenseSearch }));
          } else if (part === 'door') {
            const checkIn = main.getByRole('link', { name: text.checkIn, exact: true });
            await target(checkIn);
            assert.equal(await checkIn.getAttribute('href'), `/check-in?event=${base.split('/').at(-1)}`);
          } else if (part === 'logistics') {
            const add = main.getByRole('button', { name: text.addArrangement, exact: true });
            await target(add);
            await add.click();
            const dialog = page.getByRole('dialog', { name: text.addArrangement });
            await dialog.waitFor();
            await fits(dialog, 320);
            await page.keyboard.press('Escape');
            await dialog.waitFor({ state: 'hidden' });
          }

          await gotoReady(page, `${emptyBase}?part=${part}`);
          await marker.waitFor();
          await fits(main, 320);
          if (part === 'lineup') await target(summary(main, text.addStage));
          if (part === 'tasks') await main.getByText(text.taskEmpty, { exact: true }).waitFor();
          if (part === 'door') assert.equal(await main.getByRole('link', { name: text.checkIn, exact: true }).count(), 0);
        } finally {
          await context.close();
        }
      });
    }
  }

  await t.test('menu navigation, promoted details, and production-only routes', async () => {
    const text = copy.en;
    const { context, page, main } = await openPage(browser, 320, 'en');
    try {
      await gotoReady(page, `${base}?part=lineup`);
      await selectPart(page, text, 'lists');
      await main.getByRole('heading', { name: 'Guest lists' }).waitFor();
      await selectPart(page, text, 'sales');
      await selectPart(page, text, 'dashboard');
      await page.goto(`${origin}${promotedBase}?part=lineup`);
      await page.waitForURL(`${origin}${promotedBase}?part=details`);
      const { menu, nav } = eventMenu(page, text);
      await menu.click();
      await nav.waitFor();
      assert.deepEqual(await nav.getByRole('link').allTextContents(), ['Details']);
      await fits(main, 320);

      const listed = ['dashboard', 'lineup', 'social', 'costs', 'balances', 'tasks', 'logistics'];
      for (const part of [...listed, 'sales']) {
        await page.goto(`${origin}${looseBase}?part=${part}`);
        const heading = part === 'social' ? 'Social' : part === 'sales' ? 'What needs to sell at the door?' : text.headings[eventParts.indexOf(part)];
        await main.getByRole('heading', { name: heading, exact: true }).waitFor();
        await fits(main, 320);
        if (part === 'dashboard') {
          await menu.click();
          await nav.waitFor();
          const links = nav.getByRole('link');
          assert.deepEqual(await links.allTextContents(), listed.map((part) => text.links[eventParts.indexOf(part)]));
        }
      }
    } finally {
      await context.close();
    }
  });

  await t.test('320px Portuguese: Lists and workspace links through the same scrollable Menu', async () => {
    const text = copy.pt;
    const { context, page, main } = await openPage(browser, 320, 'pt');
    try {
      await gotoReady(page, `${base}?part=details`);
      await selectPart(page, text, 'lists');
      await main.getByRole('heading', { name: 'Listas', exact: true }).waitFor();
      const { menu, nav } = eventMenu(page, text);
      await menu.click();
      await nav.waitFor();
      const workspace = page.getByRole('banner').getByRole('navigation', { name: text.workspace });
      const catalog = workspace.getByRole('link', { name: 'Catálogo de eventos', exact: true });
      await catalog.scrollIntoViewIfNeeded();
      assert.equal(await catalog.evaluate((link) => {
        const { top, bottom } = link.getBoundingClientRect();
        return top >= 0 && bottom <= window.innerHeight;
      }), true);
      await catalog.click();
      await page.waitForURL(`${origin}/admin/events`);
      await menu.click();
      await workspace.waitFor();
      assert.equal(await nav.count(), 0);
    } finally {
      await context.close();
    }
  });

  await t.test('390px Lineup touch edits, pending lock, rejection, order and booking', { timeout: 75_000 }, async () => {
    const text = copy.en;
    const { context, page, main } = await openPage(browser, 390, 'en');
    try {
      await gotoReady(page, `${base}?part=lineup`);
      const stage = main.locator('#lineup-stage-0');
      const rows = stage.locator('[data-slot-id]');
      await rows.first().waitFor();
      const before = await rows.evaluateAll((elements) => elements.map((row) => row.dataset.slotId));
      assert.ok(before.length >= 3);
      const firstRow = rows.filter({ has: page.getByRole('link', { name: /^Lanterns\b/ }) });
      await target(summary(firstRow, text.edit), 390);
      await summary(firstRow, text.edit).tap();
      const edit = intent(firstRow, 'save-slot');
      await edit.locator('[name=startsAt]').fill('21:15');
      await edit.getByRole('checkbox', { name: text.b2b }).check();
      await edit.locator('[name=b2bArtist]').fill('Night Atlas');
      await fits(main, 390);
      const screenshot = process.env.EVENT_SECTIONS_SCREENSHOT;
      if (screenshot) {
        // Keep the stage name, set and expanded editing controls in the frame.
        await stage.evaluate((element) => window.scrollBy({ top: element.getBoundingClientRect().top - 8, behavior: 'instant' }));
        await page.screenshot({ path: screenshot, animations: 'disabled' });
      }

      fixture.failNext('save-slot', 'conflict');
      await edit.getByRole('button', { name: text.save, exact: true }).tap();
      await edit.getByRole('alert').filter({ hasText: text.failed }).waitFor();
      assert.equal(await edit.locator('[name=startsAt]').inputValue(), '21:15');
      assert.equal(await edit.locator('[name=b2bArtist]').inputValue(), 'Night Atlas');
      await edit.getByRole('button', { name: text.save, exact: true }).tap();
      await firstRow.getByRole('link', { name: 'Night Atlas', exact: true }).waitFor();
      const savedSlot = fixture.readProduction().stages[0].slots.find((slot) => slot.id === before[0]);
      assert.equal(savedSlot?.artistName, 'Lanterns b2b Night Atlas');
      assert.equal(savedSlot?.startsAt, '21:15');
      assert.equal(savedSlot?.kit, true);

      const fixedTimes = fixture.readProduction().stages[0].slots.map(({ startsAt }) => startsAt);
      const handle = firstRow.getByRole('button', { name: /^Drag or use/ });
      const movedTo = async (position) => {
        await page.waitForFunction((id) => document.activeElement?.closest('[data-slot-id]')?.getAttribute('data-slot-id') === id, before[position]);
        assert.equal(await firstRow.getAttribute('data-slot-id'), before[position]);
        assert.equal(await stage.locator('li[data-slot-id] details[open]').count(), 0);
        assert.deepEqual(await rows.evaluateAll((elements) => elements.map((row) => row.dataset.slotId)), before);
        assert.deepEqual(fixture.readProduction().stages[0].slots.map(({ startsAt }) => startsAt), fixedTimes);
      };
      await summary(firstRow, text.edit).tap();
      await handle.press('ArrowDown');
      await movedTo(1);
      await page.keyboard.press('ArrowDown');
      await movedTo(2);
      await page.keyboard.press('ArrowUp');
      await movedTo(1);
      await summary(firstRow, text.edit).tap();
      await firstRow.getByRole('button', { name: /^Up: Lanterns/ }).tap();
      await movedTo(0);

      await main.locator('header').getByRole('button', { name: text.addStage, exact: true }).tap();
      const addStage = intent(main, 'add-stage');
      const addButton = addStage.getByRole('button', { name: text.addStage, exact: true });
      await addStage.locator('[name=name]').fill('Forest room');
      const gate = fixture.hold('add-stage');
      try {
        await addButton.tap();
        await addStage.getByRole('status').filter({ hasText: /working/i }).waitFor();
        await gate.arrived;
        assert.ok(await addStage.locator('button[type=submit]').isDisabled());
        assert.ok(await addStage.getByRole('button', { name: text.cancel }).isDisabled());
      } finally {
        gate.release();
      }
      const forest = main.locator('section').filter({ has: page.getByRole('heading', { name: 'Forest room', exact: true }) }).last();
      await forest.getByRole('heading', { name: 'Forest room', exact: true }).waitFor();
      await summary(forest, text.rename).tap();
      const rename = intent(forest, 'rename-stage');
      await rename.locator('[name=name]').fill('Forest canopy');
      await rename.getByRole('button', { name: text.save, exact: true }).tap();
      const renamed = main.locator('section').filter({ has: page.getByRole('heading', { name: 'Forest canopy', exact: true }) }).last();
      await renamed.getByText(text.closing, { exact: true }).waitFor();
      await summary(renamed, text.close).tap();
      const closing = intent(renamed, 'set-stage-end').filter({ has: page.locator('input[type=time]') });
      await closing.locator('[name=endsAt]').fill('04:45');
      await closing.getByRole('button', { name: text.save, exact: true }).tap();
      await renamed.getByText('04:45', { exact: true }).waitFor();
      await summary(renamed, text.close).tap();
      const clearTime = renamed.getByRole('button', { name: text.clear, exact: true });
      await target(clearTime, 390);
      const clearGate = fixture.hold('set-stage-end');
      try {
        await clearTime.tap();
        await clearTime.getByRole('status').filter({ hasText: /working/i }).waitFor();
        await clearGate.arrived;
        assert.ok(await closing.getByRole('button', { name: text.save, exact: true }).isDisabled());
        assert.ok(await closing.getByRole('button', { name: text.cancel, exact: true }).isDisabled());
      } finally {
        clearGate.release();
      }
      await renamed.getByText(text.closing, { exact: true }).waitFor();
      assert.deepEqual(fixture.calls.filter((call) => call.input?.command?.type === 'set-stage-end').map((call) => call.input.command.endsAt), ['04:45', '']);
      await summary(renamed, text.addSet).tap();
      const addSet = intent(renamed, 'add-slot');
      await addSet.locator('[name=startsAt]').fill('23:50');
      await addSet.locator('[name=artistName]').fill('Forest guest');
      await addSet.getByRole('button', { name: text.addSet, exact: true }).tap();
      const guest = renamed.locator('[data-slot-id]').filter({ hasText: 'Forest guest' });
      await guest.waitFor();
      await summary(guest, text.edit).tap();
      await guest.getByRole('button', { name: `${text.remove}: Forest guest` }).tap();
      await guest.waitFor({ state: 'detached' });

      await main.getByRole('link', { name: `${text.booking}: Lanterns`, exact: true }).tap();
      const booking = intent(main, 'save-artist-booking');
      await booking.locator('[name=email]').fill('stage@example.invalid');
      await fits(main, 390);
      await booking.getByRole('button', { name: text.saveBooking, exact: true }).tap();
      await main.getByText(text.savedBooking, { exact: true }).waitFor();
      assert.equal(await booking.locator('[name=email]').inputValue(), 'stage@example.invalid');
      await selectPart(page, text, 'lineup');
      await main.getByRole('heading', { name: text.headings[2] }).waitFor();
      await selectPart(page, text, 'lineup');
      assert.equal(fixture.calls.filter((call) => call.input?.command?.type === 'add-stage').length, 1);
    } finally {
      await context.close();
    }
  });

  await t.test('320px ticket, cost, balance, task, logistics and door actions', { timeout: 60_000 }, async () => {
    const { context, page: firstPage } = await openPage(browser, 320, 'en');
    let page = firstPage;
    let main = page.getByRole('main');
    const goto = async (part) => {
      if (page.url() !== 'about:blank') {
        await page.close();
        page = await context.newPage();
        page.setDefaultTimeout(6_000);
        main = page.getByRole('main');
      }
      await gotoReady(page, `${base}?part=${part}`);
    };
    const submit = (form) => form.locator('button[type=submit]:visible').tap();
    const chooseFirst = async (control) => {
      const value = await control.locator('option[value]:not([value=""])').first().getAttribute('value');
      assert.ok(value);
      await control.selectOption(value);
    };
    const commands = (type) => fixture.calls.map((call) => call.input?.command).filter((command) => command?.type === type);
    try {
      await goto('offers');
      const addType = main.getByRole('button', { name: 'Add ticket type', exact: true });
      await target(addType);
      await addType.tap();
      const lastType = main.locator('fieldset').filter({ has: page.getByRole('button', { name: 'Add lote', exact: true }) }).last();
      await lastType.getByRole('button', { name: 'Add lote', exact: true }).tap();
      const lotes = lastType.getByLabel('Lote', { exact: true });
      assert.equal(await lotes.count(), 2);
      await lotes.first().fill('First tier');
      await lotes.last().fill('Second tier');
      await target(lastType.getByRole('button', { name: 'Move up', exact: true }).last());
      await lastType.getByRole('button', { name: 'Move up', exact: true }).last().tap();
      assert.equal(await lotes.first().inputValue(), 'Second tier');
      await fits(main, 320);

      await goto('lists');
      const addList = main.getByRole('button', { name: 'Add list', exact: true });
      await target(addList);
      await addList.tap();
      const listName = main.getByLabel('List name', { exact: true }).last();
      await target(listName);
      await listName.fill('Door guests');
      await fits(main, 320);

      await goto('sales');
      await main.getByRole('heading', { name: 'Participant roster' }).waitFor();
      const roster = main.locator('#sales-roster-title').locator('xpath=..').locator('xpath=..');
      const lookup = roster.getByRole('searchbox', { name: 'Search name, email, or ticket' });
      await target(lookup);
      await lookup.fill('not-a-person-on-the-list');
      await roster.getByText('No one matches this search.').waitFor();
      await lookup.clear();
      const ticketing = intent(main, 'crowd');
      await ticketing.getByRole('radio', { name: 'External ticketing' }).check();
      await ticketing.locator('[name=ticketsSold]').fill('123');
      await ticketing.locator('[name=attendance]').fill('141');
      await submit(ticketing);
      await page.waitForURL(/part=sales.*notice=saved/);
      assert.deepEqual(commands('set-crowd').at(-1), { type: 'set-crowd', ticketing: 'external', ticketsSold: 123, attendance: 141 });

      await goto('costs');
      const addCost = main.getByRole('button', { name: 'Add expense', exact: true });
      await addCost.tap();
      const cost = page.getByRole('dialog', { name: 'Add expense' });
      await cost.locator('[name=description]').fill('Fixture lighting');
      await cost.locator('[name=category]').selectOption('audiovisual');
      await chooseFirst(cost.locator('[name=walletId]'));
      await cost.locator('[name=actual]').fill('27,35');
      await cost.locator('[name=at]').fill('2026-12-29');
      await submit(cost);
      await cost.waitFor({ state: 'hidden' });
      assert.equal(commands('add-line').at(-1)?.line?.actualCents, 2735);
      await main.locator('#expense-records-title').waitFor();
      await main.getByRole('searchbox', { name: 'Search expenses' }).fill('Fixture lighting');
      const expense = main.getByRole('button', { name: /description: Fixture lighting/i });
      await target(expense);
      await expense.tap();
      const description = main.getByRole('textbox', { name: 'Description', exact: true });
      await description.fill('Unsaved cost description');
      await description.press('Escape');
      await expense.waitFor();
      assert.ok(await expense.evaluate((element) => document.activeElement === element));
      const removeCost = main.getByRole('button', { name: 'Remove: Fixture lighting' });
      await removeCost.tap();
      await main.getByRole('button', { name: 'Cancel', exact: true }).tap();
      assert.equal(commands('remove-line').length, 0);

      await goto('balances');
      const transfer = main.getByRole('form', { name: 'Record a transfer' });
      await chooseFirst(transfer.locator('[name=walletId]'));
      const wallets = await transfer.locator('[name=counterWalletId] option[value]:not([value=""])').evaluateAll((options) => options.map((option) => option.value));
      const source = await transfer.locator('[name=walletId]').inputValue();
      const destination = wallets.find((wallet) => wallet !== source);
      assert.ok(destination);
      await transfer.locator('[name=counterWalletId]').selectOption(destination);
      await transfer.locator('[name=actual]').fill('18.76');
      await submit(transfer);
      await main.getByText(/18[.,]76/).first().waitFor();
      const line = commands('add-line').at(-1)?.line;
      assert.equal(line?.kind, 'transfer');
      assert.equal(line.actualCents, 1876);
      assert.equal(line.counterWalletId, destination);

      await goto('tasks');
      const task = intent(main, 'add-task');
      const addTask = summary(main, 'Add task');
      if (await addTask.count()) await addTask.tap();
      await task.locator('[name=title]').fill('Fixture handover');
      await chooseFirst(task.locator('[name=ownerWalletId]'));
      await task.locator('[name=status]').selectOption('to_pay');
      await submit(task);
      const taskCard = main.locator('li, article').filter({ has: page.getByRole('heading', { name: 'Fixture handover', exact: true }) }).last();
      await taskCard.getByRole('heading', { name: 'Fixture handover' }).waitFor();
      await summary(taskCard, 'Record as expense').tap();
      const pay = intent(taskCard, 'launch-task');
      await pay.locator('[name=actual]').fill('32.10');
      await submit(pay);
      await taskCard.getByRole('link', { name: 'Open Costs' }).waitFor();
      assert.equal(commands('launch-task').at(-1)?.actualCents, 3210);

      await goto('logistics');
      await main.locator('header').getByRole('button', { name: 'Add arrangement' }).click();
      const dialog = page.getByRole('dialog', { name: 'Add arrangement' });
      await dialog.waitFor();
      const arrangement = intent(dialog, 'add-logistics');
      await arrangement.locator('[name=artistName]').selectOption('Lanterns');
      await arrangement.locator('[name=detail]').fill('Fixture airport pickup');
      await submit(arrangement);
      await main.getByText('Fixture airport pickup', { exact: true }).first().waitFor();
      assert.equal(commands('add-logistics').at(-1)?.artistName, 'Lanterns');

      await goto('door');
      const takings = intent(main, 'add-line');
      await chooseFirst(takings.locator('[name=walletId]'));
      await takings.locator('[name=channel]').selectOption('sumup');
      await takings.locator('[name=actual]').fill('51.20');
      await submit(takings);
      await page.waitForURL(/part=door.*notice=saved/);
      const receipt = commands('add-line').at(-1)?.line;
      assert.equal(receipt?.kind, 'inflow');
      assert.equal(receipt.actualCents, 5120);
      assert.equal(receipt.channel, 'sumup');

      const email = main.getByLabel('Staff email');
      await email.fill('turnstile@example.test');
      const invite = main.getByRole('button', { name: 'Send invite', exact: true });
      await target(invite);
      fixture.failNext('invite-door');
      await invite.tap();
      await main.getByRole('alert').filter({ hasText: 'The change was not saved.' }).waitFor();
      assert.equal(await email.inputValue(), 'turnstile@example.test');
      await invite.tap();
      const revoke = main.getByRole('button', { name: 'Revoke access: turnstile@example.test' });
      await target(revoke);
      await revoke.tap();
      await revoke.waitFor({ state: 'detached' });
      assert.ok(fixture.readInvites().some((entry) => entry.email === 'turnstile@example.test' && entry.revoked));
      const checkIn = main.getByRole('link', { name: 'Open check-in desk', exact: true });
      await checkIn.tap();
      await page.waitForURL(/\/check-in\?event=/);
      await main.getByRole('heading', { name: title, exact: true }).waitFor();
      await main.getByRole('link', { name: 'Find a person', exact: true }).tap();
      await main.getByRole('searchbox', { name: 'Name, email, or ticket ID' }).fill('Casey');
      const admit = main.getByRole('button', { name: /^Check in: Casey/i });
      await admit.tap();
      await admit.waitFor({ state: 'detached' });
      assert.equal(fixture.readCheckIns().at(-1)?.result, 'accepted');
      assert.equal(fixture.readCheckIns().at(-1)?.ticketId, tickets[1].id);
      assert.equal(fixture.calls.filter((call) => call.action === 'check-in-ticket').length, 1);
    } finally {
      await context.close();
    }
  });

  await t.test('desktop and tablet sidebars, and restricted roles', async () => {
    const text = copy.en;
    const { context, page, main } = await openPage(browser, 1280, 'en');
    try {
      for (const [index, part] of eventParts.entries()) {
        await page.goto(`${origin}${base}?part=${part}`);
        await main.getByRole('heading', { name: text.headings[index], exact: true }).first().waitFor();
        const nav = main.getByRole('navigation', { name: text.menu });
        assert.equal(await nav.locator('[aria-current=page]').innerText(), text.links[index]);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1280);
      }
      await page.setViewportSize({ width: 768, height: 900 });
      const { menu, nav } = eventMenu(page, text);
      await menu.click();
      await page.getByRole('banner').getByRole('navigation', { name: text.workspace }).waitFor();
      assert.equal(await nav.isVisible(), false, 'The tablet Menu still contains only workspace links');
      assert.ok(await main.getByRole('navigation', { name: text.menu }).isVisible(), 'The sidebar starts at 768px');
    } finally {
      await context.close();
    }
    for (const [role, destination] of [[null, '/account/sign-in'], ['user', '/'], ['door', '/'], ['designer', '/social']]) {
      const session = await openPage(browser, 320, 'en', role);
      try {
        await session.page.goto(`${origin}${base}?part=lineup`);
        await session.page.waitForURL(`${origin}${destination}`);
        assert.equal(await session.main.getByRole('heading', { name: text.headings[2] }).count(), 0);
      } finally {
        await session.context.close();
      }
    }
  });

  assert.deepEqual(fixture.unexpected, []);
});
