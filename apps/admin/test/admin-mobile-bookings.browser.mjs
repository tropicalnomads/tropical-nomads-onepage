import assert from 'node:assert/strict';
import { copyFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, use these settings for BOTH the production build and Next start:
//   export API_BASE_URL=http://127.0.0.1:4987 ACCOUNT_SESSION_SECRET=synthetic-admin-mobile-bookings-test-key
//   export XAI_API_KEY=synthetic-bookings-hunt-key XAI_BASE_URL=http://127.0.0.1:4987/v1
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4988
// With Playwright and WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/admin-mobile-bookings.browser.mjs
// Optionally set BOOKINGS_SCREENSHOT to capture one 390px Portuguese view,
// and BOOKINGS_SCREENSHOT_COPY to save that same image to a second location.
// TOUR_ARTIST_SCREENSHOT (and optional TOUR_ARTIST_SCREENSHOT_COPY) captures the in-progress
// Portuguese tour after the new artist has been selected.
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4988';
const sessions = createSessionTools(() => 'synthetic-admin-mobile-bookings-test-key');
const actorId = 'synthetic-mobile-bookings-admin';
const year = new Date().getUTCFullYear() + 1;
const day = (part) => `${year}-${part}`;
const artist = { id: 'marea-bookings-fixture', name: 'Márea Azul', tier: 'roster', country: 'Portugal', isoCountry: 'PT', genres: ['Progressive Psytrance'] };
const longArtist = { id: 'long-bookings-fixture', name: 'EchoCanopyIntercontinental'.repeat(2), country: 'France', isoCountry: 'FR', genres: ['IntercontinentalPsychedelicElectronica'.repeat(2)] };
const guest = { id: 'guest-bookings-fixture', name: 'Guest Signals', genres: ['Ambient'] };
const created = { id: 'new-bookings-fixture', name: 'Synthetic Bookings Artist', genres: [] };
const tourArtist = { id: 'canonical-artist-id-from-store', name: 'Synthetic Tour Artist', genres: [] };
const tour = { id: 'tour-bookings-fixture', artistId: artist.id, region: 'europe', precision: 'month', availability: 'open', startsOn: day('06-01'), endsOn: day('08-31') };
const pastTour = { id: 'old-tour-bookings-fixture', artistId: longArtist.id, region: 'europe', precision: 'dates', availability: 'closed', startsOn: '2000-06-02', endsOn: '2000-06-08' };
const email = `${'syntheticbooking'.repeat(3)}@organizer.example`;
const imported = {
  id: 'goabase-900001', goabaseId: '900001', relationship: 'imported', title: 'Fern Valley Gathering',
  startsOn: day('07-05'), endsOn: day('07-07'), city: 'Porto', country: 'Portugal', isoCountry: 'PT',
  sourceUrl: 'https://www.goabase.net/party/900001', lineupNames: [],
  contact: { name: 'Synthetic Organizer', email, instagram: 'https://www.instagram.com/fern_fixture/', website: `https://organizer.example/${'unbroken-path'.repeat(6)}` },
};
const friend = {
  id: 'friend-abc12345', relationship: 'friend', title: 'Juniper Sound Camp',
  startsOn: day('08-09'), endsOn: day('08-11'), city: 'Berlin', country: 'Germany', isoCountry: 'DE', lineupNames: [],
};
const ours = {
  id: 'ours-bookings-fixture', catalogPartyId: 'bookings-fixture', relationship: 'ours', title: 'Tropical Signal',
  startsOn: day('06-19'), endsOn: day('06-20'), city: 'Lisbon', country: 'Portugal', isoCountry: 'PT', lineupNames: [artist.name],
};
const missingContact = {
  id: 'goabase-900002', goabaseId: '900002', relationship: 'imported', title: 'Pine Echo Festival',
  startsOn: day('10-02'), endsOn: day('10-04'), city: 'Lyon', country: 'France', isoCountry: 'FR', lineupNames: [],
};
const lead = { id: 'lead-bookings-fixture', partyId: missingContact.id, sourceUrl: 'https://organizer.example/contact', email: 'review@example.test' };
const pitch = { tourId: tour.id, scenePartyId: friend.id, status: 'booked' };
const partyPath = (party) => `/bookings/parties/${party.id}`;
const artistPath = (record) => `/bookings/artists/${record.id}`;
const profilePath = `/admin/artists/${artist.id}`;
const tourPath = (record) => `/bookings/tours/${record.id}`;
const offerPath = `/bookings/mail?party=${imported.id}&tour=${tour.id}`;
const composePath = `/bookings/mail?compose=1&party=${imported.id}`;
const partiesPath = `/bookings/parties?year=${year}`;

const words = {
  en: {
    agenda: 'Gig agenda', tours: 'Tours', newTour: 'New tour', parties: 'Parties',
    newParty: 'Add a friend party', artists: 'Artists', mail: 'Write from bookings', editContact: 'Edit contact details',
    list: 'List', timeline: 'Timeline', country: 'Country', contact: 'Contact', hideImported: 'Hide Imported',
    roster: 'Roster & partners 2', catalog: 'Full catalog 3', fullSearch: 'Search the full catalog', add: 'Add artist',
    create: 'Create tour', saveTour: 'Save changes',
    delete: 'Delete tour', deleteTitle: 'Delete this tour?', cancel: 'Cancel', deleted: 'Tour deleted.',
    edit: 'Edit',
    import: 'Import', imported: 'Imported: 0. updated: 0.', fill: 'Fill from Goabase', filled: 'Filled: 0 email, 0 Instagram, 0 website.',
    hunt: 'Search remaining', hunted: '0 ready for review.', reject: 'Reject', saved: 'Saved.',
    remove: 'Remove', review: 'Review and send', confirmTitle: 'Send this message?', keep: 'Keep editing',
    sending: 'Sending…', sent: 'Message sent.', failed: /Mail was not sent/, draftLanguage: 'Portuguese',
  },
  pt: {
    agenda: 'Agenda de gigs', tours: 'Tours', newTour: 'Nova tour', parties: 'Festas',
    newParty: 'Adicionar festa de amigo', artists: 'Artistas', mail: 'Escrever como bookings', editContact: 'Editar dados de contato',
    list: 'Lista', timeline: 'Linha do tempo', country: 'País', contact: 'Contato', hideImported: 'Ocultar Importada',
    roster: 'Roster e parceiros 2', catalog: 'Catálogo completo 3', fullSearch: 'Buscar no catálogo completo', add: 'Adicionar artista',
    create: 'Criar tour', saveTour: 'Salvar alterações',
    delete: 'Apagar tour', deleteTitle: 'Apagar esta tour?', cancel: 'Cancelar', deleted: 'Tour apagada.',
    edit: 'Editar',
    import: 'Importar', imported: 'Importadas: 0. atualizadas: 0.', fill: 'Preencher pelo Goabase', filled: 'Preenchidos: 0 e-mail, 0 Instagram, 0 site.',
    hunt: 'Buscar o restante', hunted: '0 prontos para revisão.', reject: 'Recusar', saved: 'Salvo.',
    remove: 'Remover', review: 'Revisar e enviar', confirmTitle: 'Enviar esta mensagem?', keep: 'Continuar editando',
    sending: 'Enviando…', sent: 'Mensagem enviada.', failed: /O e-mail não foi enviado/, draftLanguage: 'Inglês',
  },
};

const artistEditorWords = {
  en: {
    search: 'Search artist catalog', name: 'Name', save: 'Save artist', invalid: 'Check the artist and try again.',
    exists: 'An artist with that name already exists in the catalog.', missing: /No artists match/,
  },
  pt: {
    search: 'Buscar no catálogo de artistas', name: 'Nome', save: 'Salvar artista', invalid: 'Confira o artista e tente de novo.',
    exists: 'Já existe um artista com esse nome no catálogo.', missing: /Nenhum artista encontrado/,
  },
};

async function startFixture() {
  const scene = { parties: structuredClone([ours, imported, friend, missingContact]), outsideEurope: [],
    desk: { tours: structuredClone([tour, pastTour]), pitches: [pitch], notes: [], parties: [], contactLeads: [lead], version: 1 } };
  const catalog = [artist, longArtist, guest];
  const sends = [];
  const calls = [];
  const unexpected = [];
  const gates = new Map();
  let role = 'admin';
  const bump = () => ++scene.desk.version;

  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const reply = (result) => json({ ok: true, result });
    try {
      if (req.method === 'GET' && req.url === '/artists') return json({ artists: catalog });
      if (req.method === 'GET' && req.url === '/events') return json({ events: [] });
      let raw = '';
      for await (const chunk of req) raw += chunk;
      if (req.method === 'POST' && req.url === '/v1/responses' && req.headers.authorization === 'Bearer synthetic-bookings-hunt-key') {
        calls.push({ action: 'mock-search' });
        return json({ output_text: '{"urls":[]}' });
      }
      assert.equal(`${req.method} ${req.url}`, 'POST /private');
      const { action, input } = sessions.openPayload(JSON.parse(raw).token) ?? {};
      const cookie = (req.headers.cookie ?? '').split('; ').find((value) => value.startsWith(`${sessionCookieName}=`));
      assert.equal(sessions.readSessionSub(decodeURIComponent(cookie?.split('=')[1] ?? '')), actorId);
      if (action === 'session-profile') return reply({ sub: actorId, role, status: 'active' });
      assert.equal(role, 'admin', 'Unauthorized clients must not reach a private mutation');
      assert.deepEqual(input?.caller, { role: 'admin', actorId });
      if (action === 'read-bookings') {
        calls.push({ action });
        return reply(scene);
      }
      if (action === 'list-booking-mail') return reply(sends);
      if (action === 'list-productions') return reply([]);
      calls.push({ action, input });
      const gate = gates.get(action);
      if (gate) {
        gates.delete(action);
        gate.arrived.resolve(input);
        await gate.release.promise;
        if (gate.error) return json({ ok: false, error: gate.error }, 400);
      }
      if (action === 'save-artist' && input.artist?.name === created.name && !input.artist.id) {
        catalog.push(created);
        return reply({ id: created.id });
      }
      if (action === 'create-artist') {
        assert.ok(!('id' in input.artist));
        if (catalog.some(({ name }) => name === input.artist.name)) return reply({ exists: true });
        assert.equal(input.artist.name, tourArtist.name);
        catalog.push(tourArtist);
        return reply({ id: tourArtist.id });
      }
      if (action === 'send-booking-mail') {
        assert.ok([...input.to, ...input.cc].every((address) => /@(?:[\w.-]+\.example|example\.test)$/.test(address)));
        sends.push({ ...input, id: 'synthetic-send', recipient: input.to[0], status: 'delivered', at: `${day('05-01')}T12:00:00Z` });
        return reply({});
      }
      assert.equal(input.version, scene.desk.version, `${action}: expected current fixture version`);
      switch (action) {
        case 'save-tour': {
          const saved = { ...input.tour, region: 'europe', id: input.tour.id ?? 'new-bookings-tour' };
          scene.desk.tours = scene.desk.tours.filter(({ id }) => id !== saved.id).concat(saved);
          bump();
          return reply(saved);
        }
        case 'delete-tour':
          scene.desk.tours = scene.desk.tours.filter(({ id }) => id !== input.id);
          return reply({ version: bump() });
        case 'save-friend-party': {
          const saved = { ...input.party, id: input.party.id ?? 'friend-aabbccdd', relationship: 'friend', lineupNames: [] };
          scene.parties = scene.parties.filter(({ id }) => id !== saved.id).concat(saved);
          bump();
          return reply({ party: saved });
        }
        case 'save-imported-contact': {
          const current = scene.parties.find(({ id }) => id === input.id);
          const { contactName: name, ...contact } = input.note;
          current.contact = { ...current.contact, ...contact, name };
          return reply({ version: bump() });
        }
        case 'save-ours-note': {
          const current = scene.parties.find(({ catalogPartyId }) => catalogPartyId === input.note.catalogPartyId);
          current.contact = { ...current.contact, note: input.note.note };
          return reply({ version: bump() });
        }
        case 'import-goabase':
          return reply({ added: 0, updated: 0 });
        case 'fill-imported-contacts':
          return reply({ desk: scene.desk, processed: 0, filledEmail: 0, filledInstagram: 0, filledWebsite: 0, remaining: 0, lastId: '' });
        case 'reject-contact-lead':
          scene.desk.contactLeads = scene.desk.contactLeads.filter(({ id }) => id !== input.id);
          return reply({ version: bump() });
        case 'set-pitch':
          scene.desk.pitches.push({ tourId: input.tourId, scenePartyId: input.scenePartyId, status: input.status });
          return reply({ version: bump() });
        default:
          throw new Error(`Unexpected private action: ${action}`);
      }
    } catch (error) {
      unexpected.push(error.message);
      return json({ ok: false, error: 'Request rejected by synthetic Bookings fixture' }, 403);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4987, '127.0.0.1', resolve);
  });
  return {
    calls: (name) => calls.filter(({ action }) => action === name).map(({ input }) => input),
    setRole(nextRole) { role = nextRole; },
    hold(name, context, error) {
      const gate = { arrived: Promise.withResolvers(), release: Promise.withResolvers(), error };
      assert.ok(!gates.has(name), name);
      gates.set(name, gate);
      context.after(gate.release.resolve);
      return { arrived: gate.arrived.promise, release: gate.release.resolve };
    },
    close: () => new Promise((resolve) => server.close(resolve)),
    unexpected,
  };
}

async function openPage(browser, context, width, height, language) {
  const viewport = { width, height };
  const browserContext = await browser.newContext({
    ...devices[width < 640 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, reducedMotion: 'reduce',
    locale: language === 'pt' ? 'pt-BR' : 'en-GB', serviceWorkers: 'block',
  });
  context.after(() => browserContext.close());
  await browserContext.addInitScript(({ language, key }) => localStorage.setItem(key, language), { language, key: languageStorageKey });
  await browserContext.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(actorId), url: origin }]);
  // Even an accidentally clicked external link must not make a network request.
  await browserContext.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const proxy = /^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/;
    return url.origin === origin && !proxy.test(url.pathname) ? route.continue() : route.abort();
  });
  const page = await browserContext.newPage();
  page.setDefaultTimeout(7_000);
  return page;
}

const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const link = (scope, href) => scope.locator(`a[href="${href}"]`);
const heading = (scope, name) => scope.getByRole('heading', { name, exact: true });
const namedField = (scope, name) => scope.locator(`[name="${name}"]:not([type="hidden"])`);

async function visit(page, path, title) {
  const response = await page.goto(origin + path);
  assert.equal(response.status(), 200, path);
  assert.equal(page.url(), origin + path);
  const main = page.getByRole('main');
  await heading(main, title).waitFor();
  await page.evaluate(() => document.fonts.ready);
  return main;
}

async function target(locator, width) {
  await locator.waitFor();
  const box = await locator.boundingBox();
  const name = await locator.evaluate((node) => node.getAttribute('aria-label') || node.textContent.trim() || node.name || node.type);
  assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `${name}: fits ${width}px viewport (${JSON.stringify(box)})`);
  assert.ok(box.width >= 43.9 && box.height >= 43.9, `${name}: at least 44×44px (${JSON.stringify(box)})`);
  return box;
}

async function documentFits(page, width) {
  const sizes = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth, document.body.scrollWidth]);
  assert.ok(sizes[0] === width && sizes.slice(1).every((size) => size <= width + 1),
    `${page.url()}: expected no document overflow at ${width}px, got ${sizes.join(', ')}`);
}

async function geometry(page, main, width, ...actions) {
  await documentFits(page, width);
  if (width >= 640) {
    for (const action of actions) await action.waitFor();
    return;
  }
  for (const action of actions) await target(action, width);
  const failures = await main.locator('input:not([type="hidden"], [type="radio"], [type="checkbox"], [type="file"]), select, textarea').evaluateAll((fields) =>
    fields.flatMap((field) => {
      const box = field.getBoundingClientRect();
      const style = getComputedStyle(field);
      if (!box.width || !box.height || style.visibility === 'hidden') return [];
      if (box.left >= -1 && box.right <= innerWidth + 1 && box.width >= 43.9 && box.height >= 43.9 && parseFloat(style.fontSize) >= 16) return [];
      return [`${field.name || field.getAttribute('aria-label') || field.placeholder || field.tagName}: ${box.left}→${box.right}, ${box.height}px tall, ${style.fontSize} text`];
    }));
  assert.deepEqual(failures, [], `${page.url()}: mobile fields fit, have a 44px target and 16px text`);
}

async function containedTimeline(page, scrollbox, width) {
  await scrollbox.waitFor();
  if (width < 640) {
    assert.equal(await scrollbox.getAttribute('tabindex'), '0', 'The scroll region can be reached by keyboard');
    const result = await scrollbox.evaluate((node) => {
      const { left, right } = node.getBoundingClientRect();
      node.scrollLeft = node.scrollWidth;
      return { left, right, scrollLeft: node.scrollLeft, documentLeft: scrollX };
    });
    assert.ok(result.left >= -1 && result.right <= width + 1 && result.scrollLeft > 100 && result.documentLeft === 0, JSON.stringify(result));
  }
  await documentFits(page, width);
}

async function pressAndCheckFocus(page, control) {
  await control.focus();
  await page.keyboard.press('Tab');
  await control.focus();
  assert.ok(await control.evaluate((node) => node === document.activeElement && node.matches(':focus-visible') && parseFloat(getComputedStyle(node).outlineWidth) >= 2),
    'Keyboard focus is visible on the action');
}

async function cancelConfirmation(page, dialog, trigger, cancel) {
  await trigger.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  assert.ok(await dialog.evaluate((node) => node instanceof HTMLDialogElement && node.matches(':modal')));
  assert.ok(await cancel.evaluate((node) => document.activeElement === node), 'Safe cancel action has initial focus');
  await trigger.evaluate((node) => node.focus());
  assert.ok(await cancel.evaluate((node) => document.activeElement === node), 'The native modal makes background actions inert');
  const bounds = await dialog.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1
    && bounds.y + bounds.height <= viewport.height + 1, `Confirmation fits the viewport: ${JSON.stringify(bounds)}`);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await trigger.evaluate((node) => document.activeElement === node), 'Escape restores trigger focus');
}

async function setup(t) {
  const api = await startFixture();
  t.after(() => api.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());
  return { api, browser };
}

test('Bookings route geometry in authenticated production WebKit', { timeout: 120_000 }, async (t) => {
  const { api, browser } = await setup(t);
  for (const [width, height] of [[320, 568], [390, 844], [1280, 900]]) {
    for (const language of ['en', 'pt']) {
      await t.test(`${width}px ${language}`, async (tt) => {
        const page = await openPage(browser, tt, width, height, language);
        const w = words[language];
        const mobile = width < 640;
        const routes = [
          ['/bookings', w.agenda, (main) => [link(main, '/bookings/tours'), link(main, '/bookings/tours/new')]],
          ['/bookings/tours', w.tours, (main) => [button(main, w.list), button(main, w.timeline), link(main, '/bookings/tours/new')]],
          [`/bookings/tours/new?artist=${artist.id}`, w.newTour, (main) => [button(main, w.add), button(main, w.create), link(main, '/bookings/tours').last()]],
          [tourPath(tour), artist.name, (main) => [main.locator('summary'), button(main, w.delete)]],
          [partiesPath, w.parties, (main) => [button(main, w.hideImported), button(main, w.timeline), link(main, '/bookings/parties/new')]],
          ['/bookings/parties/new', w.newParty, (main) => [main.locator('button[type="submit"]')]],
          [partyPath(imported), imported.title, (main) => [link(main, composePath), link(main, offerPath), link(main, `${partyPath(imported)}?edit=1`), link(main, imported.contact.website)]],
          [`${partyPath(imported)}?edit=1`, imported.title, (main) => [link(main, partyPath(imported)), main.locator('button[type="submit"]')]],
          [partyPath(friend), friend.title, (main) => [main.locator('button[type="submit"]')]],
          [partyPath(ours), ours.title, (main) => [main.locator('button[type="submit"]')]],
          ['/bookings/artists', w.artists, (main) => [button(main, w.roster), button(main, w.add), link(main, `/bookings/tours/new?artist=${artist.id}`)]],
          [artistPath(longArtist), longArtist.name, (main) => [link(main, `/admin/artists/${longArtist.id}`), link(main, '/bookings/artists')]],
          ['/bookings/mail', w.mail, (main) => [button(main, w.review)]],
          [offerPath, w.mail, (main) => [button(main, w.review), button(main, w.draftLanguage)]],
        ];
        for (const [path, title, controls] of routes) {
          await tt.test(path, async () => {
            const main = await visit(page, path, title);
            assert.ok(await main.evaluate((node) => !!node.closest('[data-admin-area="bookings"]')));
            if (path.endsWith('?edit=1')) await heading(main, w.editContact).waitFor();
            await geometry(page, main, width, ...controls(main));
            if (path === '/bookings') {
              const a = await link(main, '/bookings/tours').boundingBox();
              const b = await link(main, '/bookings/tours/new').boundingBox();
              assert.ok(Math.abs(a.y - b.y) <= 1 && a.x + a.width < b.x, 'Overview actions align without overlap');
              if (!mobile) assert.equal(await heading(main, w.agenda).evaluate((node) => getComputedStyle(node).fontSize), '48px');
            }
            if (!mobile && path.startsWith('/bookings/tours/new')) {
              const a = await namedField(main, 'startsOn').boundingBox();
              const b = await namedField(main, 'endsOn').boundingBox();
              assert.ok(Math.abs(a.y - b.y) <= 1 && a.x + a.width < b.x, 'Desktop tour dates remain side by side');
            }
            if (!mobile && path.startsWith('/bookings/mail')) {
              const composer = await main.locator('textarea').boundingBox();
              const preview = await main.locator('pre').boundingBox();
              assert.ok(composer.x + composer.width < preview.x, 'Desktop mail keeps the composer and preview side by side');
            }
            if (path === partiesPath && width === 390 && language === 'pt' && process.env.BOOKINGS_SCREENSHOT) {
              await page.screenshot({ path: process.env.BOOKINGS_SCREENSHOT, animations: 'disabled' });
              if (process.env.BOOKINGS_SCREENSHOT_COPY) await copyFile(process.env.BOOKINGS_SCREENSHOT, process.env.BOOKINGS_SCREENSHOT_COPY);
            }
          });
        }
      });
    }
  }
  assert.deepEqual(api.unexpected, []);
});

for (const [width, height, language] of [[320, 568, 'en'], [320, 568, 'pt'], [1280, 900, 'en']]) {
  test(`Create a missing tour artist in production WebKit (${width}px ${language})`, { timeout: 60_000 }, async (t) => {
    const { browser, api } = await setup(t);
    const page = await openPage(browser, t, width, height, language);
    const w = words[language];
    const editor = artistEditorWords[language];
    const path = `/bookings/tours/new?artist=${artist.id}`;
    const main = await visit(page, path, w.newTour);
    const add = button(main, w.add);
    const search = main.getByRole('textbox', { name: editor.search });
    const select = namedField(main, 'artistId');
    const dialog = page.getByRole('dialog');
    const name = dialog.getByRole('textbox', { name: editor.name, exact: true });
    const save = button(dialog, editor.save);
    const cancelArtist = button(dialog, w.cancel);
    const note = 'Synthetic logistics note';
    await namedField(main, 'precision').filter({ visible: true }).last().check();
    await namedField(main, 'startsOn').fill(day('02-11'));
    await namedField(main, 'endsOn').fill(day('02-22'));
    await namedField(main, 'availability').selectOption('closed');
    await namedField(main, 'note').fill(note);
    assert.equal(await select.inputValue(), artist.id);
    await select.selectOption(guest.id);
    await search.fill(tourArtist.name);
    await main.getByRole('status').filter({ hasText: editor.missing }).waitFor();

    async function draftIsIntact(selectedId) {
      assert.equal(page.url(), origin + path);
      assert.equal(await select.inputValue(), selectedId);
      assert.equal(await main.locator('input[name="precision"]:checked').inputValue(), 'dates');
      assert.equal(await namedField(main, 'startsOn').inputValue(), day('02-11'));
      assert.equal(await namedField(main, 'endsOn').inputValue(), day('02-22'));
      assert.equal(await namedField(main, 'availability').inputValue(), 'closed');
      assert.equal(await namedField(main, 'note').inputValue(), note);
      assert.deepEqual(api.calls('save-tour'), [], 'The artist dialog must never submit the tour');
    }

    if (width === 320) await pressAndCheckFocus(page, add);
    else await add.focus();
    await page.keyboard.press('Enter');
    await geometry(page, dialog, width, cancelArtist, save);
    assert.ok(await dialog.evaluate((node) => node.matches(':modal')));
    assert.equal(await name.inputValue(), tourArtist.name, 'Prefill an unmatched search');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await add.evaluate((node) => node === document.activeElement));
    assert.equal(await search.inputValue(), tourArtist.name);
    await draftIsIntact(guest.id);
    assert.deepEqual(api.calls('create-artist'), []);

    await add.click();
    await name.fill(guest.name);
    await save.click();
    await dialog.getByRole('alert').filter({ hasText: editor.exists }).waitFor();
    assert.equal(await name.inputValue(), guest.name);
    await geometry(page, dialog, width, cancelArtist, save);

    // A user whose permissions change after opening the editor cannot reach the mutation.
    api.setRole('designer');
    try {
      await name.fill(tourArtist.name);
      await save.click();
      await dialog.getByRole('alert').filter({ hasText: editor.invalid }).waitFor();
      assert.equal(api.calls('create-artist').length, 1);
    } finally {
      api.setRole('admin');
    }

    const failed = api.hold('create-artist', t, 'Synthetic failure');
    try {
      await save.click();
      assert.equal((await failed.arrived).artist.name, tourArtist.name);
    } finally {
      failed.release();
    }
    await dialog.getByRole('alert').filter({ hasText: editor.invalid }).waitFor();
    assert.equal(await name.inputValue(), tourArtist.name);
    await cancelArtist.click();
    await dialog.waitFor({ state: 'hidden' });
    await draftIsIntact(guest.id);

    await add.click();
    const saving = api.hold('create-artist', t);
    try {
      await save.click();
      assert.equal((await saving.arrived).artist.name, tourArtist.name);
      assert.ok(await save.isDisabled());
      assert.ok(await cancelArtist.isDisabled());
      await save.evaluate((node) => node.form.requestSubmit());
      await page.keyboard.press('Escape');
      assert.ok(await dialog.isVisible());
    } finally {
      saving.release();
    }
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(api.calls('create-artist').length, 3, 'One conflict, one failure and one successful submission');
    await draftIsIntact(tourArtist.id);
    assert.equal(await select.locator('option:checked').textContent(), tourArtist.name);
    assert.equal(await select.locator(`option[value="${guest.id}"]`).textContent(), guest.name);
    assert.equal(await select.locator(`option[value="${artist.id}"]`).textContent(), artist.name);
    await select.selectOption(guest.id);
    await select.selectOption(tourArtist.id);
    if (language === 'pt' && process.env.TOUR_ARTIST_SCREENSHOT) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: process.env.TOUR_ARTIST_SCREENSHOT, fullPage: true, animations: 'disabled' });
      if (process.env.TOUR_ARTIST_SCREENSHOT_COPY) await copyFile(process.env.TOUR_ARTIST_SCREENSHOT, process.env.TOUR_ARTIST_SCREENSHOT_COPY);
    }

    await button(main, w.create).click();
    await page.waitForURL(`${origin}/bookings/tours/new-bookings-tour?notice=saved`);
    await heading(main, tourArtist.name).waitFor();
    assert.deepEqual(api.calls('save-tour').map(({ tour }) => tour), [{
      artistId: tourArtist.id, startsOn: day('02-11'), endsOn: day('02-22'), precision: 'dates', availability: 'closed', note,
    }]);
    assert.equal(await button(main, w.add).count(), 0, 'Existing tours do not get an add-artist control');
    assert.deepEqual(api.unexpected, []);
  });
}

test('Bookings interactions in authenticated production WebKit', { timeout: 120_000 }, async (t) => {
  const { api, browser } = await setup(t);
  const preflight = await openPage(browser, t, 390, 844, 'en');
  await visit(preflight, '/bookings', words.en.agenda);
  assert.ok(api.calls('read-bookings').length > 0, 'Next must read from the authenticated loopback fixture before mutations run');
  await t.test('agenda, tour and party filters and contained timelines', async (tt) => {
    const page = await openPage(browser, tt, 320, 568, 'pt');
    const w = words.pt;
    let main = await visit(page, '/bookings', w.agenda);
    await link(main, partyPath(ours)).waitFor();
    const search = main.getByRole('searchbox');
    await search.fill('berlin');
    await link(main, partyPath(friend)).waitFor();
    await link(main, partyPath(ours)).waitFor({ state: 'hidden' });
    await button(main, 'Limpar filtros').click();
    await link(main, partyPath(ours)).waitFor();
    await main.getByRole('combobox', { name: w.country }).selectOption('Portugal');
    await link(main, partyPath(friend)).waitFor({ state: 'hidden' });

    main = await visit(page, '/bookings/tours', w.tours);
    const tourBar = main.getByRole('region', { name: `${w.timeline} ${year}`, exact: true });
    await containedTimeline(page, tourBar, 320);
    await button(main, w.list).click();
    await tourBar.waitFor({ state: 'hidden' });
    await button(main, /^Encerradas/).click();
    await link(main, tourPath(pastTour)).waitFor();
    await link(main, tourPath(tour)).waitFor({ state: 'hidden' });
    await main.getByRole('searchbox').fill('Missing Synthetic Tour');
    await main.getByText('Nenhuma tour nesta visualização.').waitFor();

    main = await visit(page, partiesPath, w.parties);
    const country = main.getByRole('combobox', { name: w.country });
    const contact = main.getByRole('combobox', { name: w.contact });
    await country.selectOption('DE');
    await link(main, partyPath(friend)).waitFor();
    await link(main, partyPath(ours)).waitFor({ state: 'hidden' });
    await country.selectOption('all');
    const month = main.getByRole('combobox', { name: 'Mês', exact: true });
    await month.selectOption('7');
    await link(main, partyPath(imported)).waitFor();
    await link(main, partyPath(ours)).waitFor({ state: 'hidden' });
    await month.selectOption('all');
    await contact.selectOption('has');
    await link(main, partyPath(imported)).waitFor();
    await link(main, partyPath(friend)).waitFor({ state: 'hidden' });
    await button(main, w.hideImported).click();
    await main.getByText('Nenhuma festa com esses filtros.').waitFor();
    await button(main, 'Mostrar Importada').click();
    await contact.selectOption('all');
    await button(main, w.timeline).click();
    const partyTimeline = main.getByRole('region', { name: `${w.timeline} ${year}`, exact: true });
    await containedTimeline(page, partyTimeline, 320);
    const title = partyTimeline.getByRole('link', { name: new RegExp(`^${imported.title} ${imported.city}`) });
    const chart = partyTimeline.getByRole('link', { name: new RegExp(`^${imported.title} ·`) });
    assert.equal(await title.getAttribute('href'), partyPath(imported));
    const chartBounds = await chart.boundingBox();
    assert.ok(chartBounds && chartBounds.width > 320 && chartBounds.height >= 43.9,
      `The timeline date bar has a full-row target: ${JSON.stringify(chartBounds)}`);
    await chart.press('Enter');
    await page.waitForURL(origin + partyPath(imported));
    await heading(main, imported.title).waitFor();
  });

  await t.test('artist filters, native editor and shared profile cross-link', { timeout: 25_000 }, async (tt) => {
    const page = await openPage(browser, tt, 320, 568, 'en');
    const w = words.en;
    const main = await visit(page, '/bookings/artists', w.artists);
    const search = main.getByRole('searchbox');
    await search.fill('marea');
    const booking = link(main, artistPath(artist));
    await booking.waitFor();
    await link(main, artistPath(longArtist)).waitFor({ state: 'hidden' });
    await search.fill('Guest Signals');
    await button(main, w.fullSearch).click();
    assert.equal(await button(main, w.catalog).getAttribute('aria-pressed'), 'true');
    await link(main, artistPath(guest)).waitFor();
    await search.fill('marea');
    const profile = link(main, profilePath);
    await target(profile, 320);
    await profile.click();
    await page.waitForURL(origin + profilePath);
    const profileHeading = page.getByRole('main').getByRole('heading', { name: /^Márea Azul\b/ });
    await profileHeading.waitFor();
    await link(page.getByRole('main'), artistPath(artist)).click();
    await page.waitForURL(origin + artistPath(artist));
    await heading(page.getByRole('main'), artist.name).waitFor();

    await visit(page, '/bookings/artists', w.artists);
    const add = button(main, w.add);
    await pressAndCheckFocus(page, add);
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await geometry(page, dialog, 320, dialog.locator('button[type="submit"]'));
    assert.ok(await dialog.evaluate((node) => node.matches(':modal')));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.deepEqual(api.calls('save-artist'), []);
    await add.click();
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(created.name);
    const saving = api.hold('save-artist', tt);
    const save = dialog.locator('button[type="submit"]');
    try {
      await save.click();
      assert.equal((await saving.arrived).artist.name, created.name);
      assert.ok(await save.isDisabled());
      await page.keyboard.press('Escape');
      assert.ok(await dialog.isVisible(), 'Artist save cannot be dismissed while pending');
    } finally {
      saving.release();
    }
    await page.waitForURL(origin + artistPath(created));
    await heading(page.getByRole('main'), created.name).waitFor();
    assert.equal(api.calls('save-artist').length, 1);
  });

  await t.test('month precision, exact-date edits and guarded tour deletion', { timeout: 25_000 }, async (tt) => {
    const page = await openPage(browser, tt, 320, 568, 'en');
    const w = words.en;
    let main = await visit(page, `/bookings/tours/new?artist=${artist.id}`, w.newTour);
    const start = namedField(main, 'startsOn');
    const end = namedField(main, 'endsOn');
    const precision = (value) => main.locator(`label:has(input[name="precision"][value="${value}"])`);
    assert.equal(await namedField(main, 'artistId').inputValue(), artist.id);
    await target(precision('month'), 320);
    await target(precision('dates'), 320);
    await start.fill(day('02'));
    await end.fill(day('03'));
    await precision('dates').click();
    assert.equal(await start.getAttribute('type'), 'date');
    assert.equal(await start.inputValue(), day('02-01'));
    assert.equal(await end.getAttribute('min'), day('02-01'));
    await precision('month').click();
    assert.equal(await end.inputValue(), day('03'));
    await button(main, w.create).click();
    const newPath = '/bookings/tours/new-bookings-tour';
    await page.waitForURL(`${origin}${newPath}?notice=saved`);
    assert.deepEqual(api.calls('save-tour')[0].tour, {
      artistId: artist.id, startsOn: day('02-01'), endsOn: day('03-31'), precision: 'month', availability: 'open',
    });

    main = page.getByRole('main');
    await main.locator('summary').click();
    await precision('dates').click();
    await start.fill(day('02-11'));
    await end.fill(day('02-22'));
    await namedField(main, 'note').fill('Synthetic exact-date travel note');
    await geometry(page, main, 320, button(main, w.saveTour));
    await button(main, w.saveTour).click();
    await main.getByRole('heading', { name: 'Travel notes' }).waitFor();
    assert.deepEqual(api.calls('save-tour')[1].tour, {
      id: 'new-bookings-tour', artistId: artist.id, startsOn: day('02-11'), endsOn: day('02-22'),
      precision: 'dates', availability: 'open', note: 'Synthetic exact-date travel note',
    });

    const trigger = button(main.locator('header'), w.delete).and(main.locator('button[type="button"]'));
    const dialog = page.getByRole('dialog', { name: w.deleteTitle });
    const cancel = button(dialog, w.cancel);
    await cancelConfirmation(page, dialog, trigger, cancel);
    assert.deepEqual(api.calls('delete-tour'), []);
    const deletion = api.hold('delete-tour', tt);
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    const confirm = dialog.locator('button[type="submit"]');
    await target(confirm, 320);
    await target(cancel, 320);
    try {
      await confirm.click();
      assert.equal((await deletion.arrived).id, 'new-bookings-tour');
      assert.ok(await confirm.isDisabled());
      await page.keyboard.press('Escape');
      assert.ok(await dialog.isVisible(), 'Delete confirmation remains open while pending');
    } finally {
      deletion.release();
    }
    await page.waitForURL(`${origin}/bookings/tours?notice=deleted`);
    await main.getByRole('status').filter({ hasText: w.deleted }).waitFor();
    assert.equal(api.calls('delete-tour').length, 1);
  });

  await t.test('party forms and contact tooling use only synthetic data', { timeout: 25_000 }, async (tt) => {
    const page = await openPage(browser, tt, 320, 568, 'pt');
    const w = words.pt;
    let main = await visit(page, '/bookings/parties/new', w.newParty);
    const partyName = 'Synthetic Test Camp';
    await namedField(main, 'title').fill(partyName);
    await namedField(main, 'startsOn').fill(day('09-06'));
    await namedField(main, 'endsOn').fill(day('09-07'));
    await namedField(main, 'city').fill('Synthetic City');
    await namedField(main, 'isoCountry').selectOption('PT');
    await main.locator('button[type="submit"]').click();
    await page.waitForURL(`${origin}/bookings/parties/friend-aabbccdd?notice=saved`);
    await heading(main, partyName).waitFor();
    assert.deepEqual(api.calls('save-friend-party')[0].party, {
      title: partyName, startsOn: day('09-06'), endsOn: day('09-07'), city: 'Synthetic City', country: 'Portugal', isoCountry: 'PT',
    });

    main = await visit(page, partyPath(ours), ours.title);
    await namedField(main, 'note').fill('Synthetic internal note');
    await main.locator('button[type="submit"]').click();
    await main.getByRole('status').filter({ hasText: w.saved }).waitFor();
    assert.equal(api.calls('save-ours-note')[0].note.catalogPartyId, ours.catalogPartyId);

    main = await visit(page, partyPath(imported), imported.title);
    for (const href of [imported.sourceUrl, imported.contact.website, imported.contact.instagram]) {
      const external = link(main, href);
      assert.equal(await external.getAttribute('target'), '_blank');
      assert.match(await external.getAttribute('rel'), /\bnoopener\b/);
    }
    await link(main, composePath).click();
    await page.waitForURL(origin + composePath);
    await button(main, `${w.remove} ${email}`).waitFor();
    await visit(page, partyPath(imported), imported.title);
    await main.getByRole('link', { name: w.edit, exact: true }).click();
    await heading(main, w.editContact).waitFor();
    await namedField(main, 'contactName').fill('Synthetic Updated Contact');
    await main.locator('button[type="submit"]').click();
    await page.waitForURL(`${origin}${partyPath(imported)}?notice=saved`);
    await main.getByText('Synthetic Updated Contact', { exact: true }).waitFor();
    assert.equal(api.calls('save-imported-contact')[0].id, imported.id);

    main = await visit(page, partiesPath, w.parties);
    await namedField(main, 'from').fill(day('06-01'));
    await namedField(main, 'to').fill(day('08-31'));
    await button(main, w.import).click();
    await main.getByRole('status').filter({ hasText: w.imported }).waitFor();
    assert.deepEqual(api.calls('import-goabase').map(({ from, to }) => [from, to]), [[day('06-01'), day('08-31')]]);
    await button(main, w.fill).click();
    await main.getByRole('status').filter({ hasText: w.filled }).waitFor();
    assert.equal(api.calls('fill-imported-contacts').length, 1);
    await button(main, w.reject).click();
    await button(main, w.reject).waitFor({ state: 'hidden' });
    assert.equal(api.calls('reject-contact-lead')[0].id, lead.id);
    await button(main, w.hunt).click();
    await main.getByRole('status').filter({ hasText: w.hunted }).waitFor();
    assert.equal(api.calls('mock-search').length, 1, 'Search only touched its synthetic loopback endpoint');
  });

  await t.test('offer draft, mail chips and keyboard confirmation survive a pending failure', { timeout: 25_000 }, async (tt) => {
    const page = await openPage(browser, tt, 320, 568, 'en');
    const w = words.en;
    const main = await visit(page, partyPath(imported), imported.title);
    await link(main, offerPath).click();
    await page.waitForURL(origin + offerPath);
    await heading(main, w.mail).waitFor();
    const subject = main.getByRole('textbox', { name: 'Subject', exact: true });
    const body = main.getByRole('textbox', { name: 'Message', exact: true });
    const initialSubject = await subject.inputValue();
    assert.ok(initialSubject.includes(artist.name));
    await button(main, w.draftLanguage).click();
    assert.notEqual(await subject.inputValue(), initialSubject);
    await button(main, 'English').click();
    assert.equal(await subject.inputValue(), initialSubject);
    const [to, cc] = await main.getByPlaceholder('Add an address and press Enter').all();
    await to.fill(email.toUpperCase());
    await to.press('Enter');
    const recipient = button(main, `${w.remove} ${email}`);
    assert.equal(await recipient.count(), 1, 'Recipient commit normalizes and deduplicates');
    await target(recipient, 320);
    await cc.fill('extra@example.test');
    await cc.press(',');
    await button(main, 'Remove extra@example.test').click();
    await cc.fill('copy@example.test');
    await cc.press(';');
    await button(main, 'Remove copy@example.test').waitFor();
    await subject.fill('Synthetic offer');
    const message = 'UnbrokenPreviewLine'.repeat(12);
    await body.fill(message);
    await main.locator('pre').getByText(message).waitFor();
    await geometry(page, main, 320);

    const review = button(main, w.review);
    const dialog = page.getByRole('dialog', { name: w.confirmTitle });
    const cancel = button(dialog, w.keep);
    await cancelConfirmation(page, dialog, review, cancel);
    assert.deepEqual(api.calls('send-booking-mail'), []);
    const send = dialog.getByRole('button', { name: /^Send now/ });
    const response = api.hold('send-booking-mail', tt, 'mail was not sent');
    await page.keyboard.press('Enter');
    await target(cancel, 320);
    await target(send, 320);
    await documentFits(page, 320);
    try {
      await send.focus();
      await page.keyboard.press('Enter');
      const { caller, ...submitted } = await response.arrived;
      assert.equal(caller.actorId, actorId);
      assert.deepEqual(submitted, {
        to: [email], cc: ['copy@example.test'], subject: 'Synthetic offer', body: message,
        partyId: imported.id, artistId: artist.id, tourId: tour.id,
      });
      await dialog.getByRole('status').filter({ hasText: w.sending }).waitFor({ state: 'attached' });
      assert.ok(await cancel.isDisabled());
      assert.ok(await send.isDisabled());
      await page.keyboard.press('Escape');
      assert.ok(await dialog.isVisible(), 'Mail confirmation stays open during the request');
    } finally {
      response.release();
    }
    await dialog.waitFor({ state: 'hidden' });
    await main.getByRole('alert').filter({ hasText: w.failed }).waitFor();
    assert.equal(await subject.inputValue(), 'Synthetic offer');
    assert.equal(await body.inputValue(), message);
    assert.equal(api.calls('send-booking-mail').length, 1, 'No duplicate submission while pending');
    assert.deepEqual(api.calls('set-pitch'), []);
    await review.click();
    await send.click();
    await main.getByRole('status').filter({ hasText: w.sent }).waitFor();
    assert.equal(await subject.inputValue(), '');
    assert.equal(await body.inputValue(), '');
    assert.equal(api.calls('send-booking-mail').length, 2);
    assert.deepEqual(api.calls('set-pitch').map(({ scenePartyId, tourId, status }) => [scenePartyId, tourId, status]),
      [[imported.id, tour.id, 'talking']]);
    await main.getByRole('heading', { name: 'Recent sends' }).locator('..').getByText('Synthetic offer', { exact: true }).waitFor();
  });

  assert.deepEqual(api.unexpected, []);
});
