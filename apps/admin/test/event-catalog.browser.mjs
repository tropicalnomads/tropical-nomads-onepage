import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { emptyProduction, languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, set these for the production build and Next start:
//   export API_BASE_URL=http://127.0.0.1:4981 ACCOUNT_SESSION_SECRET=synthetic-admin-events-overview-test-key
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4982
// With Playwright WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/event-catalog.browser.mjs
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4982';
const session = createSessionTools(() => 'synthetic-admin-events-overview-test-key');
const catalog = '/admin/events';
const long = 'IntercontinentalSoundsAndCulture'.repeat(4);
const flyer = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160">
  <rect width="120" height="160" fill="#143a45"/>
  <circle cx="60" cy="68" r="34" fill="#fabd72"/>
  <path d="M0 104 31 63 58 99 86 74 120 108v52H0z" fill="#467878"/>
  <path d="M0 122 39 96 65 116 101 92 120 125v35H0z" fill="#153041"/>
  <text x="60" y="146" text-anchor="middle" fill="#f3d09d" font-size="12" font-family="sans-serif">MARÉ ALTA</text>
</svg>`;

function party(id, title, publication, details = {}) {
  return {
    id, origin: 'admin', publication, revisions: [],
    event: {
      id, title, dateStart: '2099-06-05T21:00:00Z', dateEnd: '', timezone: 'Europe/Lisbon',
      description: '', venue: {}, offers: [], ...details,
    },
  };
}

const next = party('mare-alta', 'Maré Alta', 'published', {
  dateEnd: '2099-06-06T04:00:00Z', venue: { id: 'warehouse', name: 'Armazém Cultural', city: 'Lisboa' },
  cardArtists: ['Márea Azul', 'DJ Éter'], images: { full: '/events/media/mare-alta' },
  offers: [{ name: 'Advance', amount: 25.5, currency: 'EUR', capacity: 100 }, { name: 'Final', amount: 35, currency: 'EUR', capacity: 200 }],
});
const draft = party('future-draft', 'Canopy Sessions', 'draft', {
  dateStart: '2099-08-03T22:00:00Z', venue: { name: 'Miradouro', city: 'Porto' },
});
const later = party('docks', 'Solstice at the Docks', 'published', {
  dateStart: '2099-08-15T20:00:00Z', venue: { name: 'Harbour Hall', city: 'Dublin' }, cardArtists: ['Night Canopy'],
});
const undated = party('undated', long, 'draft', {
  dateStart: '', venue: { name: long, city: 'Coimbra' }, cardArtists: [long],
});
const past = party('past', 'Lagoon Sessions', 'published', { dateStart: '2022-10-14T21:00:00Z' });
const pastOlder = party('past-older', 'Autumn Tides', 'published', { dateStart: '2021-10-14T21:00:00Z' });
const promoted = party('promoted', `Lumina ${long}`, 'published', {
  external: true, venue: { name: long, city: 'Faro' }, description: long,
  cardArtists: [long], links: { listings: [{ name: long, url: 'https://example.test/promoted' }] },
});
const artist = { id: 'long-fixture-artist', name: long, genres: [] };
const newDraft = party('new-draft', 'New event', 'draft');
const parties = [undated, draft, pastOlder, past, promoted, later, next];
const production = (id, title, dateStart, details = {}) => ({
  ...emptyProduction({ id, title, dateStart, city: 'Dublin', currency: 'EUR', brand: 'other', now: '2026-01-01T10:00:00Z' }),
  ...details,
});
const linked = [next, past, newDraft].map(({ id, event }) => production(`production-${id}`, event.title, event.dateStart, { partyId: id }));
const archived = [
  production('cancelled-sheet', 'Tropical Groove: Lanterns', '2020-03-01', {
    status: 'cancelled', venueName: long,
    stages: [{ id: 'terrace', name: 'Terrace', slots: [{ id: 'live', startsAt: '23:30', artistName: 'DJ Espectáculo' }] }],
  }),
  production('warehouse-sheet', 'Tropical Nomads: Warehouse', '2019-02-01', { venueName: 'The Lighthouse' }),
];
const snapshot = { accounts: { profiles: [] }, tickets: [], orders: [], invites: [], guestLists: [], checkIns: [], traces: [], parties: [], eventIds: [], titles: [] };

async function fixture() {
  let mode = 'full';
  let gate;
  const unexpected = [];
  const calls = [];
  const mutations = [];
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET') {
      if (req.url === '/artists') return json({ artists: [artist] });
      if (req.url === '/venues') return json({ venues: [next.event.venue] });
      if (['/catalog', '/events', '/events/upcoming', '/events/past', '/partners', '/ticket-sales'].includes(req.url)) {
        return json({ events: [], partners: [], sales: [] });
      }
    } else if (req.method === 'POST' && req.url === '/private') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const { action, input } = session.openPayload(JSON.parse(raw).token) ?? {};
      const role = session.readSessionSub(req.headers.cookie?.split('=')[1]);
      calls.push({ action, role });
      const reply = (result) => json({ ok: true, result });
      if (action === 'session-profile' && ['admin', 'designer', 'door', 'user'].includes(role)) return reply({ role, sub: role, status: 'active' });
      if (['admin', 'door'].includes(role) && action === 'snapshot') return reply(snapshot);
      if (role === 'admin' && action === 'admin-orders') return reply([]);
      if (role === 'admin' && input?.caller?.actorId === role) {
        if (action === 'list-productions') {
          if (mode === 'empty') return reply([]);
          if (mode === 'archive') return reply(archived);
          return reply([...linked.filter(({ partyId }) => mode === 'draft' || partyId !== newDraft.id), ...archived]);
        }
        if (action === 'admin-parties') {
          if (gate) {
            gate.arrived.resolve();
            await gate.release.promise;
          }
          if (mode === 'error') return json({ ok: false, error: 'Synthetic catalog read failure' }, 503);
          if (mode === 'empty' || mode === 'archive') return reply([]);
          return reply(mode === 'draft' ? [...parties, newDraft] : parties);
        }
        if (action === 'guest-lists') return reply([]);
        if (action === 'save-party-promo' && input.id === promoted.id) {
          mutations.push({ action, input });
          return reply({});
        }
        if (action === 'delete-party' && input.id === promoted.id) {
          mutations.push({ action, input });
          return json({ ok: false, error: 'event has tickets' }, 409);
        }
      }
      unexpected.push(`${role}: ${action}`);
      console.error(`Unsupported fixture action: ${role}: ${action}`);
      return json({ ok: false, error: 'Outside the synthetic catalog fixture' }, 403);
    }
    unexpected.push(`${req.method} ${req.url}`);
    console.error(`Unsupported fixture request: ${req.method} ${req.url}`);
    return res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4981, '127.0.0.1', resolve);
  });
  return {
    calls, mutations, unexpected,
    setMode(nextMode) { mode = nextMode; },
    waitForRead() {
      const current = { arrived: Promise.withResolvers(), release: Promise.withResolvers() };
      gate = current;
      return { arrived: current.arrived.promise, release() { gate = undefined; current.release.resolve(); } };
    },
    close() { gate?.release.resolve(); server.close(); },
  };
}

const copy = {
  en: {
    heading: 'Event catalog', new: 'New event', search: 'Search events', view: 'Show', clear: 'Clear search', reset: 'Reset filters',
    noResults: 'No events match these filters.', empty: 'No events yet.', emptyView: 'No events in this section yet.', loading: 'Loading…',
    error: 'Couldn’t load the page', retry: 'Try again', cancelled: 'Cancelled', statuses: ['Draft', 'Published', 'Ended'],
    promotion: 'Instagram and listings', savePromo: 'Save promotion links', promoSaved: 'Promotion links saved.',
    facebookInvalid: 'Enter a valid Facebook event URL.', title: 'Title', delete: 'Delete event', cancel: 'Cancel',
    deleteError: 'This event has tickets, so it cannot be deleted.', amount: /€25\.50/, createTitle: 'Event details',
  },
  pt: {
    heading: 'Catálogo de eventos', new: 'Novo evento', search: 'Buscar eventos', view: 'Mostrar', clear: 'Limpar busca', reset: 'Limpar filtros',
    noResults: 'Nenhum evento corresponde aos filtros.', empty: 'Nenhum evento ainda.', emptyView: 'Ainda não há eventos nesta seção.', loading: 'A carregar…',
    error: 'Não foi possível carregar a página', retry: 'Tentar novamente', cancelled: 'Cancelada', statuses: ['Rascunho', 'Publicado', 'Encerrado'],
    promotion: 'Instagram e listagens', savePromo: 'Guardar links de promoção', promoSaved: 'Links de promoção guardados.',
    facebookInvalid: 'Introduz um URL válido para o evento do Facebook.', title: 'Título', delete: 'Apagar evento', cancel: 'Cancelar',
    deleteError: 'Este evento tem ingressos, então não pode ser apagado.', amount: /25,50\s*€/, createTitle: 'Detalhes do evento',
  },
};

async function openPage(browser, width, language, role = 'admin') {
  const viewport = { width, height: width === 320 ? 568 : width === 375 ? 667 : width < 768 ? 844 : 950 };
  const context = await browser.newContext({
    ...devices[width < 768 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language === 'pt' ? 'pt-PT' : 'en-GB', serviceWorkers: 'block',
  });
  await context.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/events/media/mare-alta') return route.fulfill({ contentType: 'image/svg+xml', body: flyer });
    if (/^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/.test(url.pathname)) return route.abort();
    return route.continue();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: session.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  page.setDefaultNavigationTimeout(12_000);
  return { context, page };
}

const section = (page, id) => page.locator(`main [data-section="${id}"]`);
const row = (page, href) => page.locator(`main [data-section] a[href="${href}"]`);

async function fits(locator, width, touch = false) {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `Fits viewport: ${await locator.innerText()} ${JSON.stringify(box)}`);
  if (touch) assert.ok(box.width >= 44 && box.height >= 44, `44px target: ${await locator.innerText()} ${JSON.stringify(box)}`);
  return box;
}

async function noOverflow(page, width, selector = 'main') {
  const result = await page.locator(selector).evaluate((root) => {
    const width = document.documentElement.clientWidth;
    const offscreen = [...root.querySelectorAll('a, button, input:not([type=hidden]), select, textarea, summary')].find((item) => {
      if (item.closest('.sr-only') || !item.getClientRects().length || getComputedStyle(item).visibility === 'hidden') return false;
      const { left, right, width: targetWidth } = item.getBoundingClientRect();
      return targetWidth > 0 && (left < -1 || right > width + 1);
    });
    const scrollWidth = document.documentElement.scrollWidth;
    const overflow = scrollWidth > width + 1
      ? [...root.querySelectorAll('*')].filter((item) => item.getBoundingClientRect().right > width + 1 || item.scrollWidth > item.clientWidth + 1).slice(0, 20).map((item) => item.outerHTML.slice(0, 180))
      : [];
    return { page: scrollWidth, control: offscreen?.outerHTML.slice(0, 250), overflow };
  });
  assert.ok(result.page <= width + 1, `Page is ${result.page}px on the ${width}px viewport: ${result.overflow.join('\n')}`);
  assert.equal(result.control, undefined, 'Controls fit the viewport');
}

async function visibleFocus(locator) {
  await locator.evaluate((node) => node.focus());
  assert.ok(await locator.evaluate((node) => {
    const style = getComputedStyle(node);
    return node.matches(':focus-visible') && (style.outlineWidth === '2px' || style.boxShadow !== 'none');
  }), 'Keyboard focus is visible');
}

async function checkText(locator) {
  assert.equal(await locator.evaluate((root) => {
    const box = root.getBoundingClientRect();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('.sr-only, option')) continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some(({ left, right, width }) => width > 0 && (left < box.left - 1 || right > box.right + 1))) {
        return node.textContent;
      }
    }
    return null;
  }), null, 'Row text wraps within its card');
}

test('authenticated Event Catalog in production WebKit', { timeout: 180_000 }, async (t) => {
  const api = await fixture();
  t.after(() => api.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const language of ['en', 'pt']) {
    const text = copy[language];
    for (const width of [320, 375, 390, 1280]) {
      await t.test(`${language.toUpperCase()} catalog views, search and layout at ${width}px`, async () => {
        const { context, page } = await openPage(browser, width, language);
        try {
          await page.goto(`${origin}${width === 390 ? '/admin' : catalog}`);
          await page.waitForURL(`${origin}${catalog}`);
          const heading = page.getByRole('heading', { name: text.heading, exact: true });
          const create = page.getByRole('button', { name: text.new, exact: true });
          const search = page.getByRole('searchbox', { name: text.search });
          const view = page.getByRole('combobox', { name: text.view });
          await heading.waitFor();
          const boxes = await Promise.all([fits(heading, width), fits(create, width, true), fits(search, width, true), fits(view, width, true)]);
          assert.ok(Math.abs(boxes[2].y - boxes[3].y) <= 1, 'Filter and search are aligned');
          if (width < 768) {
            assert.ok(Math.abs((boxes[0].y + boxes[0].height / 2) - (boxes[1].y + boxes[1].height / 2)) <= 2, 'The title and primary action share one row');
          }
          await noOverflow(page, width);
          const upcoming = section(page, 'coming-up');
          const first = row(page, `${catalog}/${next.id}`);
          const longRow = row(page, `${catalog}/${undated.id}`);
          const archiveRow = row(page, '/production/cancelled-sheet');
          const shownViews = ['coming-up', 'ended', 'promoted', 'spreadsheet'];
          for (const id of shownViews) await section(page, id).waitFor();
          assert.deepEqual(await upcoming.locator('a').evaluateAll((nodes) => nodes.map((entry) => entry.pathname.split('/').pop())), [next.id, draft.id, later.id, undated.id]);
          assert.deepEqual(await section(page, 'ended').locator('a').evaluateAll((nodes) => nodes.map((entry) => entry.pathname.split('/').pop())), [past.id, pastOlder.id]);
          assert.match(await first.innerText(), text.amount);
          assert.match(await first.innerText(), /300/);
          assert.match(await first.innerText(), /Armazém Cultural, Lisboa/);
          assert.match(await first.innerText(), /June 5|5 de junho/i);
          assert.equal(await first.locator('[data-phase]').textContent(), text.statuses[1]);
          assert.equal(await longRow.locator('[data-phase]').textContent(), text.statuses[0]);
          assert.equal(await row(page, `${catalog}/${past.id}`).locator('[data-phase]').textContent(), text.statuses[2]);
          assert.ok((await archiveRow.textContent()).includes(text.cancelled));
          for (const item of await page.locator('main [data-section] a').all()) {
            await fits(item, width, true);
            await checkText(item);
          }
          const image = first.locator('img');
          await image.evaluate((img) => img.decode());
          assert.equal(await first.locator('[aria-hidden=true]').filter({ hasText: /jun/i }).first().isVisible(), width >= 640, 'Desktop date rail is hidden on phones');
          if (language === 'en' && width === 390 && process.env.EVENT_CATALOG_SCREENSHOT) {
            await page.evaluate(() => document.fonts.ready);
            await page.screenshot({ path: process.env.EVENT_CATALOG_SCREENSHOT, animations: 'disabled' });
          }
          await page.keyboard.press('Tab');
          for (const item of [create, search, view, first, archiveRow]) await visibleFocus(item);
          const responseCount = api.calls.length;
          await search.fill('mare lisboa ETER');
          assert.equal(await page.locator('main [data-section] a').count(), 1);
          assert.equal(await first.isVisible(), true);
          const clear = page.getByRole('button', { name: text.clear });
          await fits(clear, width, true);
          await clear.click();
          assert.equal(await search.evaluate((node) => document.activeElement === node), true);
          assert.equal(await page.locator('main [data-section] a').count(), parties.length + archived.length);
          for (const id of shownViews) {
            await view.selectOption(id);
            assert.deepEqual(await page.locator('main [data-section]').evaluateAll((nodes) => nodes.map((node) => node.dataset.section)), [id]);
            await noOverflow(page, width);
          }
          await search.fill('espectaculo');
          assert.equal(await archiveRow.isVisible(), true);
          assert.equal(await page.locator('main [data-section] a').count(), 1);
          await search.fill('nothing matches this');
          await page.getByText(text.noResults, { exact: true }).waitFor();
          const reset = page.getByRole('button', { name: text.reset });
          await fits(reset, width, true);
          await reset.click();
          assert.equal(await view.inputValue(), 'all');
          assert.equal(await search.inputValue(), '');
          assert.equal(api.calls.length, responseCount, 'Search and view changes stay local');
        } finally {
          await context.close();
        }
      });
    }

    await t.test(`${language.toUpperCase()} empty, archive-only, loading and retry`, async () => {
      const { context, page } = await openPage(browser, 320, language);
      try {
        await page.goto(`${origin}/events`);
        await page.locator('header summary:visible').click();
        api.setMode('empty');
        const gate = api.waitForRead();
        try {
          await page.getByRole('link', { name: text.heading, exact: true }).click();
          await gate.arrived;
          const loading = page.locator('[data-admin-route-loading]:visible').filter({ hasText: text.loading });
          await loading.waitFor();
          await fits(loading, 320);
        } finally {
          gate.release();
        }
        await page.getByText(text.empty, { exact: true }).waitFor();
        assert.equal(await page.getByRole('searchbox').count(), 0);
        await noOverflow(page, 320);
        api.setMode('archive');
        await page.reload();
        await section(page, 'spreadsheet').waitFor();
        assert.equal(await page.getByText(text.empty, { exact: true }).count(), 0);
        await noOverflow(page, 320);
        await page.getByRole('combobox', { name: text.view }).selectOption('coming-up');
        await page.getByText(text.emptyView, { exact: true }).waitFor();
        await page.getByRole('button', { name: text.reset }).click();
        await section(page, 'spreadsheet').waitFor();
        api.setMode('error');
        await page.reload();
        await page.getByRole('heading', { name: text.error }).waitFor();
        const retry = page.getByRole('button', { name: text.retry });
        await fits(retry, 320, true);
        api.setMode('full');
        await retry.click();
        await page.getByRole('heading', { name: text.heading, exact: true }).waitFor();
        await noOverflow(page, 320);
      } finally {
        await context.close();
        api.setMode('full');
      }
    });

    await t.test(`${language.toUpperCase()} existing event, spreadsheet, promoted and new-event handoffs`, async () => {
      const { context, page } = await openPage(browser, 320, language);
      const touch = (locator) => fits(locator, 320, true);
      try {
        for (const [href, title] of [
          [`${catalog}/${next.id}`, next.event.title],
          [`${catalog}/${past.id}`, past.event.title],
          ['/production/warehouse-sheet', archived[1].title],
        ]) {
          await page.goto(`${origin}${catalog}`);
          await row(page, href).click();
          await page.waitForURL(`${origin}${href}`);
          await page.getByRole('heading', { name: title, exact: true }).waitFor();
        }
        await page.goto(`${origin}${catalog}`);
        const href = `${catalog}/${promoted.id}?part=details`;
        await row(page, href).click();
        await page.waitForURL(`${origin}${href}`);
        await page.getByRole('heading', { name: promoted.event.title, exact: true }).waitFor();
        assert.equal(await page.getByRole('textbox', { name: text.title, exact: true }).isDisabled(), true);
        await page.getByRole('heading', { name: text.promotion }).waitFor();
        const artistLink = page.locator(`main a[href="/admin/artists/${artist.id}"]`);
        await touch(artistLink);
        assert.equal(await artistLink.innerText(), artist.name);
        const submit = page.getByRole('button', { name: text.savePromo, exact: true });
        await touch(submit);
        await noOverflow(page, 320);
        const facebook = page.locator('input[name=facebook]');
        await touch(facebook);
        await facebook.fill('https://example.test/not-facebook');
        await submit.click();
        await page.getByText(text.facebookInvalid, { exact: true }).waitFor();
        await facebook.fill('https://www.facebook.com/events/123456789/');
        await submit.click();
        await page.getByText(text.promoSaved, { exact: true }).waitFor();
        assert.equal(api.mutations.at(-1)?.input.links.facebook, 'https://www.facebook.com/events/123456789');
        const remove = page.getByRole('button', { name: text.delete, exact: true });
        await touch(remove);
        await remove.click();
        const dialog = page.getByRole('dialog');
        const cancel = dialog.getByRole('button', { name: text.cancel, exact: true });
        await touch(cancel);
        await cancel.click();
        await dialog.waitFor({ state: 'detached' });
        await remove.click();
        await dialog.getByRole('button', { name: text.delete, exact: true }).click();
        await dialog.getByText(text.deleteError, { exact: true }).waitFor();
        await noOverflow(page, 320);
        await cancel.click();
        await artistLink.click();
        await page.waitForURL(`${origin}/admin/artists/${artist.id}`);
        await page.getByRole('heading', { name: artist.name, exact: true }).waitFor();
        await page.goto(`${origin}${catalog}/${promoted.id}?part=sales`);
        await page.waitForURL(`${origin}${href}`);
        api.setMode('draft');
        await page.goto(`${origin}${catalog}`);
        await page.getByRole('button', { name: text.new, exact: true }).click();
        const draftPath = `${catalog}/${newDraft.id}?part=details`;
        await page.waitForURL(`${origin}${draftPath}`);
        await page.getByRole('heading', { name: text.createTitle, exact: true }).waitFor();
        await page.goto(`${origin}${catalog}/new`);
        await page.waitForURL(`${origin}${draftPath}`);
      } finally {
        await context.close();
        api.setMode('full');
      }
    });
  }

  await t.test('signed-out, door, regular accounts and designers cannot load the catalog', async () => {
    for (const [role, destination] of [[null, '/account/sign-in'], ['door', '/'], ['user', '/'], ['designer', catalog]]) {
      const { context, page } = await openPage(browser, 320, 'en', role);
      try {
        await page.goto(`${origin}${catalog}`);
        await page.waitForURL(`${origin}${destination}`);
        assert.equal(await page.getByRole('searchbox', { name: copy.en.search }).count(), 0);
        assert.equal(await page.getByRole('button', { name: copy.en.new, exact: true }).count(), 0);
        assert.equal(api.calls.some((call) => call.role === role && ['admin-parties', 'list-productions'].includes(call.action)), false);
      } finally {
        await context.close();
      }
    }
  });
  assert.deepEqual(api.unexpected, []);
  assert.deepEqual(api.mutations.map(({ action }) => action), ['save-party-promo', 'delete-party', 'save-party-promo', 'delete-party']);
});
