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
// With Playwright WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/artist-details.browser.mjs
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4986';
const session = createSessionTools(() => 'synthetic-admin-artists-test-key');
const catalog = '/admin/artists';
const bookings = '/bookings/artists';
const longName = 'UninterruptedSynthArtistName'.repeat(3);
const longText = 'UninterruptedPsychedelicTitle'.repeat(5);
const demo = {
  id: 'marea-fixture', name: 'Márea Azul', tier: 'founder', act: 'live', isoCountry: 'BR', country: 'Brasil',
  genres: ['Progressive Psytrance', 'Ambient'], photo: '/artists/media/marea-fixture', website: 'https://example.test/marea',
  instagram: 'https://example.test/instagram', soundcloud: 'https://example.test/soundcloud',
  links: { pressKit: 'https://example.test/press', youtube: 'https://example.test/video' },
  bio: 'A Brazilian live project blending hypnotic percussion with warm analogue textures.',
  bioPt: 'Projeto brasileiro ao vivo que mistura percussão hipnótica com timbres analógicos.',
  sets: [{ label: 'Terrace mix', href: 'https://example.test/mix' }],
  releases: [{ label: 'Tidal Lines', href: 'https://example.test/album', releasedAt: '2025-01-31' }],
  projects: [{ label: 'Blue Hour Sessions', href: 'https://example.test/project' }],
};
const long = {
  id: 'long-fixture', name: longName, genres: [longText], country: 'Portugal', isoCountry: 'PT', bio: longText,
  sets: [{ label: longText, badge: 'Live', href: 'https://example.test/long-mix' }],
  releases: [{ label: longText, badge: longText, href: 'https://example.test/long-release' }],
  projects: [{ label: longText, href: 'https://example.test/long-project' }],
};
const empty = { id: 'empty-fixture', name: 'Stillwater', genres: [] };
const tourOnlyId = 'booking-only-artist';
const representative = {
  id: 'next-show', title: 'Moonlit Assembly', dateStart: '2099-06-05', venueName: 'The Sound House', city: 'Dublin',
};
const editedName = 'Márea Azul Live';
const guestName = 'Synthetic Guest';
const guestId = 'synthetic-guest';

const copy = {
  en: {
    profileBack: 'All artists', edit: 'Edit profile', bookings: 'View bookings', links: 'Public links & press kit',
    pressKit: 'Download press kit', sections: 'Profile sections', tabs: ['About', 'Mixes', 'Music & projects'],
    openProfile: 'Open profile',
    upcoming: 'Upcoming', past: 'Past', emptyBio: 'No biography yet.', emptyHistory: 'No Tropical Nomads events yet.',
    emptyMixes: 'Mixes and sets will be linked here soon.', emptyPress: 'No releases or projects yet.',
    bookingBack: 'Artists', profile: 'Artist profile', tour: 'New tour', agenda: 'View gig agenda (1)',
    manage: /Manage bookings/, noGig: 'No upcoming gig on the agenda.', noTours: 'No tour yet. Add the months they will be in Europe.',
    history: 'Events with us', eventBooking: 'Artist booking', contract: 'Contract status',
  },
  pt: {
    profileBack: 'Todos os artistas', edit: 'Editar perfil', bookings: 'Ver bookings', links: 'Links públicos e press kit',
    pressKit: 'Baixar press kit', sections: 'Seções do perfil', tabs: ['Sobre', 'Mixes', 'Música e projetos'],
    openProfile: 'Abrir perfil',
    upcoming: 'Próximas', past: 'Anteriores', emptyBio: 'Ainda não há biografia.', emptyHistory: 'Ainda não há eventos da Tropical Nomads.',
    emptyMixes: 'Ainda não há mixes ou sets.', emptyPress: 'Ainda não há lançamentos ou projetos.',
    bookingBack: 'Artistas', profile: 'Perfil do artista', tour: 'Nova tour', agenda: 'Ver agenda de gigs (1)',
    manage: /Gerenciar bookings/, noGig: 'Nenhuma próxima gig na agenda.', noTours: 'Ainda sem tour. Coloque os meses em que a pessoa estará na Europa.',
    history: 'Eventos conosco', eventBooking: 'Reserva do artista', contract: 'Status do contrato',
  },
};

function show(artist, fields) {
  return {
    version: 1, brand: 'tropical-groove', status: 'booked', currency: 'EUR', budgetCents: 0, ticketGoal: 0,
    mark: '', source: 'app', note: '', wallets: [], lines: [], tasks: [], scenarios: [], travel: [], runs: [], debrief: [],
    stages: [{
      id: 'terrace', name: 'Terrace',
      slots: [{ id: 'live-set', startsAt: '23:30', artistId: artist.id, artistName: artist.name, genre: '', country: '', logistics: false, kit: false, posted: false }],
    }],
    ...fields,
  };
}

async function fixture() {
  let artists = [demo, long, empty];
  const saves = [];
  const unexpected = [];
  const saveStarted = Promise.withResolvers();
  const releaseSave = Promise.withResolvers();
  const refreshStarted = Promise.withResolvers();
  const releaseRefresh = Promise.withResolvers();
  let holdRefresh = false;
  const productions = [
    show(demo, { ...representative, artistBookings: [{ id: `artist:${demo.id}`, name: demo.name, contract: 'signed', files: [] }] }),
    show(demo, { id: 'past-show', title: 'Harbour Sessions', dateStart: '2024-02-14', venueName: 'The Lighthouse', city: 'Dublin' }),
    show(long, { ...representative, id: 'long-show', title: longText, venueName: longText }),
  ];
  const scene = {
    parties: [{
      id: 'moonlit-party', title: representative.title, lineupNames: [demo.name], city: 'Dublin', country: 'Ireland',
      startsOn: representative.dateStart, endsOn: representative.dateStart, relationship: 'ours',
    }],
    outsideEurope: [],
    desk: {
      tours: [
        { id: 'summer-tour', artistId: demo.id, startsOn: '2099-06-02', endsOn: '2099-06-12', precision: 'dates', availability: 'open', region: 'europe' },
        { id: 'tour-without-profile', artistId: tourOnlyId, startsOn: '2099-07', endsOn: '2099-08', precision: 'month', availability: 'open', region: 'europe' },
      ],
      pitches: [], notes: [], parties: [], contactLeads: [], version: 1,
    },
  };
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET' && req.url === '/artists') {
      if (holdRefresh) {
        refreshStarted.resolve();
        await releaseRefresh.promise;
      }
      return json({ artists });
    }
    if (req.method === 'GET' && ['/events', '/events/upcoming', '/events/past'].includes(req.url)) return json({ events: [] });
    if (req.method === 'GET' && req.url === '/partners') return json({ partners: [] });
    if (req.method === 'GET' && req.url === '/ticket-sales') return json({ enabled: false });
    if (req.method === 'POST' && req.url === '/private') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const { action, input } = session.openPayload(JSON.parse(raw).token) ?? {};
      const role = session.readSessionSub(req.headers.cookie?.split('=')[1]);
      const reply = (result) => json({ ok: true, result });
      if (action === 'session-profile' && ['admin', 'designer', 'user', 'door'].includes(role)) {
        return reply({ sub: role, role, status: 'active' });
      }
      if (role === 'door' && action === 'snapshot') return reply({ parties: [], tickets: [], invites: [] });
      if (role === 'designer' && action === 'list-social') return reply([]);
      if (role === 'admin' && input?.caller?.actorId === role) {
        if (action === 'list-productions') return reply(productions);
        if (action === 'read-bookings') return reply(scene);
        if (action === 'save-artist') {
          const { id, name } = input.artist;
          saves.push({ id, name });
          if (id === demo.id && name === 'Invalid Synthetic Edit') return json({ ok: false }, 400);
          if (id === demo.id && name === editedName) {
            saveStarted.resolve();
            await releaseSave.promise;
            artists = artists.map((artist) => artist.id === id ? { ...artist, name } : artist);
            holdRefresh = true;
            return reply({ id });
          }
          if (!id && name === guestName) {
            artists = [...artists, { id: guestId, name, genres: [] }];
            return reply({ id: guestId });
          }
        }
      }
      unexpected.push(`${role}: ${action}`);
      return json({ ok: false, error: 'Outside the synthetic artist detail fixture' }, 403);
    }
    unexpected.push(`${req.method} ${req.url}`);
    return res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4985, '127.0.0.1', resolve);
  });
  return {
    saves, unexpected, saveStarted: saveStarted.promise, releaseSave: releaseSave.resolve,
    refreshStarted: refreshStarted.promise, releaseRefresh: releaseRefresh.resolve,
    close() {
      releaseSave.resolve();
      releaseRefresh.resolve();
      server.close();
    },
  };
}

const portrait = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" fill="#192d46"/>
  <circle cx="87" cy="41" r="22" fill="#f3bd76"/>
  <path d="M0 105 35 62 68 100 97 71 128 106v22H0z" fill="#275f66"/>
  <path d="M0 119 35 81 70 115 97 91 128 118v10H0z" fill="#0f394c"/>
  <path d="M0 122Q32 95 64 122T128 122v6H0z" fill="#70c8ac"/>
</svg>`;

async function openPage(t, browser, width, height, language, role = 'admin') {
  const viewport = { width, height };
  const context = await browser.newContext({
    ...devices[width < 640 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language === 'pt' ? 'pt-BR' : 'en-GB', serviceWorkers: 'block',
  });
  t.after(() => context.close());
  await context.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === demo.photo) return route.fulfill({ contentType: 'image/svg+xml', body: portrait });
    return route.continue();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: session.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  return page;
}

async function fits(control, width, tap = false) {
  const box = await control.boundingBox();
  const name = await control.innerText();
  assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1, `${name} fits ${width}px: ${JSON.stringify(box)}`);
  assert.ok(await control.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), `${name} has no inner clipping`);
  if (tap) assert.ok(box.width >= 44 && box.height >= 44, `${name} meets 44px: ${JSON.stringify(box)}`);
  return box;
}

async function aligned(left, right, width) {
  const a = await fits(left, width, true);
  const b = await fits(right, width, true);
  assert.ok(a.x + a.width < b.x);
  assert.deepEqual([a.y, a.width, a.height], [b.y, b.width, b.height]);
  assert.notEqual(await left.evaluate((node) => getComputedStyle(node).backgroundColor),
    await right.evaluate((node) => getComputedStyle(node).backgroundColor));
}

async function focus(control) {
  await control.press('Tab');
  await control.focus();
  assert.deepEqual(await control.evaluate((node) => {
    const css = getComputedStyle(node);
    return [document.activeElement === node, css.outlineStyle, css.outlineWidth];
  }), [true, 'solid', '2px']);
}

async function noOverflow(page, width) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
}

test('authenticated individual Artists pages in production WebKit', async (t) => {
  const api = await fixture();
  t.after(() => api.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const [width, height] of [[320, 568], [390, 844], [1280, 900]]) {
    for (const language of ['en', 'pt']) {
      await t.test(`${width}px ${language}: profile and booking details from Events`, async (tt) => {
        const page = await openPage(tt, browser, width, height, language);
        const text = copy[language];
        const mobile = width < 640;
        const main = page.getByRole('main');
        const name = main.getByRole('heading', { name: demo.name, exact: true });

        await page.goto(`${origin}${catalog}`);
        const row = main.getByRole('listitem').filter({ hasText: demo.name });
        await row.getByRole('link', { name: new RegExp(demo.name) }).click();
        await page.waitForURL(`${origin}${catalog}/${demo.id}`);
        await name.waitFor();
        await page.evaluate(() => document.fonts.ready);
        const back = main.getByRole('link', { name: text.profileBack, exact: true });
        const edit = main.getByRole('button', { name: text.edit, exact: true });
        const viewBookings = main.getByRole('link', { name: text.bookings, exact: true });
        const sections = main.getByRole('group', { name: text.sections });
        const tabs = text.tabs.map((label) => sections.getByRole('button', { name: label, exact: true }));
        const event = main.getByRole('link', { name: new RegExp(representative.title) });
        const past = main.getByRole('link', { name: /Harbour Sessions/ });
        const disclosure = main.locator('summary');
        await main.locator('svg[aria-label="BR"]').waitFor();
        await main.getByText('Progressive Psytrance · Ambient', { exact: true }).waitFor();
        assert.ok(await main.locator(`img[src="${demo.photo}"]`).evaluate((img) => img.complete && img.naturalWidth > 0) ||
          await main.locator(`img[src="${demo.photo}"]`).evaluate((img) => img.decode().then(() => img.naturalWidth > 0)));
        await main.getByText(language === 'pt' ? demo.bioPt : demo.bio, { exact: true }).waitFor();
        await main.getByRole('heading', { name: text.history }).waitFor();
        await main.getByRole('heading', { name: text.upcoming }).waitFor();
        await main.getByRole('heading', { name: text.past }).waitFor();
        await event.getByText('Sets: 23:30 Terrace', { exact: true }).waitFor();
        assert.equal(await event.getAttribute('href'), '/production/next-show?part=lineup&artist=artist%3Amarea-fixture');
        assert.equal(await past.getAttribute('href'), '/production/past-show?part=lineup&artist=artist%3Amarea-fixture');
        await noOverflow(page, width);

        const kit = main.getByRole('link', { name: text.pressKit, exact: true });
        if (mobile) {
          assert.equal(await page.locator('#admin-shell-section').innerText(), language === 'pt' ? 'Artistas' : 'Artists');
          await aligned(edit, viewBookings, width);
          assert.equal(await disclosure.innerText(), text.links);
          assert.equal(await kit.count(), 0);
          for (const target of [back, ...tabs, disclosure, event, past]) await fits(target, width, true);
          const about = await main.getByRole('heading', { name: text.tabs[0], exact: true }).boundingBox();
          assert.ok(about.y + about.height <= height, 'Profile content starts within the first screen');
          if (width === 390) {
            const firstEvent = await event.boundingBox();
            assert.ok(firstEvent.y + firstEvent.height <= height, 'The first event fits alongside the profile on a 390px iPhone');
          }
          if (width === 390 && language === 'en' && process.env.ARTIST_DETAIL_SCREENSHOT) {
            await page.screenshot({ path: process.env.ARTIST_DETAIL_SCREENSHOT });
          }
          for (const target of [back, edit, viewBookings, ...tabs, event, disclosure]) await focus(target);
          await disclosure.press('Enter');
          await fits(kit, width, true);
          await focus(kit);
        } else {
          assert.equal(await name.evaluate((node) => getComputedStyle(node).fontSize), '36px');
          assert.equal(await disclosure.isVisible(), false);
        }
        assert.equal(await kit.getAttribute('href'), demo.links.pressKit);
        assert.equal(await main.getByRole('link', { name: 'Instagram', exact: true }).getAttribute('href'), demo.instagram);

        for (const [index, label] of [[1, 'Terrace mix'], [2, 'Tidal Lines']]) {
          await tabs[index].press('Space');
          assert.equal(await tabs[index].getAttribute('aria-pressed'), 'true');
          const link = main.getByRole('link', { name: label, exact: true });
          await link.waitFor();
          if (mobile) await fits(link, width, true);
        }
        await main.getByRole('link', { name: 'Blue Hour Sessions' }).waitFor();
        await back.click();
        await page.waitForURL(`${origin}${catalog}`);
        await row.getByRole('link', { name: language === 'pt' ? 'Ver bookings' : 'Booking details', exact: true }).click();
        await page.waitForURL(`${origin}${bookings}/${demo.id}`);
        await name.waitFor();

        const bookingBack = main.getByRole('link', { name: text.bookingBack, exact: true });
        const newTour = main.getByRole('link', { name: text.tour, exact: true });
        const profile = main.getByRole('link', { name: text.profile, exact: true });
        const nextGig = main.getByRole('link', { name: new RegExp(representative.title) });
        const agenda = main.getByRole('link', { name: text.agenda, exact: true });
        const manage = main.getByRole('link', { name: text.manage });
        assert.equal(await bookingBack.getAttribute('href'), bookings);
        assert.equal(await nextGig.getAttribute('href'), '/bookings/parties/moonlit-party');
        assert.equal(await manage.getAttribute('href'), '/bookings/tours/summer-tour');
        assert.equal(await agenda.getAttribute('href'), `/bookings?artist=${demo.id}`);
        await noOverflow(page, width);
        if (mobile) {
          await page.locator('[data-admin-area="bookings"] > header').waitFor();
          await aligned(newTour, profile, width);
          for (const target of [bookingBack, newTour, profile, nextGig, agenda, manage]) {
            await fits(target, width, true);
            await focus(target);
          }
        }
        await newTour.click();
        await page.waitForURL(`${origin}/bookings/tours/new?artist=${demo.id}`);
        assert.equal(await main.locator('select[name="artistId"]').inputValue(), demo.id);
        await page.goBack();
        await profile.click();
        await page.waitForURL(`${origin}${catalog}/${demo.id}`);

        await page.goto(`${origin}${bookings}`);
        const catalogProfile = main.getByRole('listitem').filter({ hasText: demo.name })
          .getByRole('link', { name: text.openProfile, exact: true });
        if (mobile) await fits(catalogProfile, width, true);
        await catalogProfile.click();
        await page.waitForURL(`${origin}${catalog}/${demo.id}`);
        await name.waitFor();
        await event.click();
        await page.waitForURL(`${origin}/production/next-show?part=lineup&artist=artist%3Amarea-fixture`);
        await main.getByText(text.eventBooking, { exact: true }).waitFor();
        assert.equal(await main.getByLabel(text.contract).inputValue(), 'signed');
      });
    }
  }

  for (const language of ['en', 'pt']) {
    await t.test(`320px ${language}: long unbroken content and empty states`, async (tt) => {
      const page = await openPage(tt, browser, 320, 568, language);
      const text = copy[language];
      const main = page.getByRole('main');
      const buttons = text.tabs.map((label) => main.getByRole('button', { name: label, exact: true }));
      await page.goto(`${origin}${catalog}/${long.id}`);
      await fits(main.getByRole('heading', { name: longName, exact: true }), 320);
      await fits(main.getByRole('link', { name: new RegExp(longText) }), 320, true);
      for (const button of buttons.slice(1)) {
        await button.click();
        for (const link of await main.locator('#artist-profile-panel').getByRole('link').all()) await fits(link, 320, true);
        await noOverflow(page, 320);
      }
      await page.goto(`${origin}${bookings}/${long.id}`);
      await fits(main.getByRole('heading', { name: longName, exact: true }), 320);
      await noOverflow(page, 320);

      await page.goto(`${origin}${catalog}/${empty.id}`);
      await main.getByRole('heading', { name: empty.name, exact: true }).waitFor();
      assert.equal(await main.locator('summary').count(), 0);
      await main.getByText(text.emptyBio, { exact: true }).waitFor();
      await main.getByText(text.emptyHistory, { exact: true }).waitFor();
      await buttons[1].click();
      await main.getByText(text.emptyMixes, { exact: true }).waitFor();
      await buttons[2].click();
      await main.getByText(text.emptyPress, { exact: true }).waitFor();
      await main.getByRole('link', { name: text.bookings, exact: true }).click();
      await main.getByText(text.noGig, { exact: true }).waitFor();
      await main.getByText(text.noTours, { exact: true }).waitFor();
      await noOverflow(page, 320);

      await page.goto(`${origin}${bookings}/${tourOnlyId}?tour=tour-without-profile`);
      await main.getByRole('heading', { name: tourOnlyId, exact: true }).waitFor();
      assert.equal(await main.getByRole('link', { name: text.profile, exact: true }).count(), 0);
      assert.equal(await main.getByRole('link', { name: text.tour, exact: true }).count(), 0);
      const manage = main.getByRole('link', { name: text.manage });
      assert.equal(await manage.getAttribute('href'), '/bookings/tours/tour-without-profile');
      await fits(manage, 320, true);
      await noOverflow(page, 320);
    });
  }

  await t.test('role gates, deep-linked editing, cancellation, error, save and pending refresh', { timeout: 90_000 }, async (tt) => {
    tt.after(() => {
      api.releaseSave();
      api.releaseRefresh();
    });
    for (const role of [null, 'user', 'door', 'designer']) {
      const page = await openPage(tt, browser, 320, 568, 'en', role);
      await page.goto(`${origin}${catalog}/${demo.id}?edit=1`);
      if (role === 'designer') {
        await page.getByRole('dialog', { name: demo.name }).waitFor();
        await page.getByRole('button', { name: 'Save artist', exact: true }).click();
        await page.getByRole('alert').getByText('Check the artist and try again.').waitFor();
      } else {
        await page.waitForURL(role ? `${origin}/` : `${origin}/account/sign-in`);
        assert.equal(await page.getByRole('dialog').count(), 0);
      }
      await page.goto(`${origin}${bookings}/${demo.id}`);
      await page.waitForURL(`${origin}${role === 'designer' ? '/social' : role ? '/' : '/account/sign-in'}`);
    }

    const page = await openPage(tt, browser, 320, 568, 'pt');
    await page.goto(`${origin}${catalog}/${demo.id}?edit=1`);
    const dialog = page.getByRole('dialog', { name: demo.name });
    await dialog.waitFor();
    const cancel = dialog.getByRole('button', { name: 'Cancelar', exact: true });
    const input = dialog.getByLabel('Nome', { exact: true });
    const save = dialog.locator('button[type="submit"]');
    const edit = page.getByRole('button', { name: new RegExp(`^${copy.pt.edit}`) });
    await fits(cancel, 320, true);
    await fits(save, 320, true);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await edit.press('Enter');
    await input.fill('Invalid Synthetic Edit');
    await save.click();
    await dialog.getByRole('alert').getByText('Confira o artista e tente de novo.').waitFor();
    assert.equal(await input.inputValue(), 'Invalid Synthetic Edit');
    await input.fill(editedName);
    await save.click();
    await api.saveStarted;
    await save.getByRole('status').filter({ hasText: 'Salvando…' }).waitFor({ state: 'attached' });
    assert.equal(await save.isDisabled(), true);
    assert.equal(await cancel.isDisabled(), true);
    await page.keyboard.press('Escape');
    assert.equal(await dialog.isVisible(), true);
    await save.evaluate((node) => node.form.requestSubmit(node));
    api.releaseSave();
    await api.refreshStarted;
    await edit.getByRole('status').filter({ hasText: 'Atualizando…' }).waitFor({ state: 'attached' });
    assert.equal(await edit.isDisabled(), true);
    api.releaseRefresh();
    await page.getByRole('heading', { name: editedName, exact: true }).waitFor();
    assert.equal(await edit.isEnabled(), true);
    assert.deepEqual(api.saves, [{ id: demo.id, name: 'Invalid Synthetic Edit' }, { id: demo.id, name: editedName }]);
  });

  await t.test('guest artist record saves and redirects to its new profile', async (tt) => {
    const page = await openPage(tt, browser, 320, 568, 'en');
    await page.goto(`${origin}${catalog}/guest?${new URLSearchParams({ name: guestName })}`);
    const edit = page.getByRole('button', { name: copy.en.edit, exact: true });
    const dialog = page.getByRole('dialog', { name: guestName });
    await edit.press('Enter');
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    assert.equal(await edit.evaluate((node) => document.activeElement === node), true);
    await edit.click();
    assert.equal(await dialog.getByRole('textbox', { name: 'Name', exact: true }).inputValue(), guestName);
    await dialog.getByRole('button', { name: 'Save artist', exact: true }).click();
    await page.waitForURL(`${origin}${catalog}/${guestId}`);
    await page.getByRole('heading', { name: guestName, exact: true }).waitFor();
    assert.deepEqual(api.saves.at(-1), { id: undefined, name: guestName });
  });
  assert.deepEqual(api.unexpected, []);
});
