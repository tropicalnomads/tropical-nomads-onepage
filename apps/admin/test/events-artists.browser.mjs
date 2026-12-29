import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, set these for both the production build and Next start:
//   export API_BASE_URL=http://127.0.0.1:4985 ACCOUNT_SESSION_SECRET=synthetic-admin-artists-test-key
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4986
// Run with Playwright WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/events-artists.browser.mjs
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4986';
const sessions = createSessionTools(() => 'synthetic-admin-artists-test-key');
const eventsPath = '/admin/artists';
const bookingsPath = '/bookings/artists';
const longName = 'SyntheticArtistWithAnUnbrokenName'.repeat(2);
const longGenre = 'IntercontinentalPsychedelicElectronica'.repeat(2);
const artists = [
  { id: 'marea-fixture', name: 'Márea Azul', tier: 'roster', country: 'Brasil', isoCountry: 'BR', genres: ['Progressive Psytrance'], photo: '/artists/media/marea-fixture' },
  { id: 'aurora-fixture', name: 'Aurora Circuit', tier: 'roster', country: 'Portugal', isoCountry: 'PT', genres: ['Psytrance', 'Techno'], photo: '/artists/media/aurora-fixture' },
  { id: 'echo-fixture', name: 'Echo Canopy', tier: 'roster', country: 'Germany', isoCountry: 'DE', genres: ['Forest', 'Dark Psy'] },
  { id: 'orchid-fixture', name: 'Orchid Signal', tier: 'roster', country: 'Ireland', isoCountry: 'IE', genres: ['Downtempo', 'Ambient'], photo: '/artists/media/orchid-fixture' },
  { id: 'lunar-fixture', name: 'Lunar Field', tier: 'roster', country: 'France', isoCountry: 'FR', genres: ['Full On'] },
  { id: 'river-fixture', name: 'River Static', country: 'Sweden', isoCountry: 'SE', genres: ['Psytrance'] },
  { id: 'long-fixture', name: longName, genres: [longGenre, 'Psybreaks'] },
  { id: 'empty-fixture', name: 'Zero Metadata', genres: [] },
];
const tour = {
  id: 'fixture-tour', artistId: 'river-fixture', startsOn: '2099-06-02', endsOn: '2099-06-08',
  precision: 'dates', availability: 'open', region: 'europe',
};
const created = { id: 'new-fixture-artist', name: 'New Synthetic Artist', genres: [] };
const text = {
  en: {
    title: 'Artists', filter: 'Filter artists', add: 'Add artist', booking: 'Booking details', bookings: 'Bookings view',
    search: 'Search by artist, country or genre', filters: ['Roster & partners 6', 'Tropical Nomads roster 5', 'Tour partners 1', 'Full catalog 8'],
    empty: 'No artists match that search.', browseAll: 'Search the full catalog', noGenres: 'No genres',
  },
  pt: {
    title: 'Artistas', filter: 'Filtrar artistas', add: 'Adicionar artista', booking: 'Ver bookings', bookings: 'Visão de Bookings',
    search: 'Buscar por artista, país ou estilo', filters: ['Roster e parceiros 6', 'Roster Tropical Nomads 5', 'Artistas parceiros 1', 'Catálogo completo 8'],
    empty: 'Nenhum artista encontrado.', browseAll: 'Buscar no catálogo completo', noGenres: 'Sem estilos',
  },
};

async function fixture() {
  let catalog = artists;
  const saves = [];
  const onSave = Promise.withResolvers();
  const releaseSave = Promise.withResolvers();
  const onProfile = Promise.withResolvers();
  const releaseProfile = Promise.withResolvers();
  let createdProfilePending = false;
  const unexpected = [];
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET' && req.url === '/artists') {
      if (createdProfilePending) {
        onProfile.resolve();
        await releaseProfile.promise;
      }
      return json({ artists: catalog });
    }
    if (req.method === 'GET' && req.url === '/events') return json({ events: [] });
    if (req.method === 'POST' && req.url === '/private') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const { action, input } = sessions.openPayload(JSON.parse(body).token) ?? {};
      const role = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
      const reply = (result) => json({ ok: true, result });
      if (action === 'session-profile' && (role === 'admin' || role === 'user')) {
        return reply({ sub: role, role, status: 'active' });
      }
      if (role === 'admin' && input?.caller?.actorId === role) {
        if (action === 'read-bookings') {
          return reply({ parties: [], outsideEurope: [], desk: { tours: [tour], pitches: [], notes: [], parties: [], contactLeads: [], version: 1 } });
        }
        if (action === 'list-productions') return reply([]);
        if (action === 'save-artist' && input.artist?.name === created.name && !input.artist.id) {
          saves.push(input.artist.name);
          onSave.resolve();
          await releaseSave.promise;
          catalog = [...artists, created];
          createdProfilePending = true;
          return reply({ id: created.id });
        }
      }
      unexpected.push(`${role}: ${action}`);
      return json({ ok: false, error: 'Outside the synthetic artist fixture' }, 403);
    }
    unexpected.push(`${req.method} ${req.url}`);
    return res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4985, '127.0.0.1', resolve);
  });
  return {
    saves, onSave: onSave.promise, releaseSave: releaseSave.resolve,
    onProfile: onProfile.promise, releaseProfile: releaseProfile.resolve, unexpected,
    emptyCatalog: () => { catalog = []; },
    close() {
      releaseSave.resolve();
      releaseProfile.resolve();
      server.close();
    },
  };
}

async function openPage(browser, width, height, language, role = 'admin') {
  const viewport = { width, height };
  const context = await browser.newContext({
    ...devices[width < 640 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1,
    locale: language === 'pt' ? 'pt-PT' : 'en-GB', serviceWorkers: 'block',
  });
  await context.addInitScript(({ language, key }) => {
    localStorage.setItem(key, language);
  }, { language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const portrait = artists.find((artist) => artist.photo === url.pathname);
    if (portrait) {
      const accent = { 'aurora-fixture': '#ffc177', 'marea-fixture': '#71e7d2', 'orchid-fixture': '#f09bd3' }[portrait.id];
      return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#28304c" d="M0 0h64v64H0z"/><circle fill="${accent}" cx="39" cy="24" r="13"/><path fill="#13202b" d="M0 47l17-19 20 24 11-11 16 17v6H0z"/><path fill="${accent}" opacity=".36" d="M0 58l16-9 12 4 14-7 22 13v5H0z"/></svg>` });
    }
    if (/^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/.test(url.pathname)) return route.abort();
    return route.continue();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  return { context, page };
}

async function fits(locator, width, touch = false) {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1, `Fits viewport: ${await locator.innerText()} ${JSON.stringify(box)}`);
  if (touch) assert.ok(box.width >= 44 && box.height >= 44, `44px target: ${await locator.innerText()} ${JSON.stringify(box)}`);
  assert.ok(await locator.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), `No internal overflow: ${await locator.innerText()}`);
  return box;
}

async function focusRing(control, wrapper = control) {
  await control.press('Tab'); // Establish keyboard focus visibility before focusing the target.
  await control.focus();
  assert.equal(await control.evaluate((node) => document.activeElement === node), true);
  const outline = await wrapper.evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.outlineStyle, style.outlineWidth];
  });
  assert.deepEqual(outline, ['solid', '2px']);
}

async function rows(page, length) {
  const list = page.locator('main section li');
  await page.waitForFunction((count) => document.querySelectorAll('main section li').length === count, length);
  return list;
}

test('authenticated Events Artists directory in production WebKit', async (t) => {
  const api = await fixture();
  t.after(() => api.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const [width, height] of [[320, 568], [390, 844], [1280, 900]]) {
    for (const language of ['en', 'pt']) {
      await t.test(`${width}px ${language}: layout, filters, search and destinations`, async (tt) => {
        const { context, page } = await openPage(browser, width, height, language);
        tt.after(() => context.close());
        const copy = text[language];
        const mobile = width < 640;
        await page.goto(`${origin}${eventsPath}`);
        const main = page.getByRole('main');
        const heading = main.getByRole('heading', { name: copy.title, exact: true });
        const hero = main.locator('header');
        const add = hero.getByRole('button', { name: copy.add, exact: true });
        const switchView = hero.getByRole('link', { name: copy.bookings, exact: true });
        const search = main.getByRole('searchbox', { name: copy.search });
        const filters = copy.filters.map((name) => main.getByRole('button', { name, exact: true }));
        await heading.waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.locator('[data-admin-area="events"] > header').waitFor();
        if (mobile) assert.equal(await page.locator('#admin-shell-section').innerText(), copy.title);
        const catalog = await rows(page, 8);
        const first = catalog.first();
        const profile = first.getByRole('link', { name: /Aurora Circuit/ });
        const booking = first.getByRole('link', { name: copy.booking, exact: true });
        assert.equal(await switchView.getAttribute('href'), bookingsPath);
        assert.equal(await profile.getAttribute('href'), `${eventsPath}/aurora-fixture`);
        assert.equal(await booking.getAttribute('href'), `${bookingsPath}/aurora-fixture`);
        assert.equal(await profile.locator('img').getAttribute('src'), '/artists/media/aurora-fixture');
        await profile.locator('svg[aria-label="PT"]').waitFor();
        await profile.getByText('Psytrance · Techno', { exact: true }).waitFor();
        await catalog.filter({ hasText: 'Zero Metadata' }).getByText(copy.noGenres, { exact: true }).waitFor();
        assert.equal(await filters[3].getAttribute('aria-pressed'), 'true');

        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        if (mobile) {
          const heroBox = await fits(hero, width);
          assert.ok(heroBox.height < 165, `Compact hero allows two lines of intro: ${heroBox.height}px`);
          const a = await fits(add, width, true);
          const b = await fits(switchView, width, true);
          assert.deepEqual([a.y, a.width, a.height], [b.y, b.width, b.height]);
          assert.ok(b.x + b.width < a.x);
          const [network, roster, partner, all] = await Promise.all(filters.map((filter) => fits(filter, width, true)));
          assert.deepEqual([network.x, network.width, roster.x, roster.width], [partner.x, partner.width, all.x, all.width]);
          assert.equal(network.y, roster.y);
          assert.equal(partner.y, all.y);
          assert.ok(network.y + network.height < partner.y);
          assert.notEqual(await filters[0].evaluate((node) => getComputedStyle(node).backgroundColor),
            await filters[3].evaluate((node) => getComputedStyle(node).backgroundColor));
          assert.ok((await fits(search, width, true)).y > all.y + all.height);
          assert.equal(await search.evaluate((node) => getComputedStyle(node).fontSize), '16px');
          const artist = await fits(profile, width, true);
          const details = await fits(booking, width, true);
          assert.ok(artist.x + artist.width < details.x);
          assert.ok(Math.abs((artist.y + artist.height / 2) - (details.y + details.height / 2)) <= 1, 'Profile and booking controls align on the row');
          assert.ok((await fits(first, width)).height < 66);
          const long = catalog.filter({ hasText: longName }).getByRole('link', { name: new RegExp(longName) });
          await fits(long, width, true);
          await long.getByText(`${longGenre} · Psybreaks`, { exact: true }).waitFor();
          if (width === 390) {
            const fifth = await catalog.nth(4).boundingBox();
            assert.ok(fifth.y + fifth.height <= height, 'Five full rows fit alongside the catalog controls');
            if (language === 'en' && process.env.EVENTS_ARTISTS_SCREENSHOT) {
              await page.screenshot({ path: process.env.EVENTS_ARTISTS_SCREENSHOT });
            }
          }
          for (const control of [switchView, add, filters[3], profile, booking]) await focusRing(control);
          await focusRing(search, search.locator('..'));
        } else {
          assert.ok((await booking.boundingBox()).y >= (await profile.boundingBox()).y + (await profile.boundingBox()).height);
          assert.equal(await heading.evaluate((node) => getComputedStyle(node).fontSize), '36px');
          assert.equal(await main.locator('section ul').first().evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length), 3);
        }

        await filters[0].click();
        await rows(page, 6);
        await filters[1].click();
        await rows(page, 5);
        await filters[2].click();
        await rows(page, 1);
        assert.equal(await filters[2].getAttribute('aria-pressed'), 'true');
        await search.fill('marea');
        await main.getByRole('status').getByText(copy.empty).waitFor();
        const browseAll = main.getByRole('button', { name: copy.browseAll });
        if (mobile) {
          await fits(browseAll, width, true);
          await focusRing(browseAll);
        }
        await browseAll.click();
        assert.equal(await search.inputValue(), 'marea');
        assert.equal(await filters[3].getAttribute('aria-pressed'), 'true');
        for (const query of ['marea', 'BRASIL', 'progressive']) {
          await search.fill(query);
          await (await rows(page, 1)).first().getByText('Márea Azul', { exact: true }).waitFor();
        }
        await search.fill('   ');
        await rows(page, 8);
        await booking.click();
        await page.waitForURL(`${origin}${bookingsPath}/aurora-fixture`);
        await page.getByRole('heading', { name: 'Aurora Circuit', exact: true }).waitFor();
      });
    }
  }

  for (const width of [390, 1280]) {
    await t.test(`${width}px: Bookings keeps its layout, network and tour actions`, async (tt) => {
      const { context, page } = await openPage(browser, width, 844, 'en');
      tt.after(() => context.close());
      await page.goto(`${origin}${eventsPath}`);
      await page.getByRole('link', { name: 'Bookings view', exact: true }).click();
      await page.waitForURL(`${origin}${bookingsPath}`);
      const list = await rows(page, 6);
      assert.equal(await page.getByRole('button', { name: text.en.filters[0], exact: true }).getAttribute('aria-pressed'), 'true');
      const row = list.filter({ hasText: 'River Static' });
      const details = row.getByRole('link', { name: /River Static.*Psytrance/ });
      const profile = row.getByRole('link', { name: 'Open profile', exact: true });
      assert.equal(await details.getAttribute('href'), `${bookingsPath}/river-fixture`);
      assert.equal(await profile.getAttribute('href'), `${eventsPath}/river-fixture`);
      assert.equal(await row.getByRole('link', { name: /Next tour/ }).getAttribute('href'), '/bookings/tours/fixture-tour');
      assert.equal(await row.getByRole('link', { name: 'New tour · River Static' }).getAttribute('href'), '/bookings/tours/new?artist=river-fixture');
      assert.ok((await profile.boundingBox()).y >= (await details.boundingBox()).y + (await details.boundingBox()).height);
      await profile.click();
      await page.waitForURL(`${origin}${eventsPath}/river-fixture`);
      await page.getByRole('heading', { name: /^River Static\b/ }).waitFor();
    });
  }

  await t.test('Add artist shows save and navigation pending; only admin can enter', { timeout: 20_000 }, async (tt) => {
    tt.after(() => {
      api.releaseSave();
      api.releaseProfile();
    });
    for (const role of [null, 'user']) {
      const { context, page } = await openPage(browser, 320, 568, 'en', role);
      tt.after(() => context.close());
      await page.goto(`${origin}${eventsPath}?new=1`);
      await page.waitForURL(role ? `${origin}/` : `${origin}/account/sign-in`);
      assert.equal(await page.getByRole('button', { name: text.en.add }).count(), 0);
      assert.equal(await page.getByRole('dialog').count(), 0);
    }
    const { context, page } = await openPage(browser, 320, 568, 'en');
    tt.after(() => context.close());
    await page.goto(`${origin}${eventsPath}`);
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('textbox', { name: 'Name', exact: true });
    const add = page.locator('main header button');
    await page.getByRole('button', { name: text.en.add, exact: true }).click();
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await add.click();
    await input.fill(created.name);
    const save = dialog.locator('button[type="submit"]');
    await save.click();
    await api.onSave;
    assert.ok(await save.isDisabled());
    await save.getByRole('status').filter({ hasText: 'Saving…' }).waitFor({ state: 'attached' });
    await save.evaluate((node) => node.form.requestSubmit(node));
    api.releaseSave();
    await api.onProfile;
    assert.ok(await add.isDisabled());
    await add.getByRole('status').filter({ hasText: 'Opening profile…' }).waitFor({ state: 'attached' });
    api.releaseProfile();
    await page.waitForURL(`${origin}${eventsPath}/${created.id}`);
    await page.getByRole('heading', { name: created.name, exact: true }).waitFor();
    assert.deepEqual(api.saves, [created.name]);
  });

  await t.test('an empty catalog shows all zero counts and a searchable empty state', async (tt) => {
    api.emptyCatalog();
    const { context, page } = await openPage(browser, 320, 568, 'pt');
    tt.after(() => context.close());
    await page.goto(`${origin}${eventsPath}`);
    const main = page.getByRole('main');
    const group = main.getByRole('group', { name: text.pt.filter });
    await group.getByRole('button', { name: 'Catálogo completo 0', exact: true }).waitFor();
    assert.deepEqual(await group.getByRole('button').locator('span:last-child').allTextContents(), ['0', '0', '0', '0']);
    await main.getByRole('status').getByText(text.pt.empty).waitFor();
    assert.equal(await main.locator('section').count(), 0);
    await fits(main.getByRole('searchbox'), 320, true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  });
  assert.deepEqual(api.unexpected, []);
});
