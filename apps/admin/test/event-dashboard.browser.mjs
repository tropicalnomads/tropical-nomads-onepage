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
// Run `node --test apps/admin/test/event-dashboard.browser.mjs` with Playwright
// WebKit installed (NODE_PATH may point to an external installation).
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4982';
const sessions = createSessionTools(() => 'synthetic-admin-events-overview-test-key');
const base = '/admin/events/dashboard-show';
const title = 'Tropical Sessions — Lanterns, Kinetic & Echo';
const longTitle = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospective';
const venue = 'Northlight Warehouse';
const now = new Date();
const day = now.toISOString().slice(0, 10);
const due = '2027-01-21';
const longTask = 'ConfirmBacklineAndInternationalTravelWithTheProductionTeam';

function fixtureEvent(id, name, publication, details = {}) {
  const dateStart = `${day}T21:00:00.000Z`;
  const production = emptyProduction({
    id: `${id}-production`, title: name, dateStart, city: 'Utrecht', venueName: venue,
    brand: 'tropical-groove', currency: 'EUR', now: now.toISOString(), partyId: id,
  });
  Object.assign(production, details);
  return {
    party: { id, origin: 'admin', publication, revisions: [], event: {
      id, title: name, dateStart, timezone: 'Europe/Lisbon', description: '', offers: [],
      venue: { id: 'fixture-venue', name: venue, city: 'Utrecht' },
    } },
    production,
  };
}

const wallet = { id: 'fixture-wallet', name: 'Fixture crew', kind: 'person' };
const expense = {
  id: 'venue-cost', kind: 'outflow', actualCents: 284_000, forecastCents: 420_500, walletId: wallet.id,
  description: 'Hall rental', at: day, hasInvoice: false, source: 'app',
};
const task = { id: 'crew-pay', title: 'Pay the sound crew', dueOn: due, status: 'to_pay', ownerWalletId: wallet.id, notes: '' };
const show = fixtureEvent('dashboard-show', title, 'published', {
  budgetCents: 400_000, ticketGoal: 400, wallets: [wallet], lines: [expense],
  tasks: [task, { ...task, id: 'check-lighting', title: 'Confirm lighting plan', dueOn: '2027-01-23', status: 'open' }],
  stages: [{ id: 'stage-main', name: 'Main stage', slots: [] }],
});
const stress = fixtureEvent('dashboard-stress', longTitle, 'draft', {
  currency: 'GBP', ticketing: 'external', attendance: 9_876_543, ticketsSold: 1_234_567, ticketGoal: 20_000_000,
  budgetCents: 100_000, wallets: [wallet], tasks: [{ ...task, title: longTask }],
  lines: [{ ...expense, actualCents: 12_345_678_901, forecastCents: 12_345_678_901 }],
});
const orders = [{
  id: 'fixture-order', status: 'confirmed', purpose: 'tickets', currency: 'EUR', amount: 7_490,
  createdAt: now.toISOString(), buyer: 'Fixture buyer', city: 'Utrecht', country: 'NL',
  lines: [{ kind: 'ticket', name: 'Ticket', detail: 'General admission', partyId: show.party.id, quantity: 214 }],
}];
const snapshot = {
  accounts: { profiles: [] }, tickets: [], orders: [], invites: [], guestLists: [],
  checkIns: [{ partyId: show.party.id, result: 'accepted' }], traces: [], parties: [], eventIds: [], titles: [],
};
const mutations = ['unpublish-party', 'delete-party'];

async function startFixture() {
  const calls = [];
  const unexpected = [];
  let gate;
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET') {
      if (req.url === '/ticket-sales') return json({ sales: [{ partyId: show.party.id, offerName: 'General admission', sold: 214 }] });
      if (['/catalog', '/venues', '/artists', '/events', '/events/upcoming', '/events/past', '/partners'].includes(req.url)) {
        return json({ events: [], artists: [], venues: [] });
      }
    } else if (req.method === 'POST' && req.url === '/private') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const role = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
      const { action, input } = sessions.openPayload(JSON.parse(body).token) ?? {};
      if (!role || !['admin', 'user', 'door', 'designer'].includes(role)) return res.writeHead(403).end();
      calls.push({ role, action });
      if (gate?.action === action && role === 'admin') {
        gate.arrive();
        await gate.wait;
      }
      const reply = (result) => json({ ok: true, result });
      if (action === 'session-profile') return reply({ sub: role, role, status: 'active' });
      if (role === 'door' && action === 'snapshot') return reply(snapshot);
      if (role === 'admin') {
        if (action === 'admin-parties') return reply([show.party, stress.party]);
        if (action === 'list-productions') return reply([show.production, stress.production]);
        if (action === 'admin-orders') return reply(orders);
        if (action === 'snapshot') return reply(snapshot);
        if (action === 'accounts') return reply(snapshot.accounts);
        if (action === 'guest-lists') return reply([]);
        if (mutations.includes(action) && input?.id === show.party.id) {
          return json({ ok: false, error: action === 'delete-party' ? 'event has tickets' : 'fixture rejects writes' }, 409);
        }
      }
      if (role === 'designer' && ['list-social', 'list-social-designers', 'read-social-calendar'].includes(action)) return reply([]);
      unexpected.push(`${role}: ${action}`);
      return json({ ok: false, error: 'Unexpected fixture action' }, 405);
    }
    unexpected.push(`${req.method} ${req.url}`);
    return res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4981, '127.0.0.1', resolve);
  });
  return {
    calls, unexpected, close: () => server.close(),
    hold(action) {
      const { promise: arrived, resolve: arrive } = Promise.withResolvers();
      const { promise: wait, resolve: release } = Promise.withResolvers();
      gate = { action, arrive, wait };
      return { arrived, release: () => { gate = undefined; release(); } };
    },
  };
}

const copy = {
  en: {
    overview: 'At a glance', status: 'Published', draft: 'Draft', sections: 'Event sections', dashboard: 'Dashboard', back: 'Events overview',
    unpublish: 'Unpublish', publish: 'Publish', delete: 'Delete event', cancel: 'Cancel',
    shortcuts: ['Add expense', 'View sales', 'Manage lineup', 'View tasks', 'Open door tools'],
    funds: ['Money in', 'Spent', 'Current result'], finance: ['Cost forecast', 'Budget'],
    ticketing: 'Ticketing and attendance', target: 'Ticket goal', attention: 'Needs attention',
    alerts: ['Forecast over budget', 'Tasks to pay', 'Wallets to reimburse'], next: 'Next tasks', schedule: 'Schedule', logistics: 'View logistics',
  },
  pt: {
    overview: 'Visão geral', status: 'Publicado', draft: 'Rascunho', sections: 'Seções do evento', dashboard: 'Painel', back: 'Visão geral de eventos',
    unpublish: 'Despublicar', publish: 'Publicar', delete: 'Apagar evento', cancel: 'Cancelar',
    shortcuts: ['Adicionar despesa', 'Ver vendas', 'Gerir lineup', 'Ver tarefas', 'Abrir portaria'],
    funds: ['Receitas', 'Gastos', 'Resultado atual'], finance: ['Previsão de custos', 'Orçamento'],
    ticketing: 'Ingressos e público', target: 'Meta de bilhetes', attention: 'Atenção necessária',
    alerts: ['Previsão acima do orçamento', 'Tarefas a pagar', 'Carteiras a reembolsar'], next: 'Próximas tarefas', schedule: 'Programa', logistics: 'Ver logística',
  },
};
const shortcutParts = ['costs#add-expense', 'sales', 'lineup', 'tasks', 'door'];

async function openPage(browser, width, height, language, installed, role = 'admin') {
  const viewport = { width, height };
  const context = await browser.newContext({
    ...devices[width < 640 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language, serviceWorkers: 'block',
  });
  await context.addInitScript(({ installed, language, key }) => {
    // Linux WebKit cannot install an iPhone PWA.
    Object.defineProperty(navigator, 'standalone', { value: installed });
    localStorage.setItem(key, language);
  }, { installed, language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const proxied = /^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/.test(url.pathname);
    return url.origin === origin && !proxied ? route.continue() : route.abort();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  return { context, page };
}

async function target(locator) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `44px target: ${await locator.innerText()} (${JSON.stringify(box)})`);
  return box;
}

async function fits(locator, width) {
  const spill = await locator.evaluate((element, width) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim() || walker.currentNode.parentElement.closest('.sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      if ([...range.getClientRects()].some((rect) => rect.width > 0 && (rect.left < -1 || rect.right > width + 1))) {
        return walker.currentNode.textContent;
      }
    }
    return null;
  }, width);
  assert.equal(spill, null, 'No visible text runs outside the viewport');
}

test('individual event dashboard in the production admin', async (t) => {
  const fixture = await startFixture();
  t.after(() => fixture.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  const phones = [[320, 568], [375, 667], [390, 844]];
  const layouts = phones.flatMap(([width, height]) => ['en', 'pt'].flatMap((lang) => [false, true].map((installed) => [width, height, lang, installed])));
  const desktops = ['en', 'pt'].map((lang) => [1280, 900, lang, false]);
  for (const [width, height, lang, installed] of [...layouts, ...desktops]) {
    await t.test(`${width}x${height} ${lang}${installed ? ' simulated standalone' : ''}`, async () => {
      const { page, context } = await openPage(browser, width, height, lang, installed);
      const text = copy[lang];
      try {
        await page.goto(`${origin}${base}`);
        const main = page.getByRole('main');
        const overview = main.getByRole('heading', { name: text.overview, exact: true });
        await overview.waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => navigator.standalone), installed);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.ok(await main.getByRole('heading', { name: title, exact: true }).isVisible());
        assert.ok(await main.getByText(text.status, { exact: true }).isVisible());
        assert.ok(await main.getByText(new RegExp(venue)).isVisible());
        const back = main.getByRole('link', { name: text.back, exact: true });
        assert.match(await back.getAttribute('href'), /^\/events\?year=/);
        const unpublish = main.getByRole('button', { name: text.unpublish, exact: true });
        const remove = main.getByRole('button', { name: text.delete, exact: true });
        const overviewBox = await overview.boundingBox();
        const shortcuts = await Promise.all(text.shortcuts.map(async (name, i) => {
          const link = main.getByRole('link', { name, exact: true });
          assert.equal(await link.getAttribute('href'), `${base}?part=${shortcutParts[i]}`);
          return target(link);
        }));
        const finances = await Promise.all(text.funds.map((name) =>
          target(main.getByRole('heading', { name, exact: true }).locator('xpath=ancestor::a'))));
        const ticketing = main.locator('section').filter({ has: page.getByRole('heading', { name: text.ticketing, exact: true }) });
        assert.equal(await ticketing.locator('dt').count(), 4);
        assert.ok(await ticketing.getByText(`${text.target}: 400`, { exact: true }).isVisible());
        const progress = await ticketing.locator('[aria-hidden="true"] > [style]').evaluate((node) => node.style.width);
        assert.equal(progress, '53.5%');
        const attention = main.locator('section').filter({ has: page.getByRole('heading', { name: text.attention, exact: true }) });
        for (const label of text.finance) assert.ok(await main.getByText(new RegExp(label)).first().isVisible());
        for (const label of text.alerts) await target(attention.getByRole('link', { name: new RegExp(label) }));
        assert.ok(await attention.getByText(new RegExp(text.next)).isVisible());
        const nextTask = attention.getByRole('link', { name: /Pay the sound crew/ });
        if (width < 640) await target(nextTask);
        else assert.ok(await nextTask.isVisible());
        assert.ok(await attention.locator(`time[datetime="${due}"]`).isVisible());
        assert.ok(await main.getByRole('heading', { name: text.schedule, exact: true }).isVisible());
        await target(main.getByRole('link', { name: text.logistics, exact: true }));
        await fits(main, width);

        if (width < 640) {
          const banner = page.getByRole('banner');
          const summary = banner.locator('summary:visible').filter({ hasText: /^Menu$/ });
          const nav = banner.getByRole('navigation', { name: text.sections });
          const backBox = await target(back);
          const summaryBox = await target(summary);
          assert.ok(backBox.y >= summaryBox.y + summaryBox.height, 'Menu stays on the row above the back link');
          assert.equal(await main.locator('summary').filter({ hasText: text.sections }).count(), 0);
          assert.equal(await nav.isVisible(), false);
          const publicationBox = await target(unpublish);
          const deleteBox = await target(remove);
          assert.equal(publicationBox.y, deleteBox.y, 'Header actions align');
          assert.equal(publicationBox.width, deleteBox.width, 'Header actions share the row equally');
          for (const [left, right] of [[shortcuts[1], shortcuts[2]], [shortcuts[3], shortcuts[4]]]) {
            assert.equal(left.y, right.y, 'Shortcuts align in pairs');
            assert.equal(left.width, right.width, 'Shortcuts use equal columns');
          }
          assert.equal(shortcuts[0].width, shortcuts[1].width + (shortcuts[2].x - shortcuts[1].x), 'Primary shortcut spans the columns');
          assert.ok(overviewBox.y < 365, `Dashboard starts near the top (${overviewBox.y}px)`);
          const financeHeight = finances[2].y + finances[2].height - finances[0].y;
          const ticketHeight = (await ticketing.boundingBox()).height;
          assert.ok(financeHeight < 250, `Full money values and explanations fit in one compact group (${financeHeight}px)`);
          assert.ok(ticketHeight < 265, `Ticket metrics and progress stay compact, even with a wrapping badge (${ticketHeight}px)`);
          if (width === 390 && lang === 'en' && installed && process.env.EVENT_DASHBOARD_SCREENSHOT) {
            await page.screenshot({ path: process.env.EVENT_DASHBOARD_SCREENSHOT, fullPage: true, animations: 'disabled' });
          }
          await summary.focus();
          await page.keyboard.press('Shift+Tab');
          await page.keyboard.press('Tab');
          assert.ok(await summary.evaluate((node) => node === document.activeElement && node.matches(':focus-visible') && getComputedStyle(node).outlineStyle !== 'none'));
          await page.keyboard.press('Enter');
          await nav.waitFor();
          assert.equal(await nav.getByRole('link', { name: text.dashboard, exact: true }).getAttribute('aria-current'), 'page');
          for (const link of await nav.getByRole('link').all()) await target(link);
          await summary.click();
          await nav.waitFor({ state: 'hidden' });
        } else {
          assert.ok(await main.getByRole('navigation', { name: text.sections }).isVisible());
          assert.equal(finances[0].y, finances[2].y, 'Desktop finance cards remain side by side');
          assert.ok(finances[2].x > finances[0].x);
        }

        if (width === 320) {
          await page.goto(`${origin}/admin/events/dashboard-stress`);
          await main.getByRole('heading', { name: longTitle, exact: true }).waitFor();
          assert.ok(await main.getByText(text.draft, { exact: true }).isVisible());
          const publish = main.getByRole('button', { name: text.publish, exact: true });
          await target(publish);
          await publish.click();
          const dialog = page.getByRole('dialog');
          await dialog.waitFor();
          await fits(dialog, width);
          assert.ok(await dialog.getByText(new RegExp(longTitle)).isVisible());
          await dialog.getByRole('button', { name: text.cancel, exact: true }).click();
          assert.ok(await main.getByRole('link', { name: new RegExp(longTask) }).isVisible());
          const gbp = new Intl.NumberFormat(lang === 'pt' ? 'pt-PT' : 'en-GB', { style: 'currency', currency: 'GBP' });
          assert.ok(await main.getByRole('heading', { name: text.funds[2], exact: true }).locator('..').getByText(gbp.format(-123_456_789.01), { exact: true }).isVisible());
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          await fits(main, width);
        }
      } finally {
        await context.close();
      }
    });
  }

  await t.test('shortcuts, event links in Menu and pending actions keep their flows', { timeout: 55_000 }, async () => {
    const { page, context } = await openPage(browser, 390, 844, 'en', true);
    try {
      await page.goto(`${origin}${base}`);
      const sales = page.getByRole('link', { name: 'View sales', exact: true });
      await sales.waitFor();
      const pending = fixture.hold('admin-orders');
      try {
        await sales.click();
        await pending.arrived;
        const indicator = sales.locator('[data-admin-link-pending]');
        await indicator.waitFor();
        await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-admin-link-pending]')).opacity) === 1);
      } finally {
        pending.release();
      }
      await page.waitForURL(`${origin}${base}?part=sales`);
      await page.locator('[data-admin-link-pending]').first().waitFor({ state: 'detached' });
      const summary = page.getByRole('banner').locator('summary:visible').filter({ hasText: /^Menu$/ });
      await summary.click();
      await page.getByRole('navigation', { name: 'Event sections' }).getByRole('link', { name: 'Dashboard', exact: true }).click();
      await page.waitForURL(`${origin}${base}?part=dashboard`);
      await page.getByRole('heading', { name: 'At a glance', exact: true }).waitFor();
      assert.equal(await summary.locator('..').getAttribute('open'), null, 'Chooser closes after navigating');

      for (const [name, part] of [
        ['Add expense', 'costs#add-expense'], ['Manage lineup', 'lineup'], ['View tasks', 'tasks'],
        ['Open door tools', 'door'], ['View logistics', 'logistics'],
      ]) {
        await page.getByRole('link', { name, exact: true }).click();
        await page.waitForURL(`${origin}${base}?part=${part}`);
        if (part === 'costs#add-expense') await page.locator('dialog#add-expense[open]').waitFor();
        await page.goto(`${origin}${base}`);
      }

      for (const [action, opener, confirmText, pendingText, error] of [
        ['unpublish-party', 'Unpublish', 'Unpublish event', 'Unpublishing…', 'The event could not be updated. Try again.'],
        ['delete-party', 'Delete event', 'Delete event', 'Deleting…', 'This event has tickets, so it cannot be deleted.'],
      ]) {
        const open = page.getByRole('main').getByRole('button', { name: opener, exact: true });
        const dialog = page.getByRole('dialog');
        const before = fixture.calls.length;
        await open.click();
        const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
        await cancel.waitFor();
        await page.waitForFunction(() => document.activeElement?.textContent === 'Cancel');
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.ok(!fixture.calls.slice(before).some((call) => call.action === action), 'Closing confirmation does not submit');
        await open.click();
        const confirm = dialog.getByRole('button', { name: confirmText, exact: true });
        await target(confirm);
        const held = fixture.hold(action);
        try {
          await confirm.click();
          await held.arrived;
          await dialog.getByRole('status').filter({ hasText: pendingText }).waitFor({ state: 'attached' });
          assert.ok(await confirm.isDisabled());
          assert.ok(await cancel.isDisabled());
          await confirm.evaluate((node) => node.form.requestSubmit(node));
          await page.keyboard.press('Escape');
          assert.ok(await dialog.isVisible(), 'Pending confirmation stays open');
        } finally {
          held.release();
        }
        await dialog.getByRole('alert').getByText(error).waitFor();
        assert.ok(await confirm.isEnabled());
        assert.equal(fixture.calls.slice(before).filter((call) => call.action === action).length, 1);
        await cancel.click();
      }
      assert.ok(await page.getByText('Published', { exact: true }).isVisible(), 'Rejected synthetic writes do not change status');
    } finally {
      await context.close();
    }
  });

  for (const [role, destination] of [[null, '/account/sign-in'], ['user', '/'], ['door', '/'], ['designer', '/social']]) {
    await t.test(`${role ?? 'signed out'} cannot read the dashboard`, async () => {
      const { page, context } = await openPage(browser, 390, 844, 'en', true, role);
      try {
        for (const [url, headers] of [[base, { Accept: 'text/html' }], [`${base}?_rsc`, { RSC: '1' }]]) {
          const before = fixture.calls.length;
          const denied = await context.request.get(origin + url, { headers, maxRedirects: 0 });
          assert.match(denied.headers()['cache-control'] ?? '', /no-store/i);
          const body = await denied.text();
          for (const marker of [title, venue, task.title]) assert.ok(!body.includes(marker));
          assert.deepEqual(fixture.calls.slice(before), role ? [{ role, action: 'session-profile' }] : []);
        }
        await page.goto(origin + base);
        await page.waitForURL(origin + destination);
        if (role === 'door') await page.getByRole('heading', { name: 'Your events', exact: true }).waitFor();
        assert.equal(await page.getByRole('heading', { name: title, exact: true }).count(), 0);
      } finally {
        await context.close();
      }
    });
  }
  assert.deepEqual(fixture.unexpected, []);
});
