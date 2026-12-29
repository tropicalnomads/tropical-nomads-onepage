import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { emptyProduction, languageStorageKey } from 'tropical-nomads-shared';

// From the repo root, set API_BASE_URL=http://127.0.0.1:4981 and
// ACCOUNT_SESSION_SECRET=synthetic-admin-events-overview-test-key for both:
//   pnpm --filter tropical-nomads-admin build
//   pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4982
// Run with Playwright WebKit installed (NODE_PATH may point to a separate install):
//   node --test apps/admin/test/create-event.browser.mjs
const { devices, webkit } = createRequire(import.meta.url)('playwright');
const origin = 'http://127.0.0.1:4982';
const sessions = createSessionTools(() => 'synthetic-admin-events-overview-test-key');
const id = 'fixture-new-draft';
const detailPath = `/admin/events/${id}?part=details`;
const venue = {
  id: 'fixture-venue', city: 'Lisboa', country: 'Portugal',
  name: 'Centro Cultural IntercontinentalComUmNomeLongoSemEspacosParaTestarQuebras',
};
const venueLabel = `${venue.name}, ${venue.city}`;
const draft = { id, origin: 'admin', publication: 'draft', revisions: [] };
const description = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospective'.repeat(4);
const copy = {
  en: {
    heading: 'New event', details: 'Event details', sections: 'Event sections', title: 'Title',
    venue: 'Venue', search: 'Search venues', add: 'Add venue', zone: 'Timezone', startDate: 'Start date',
    startTime: 'Start time', endDate: 'End date', endTime: 'End time', upload: 'Upload image',
    save: 'Save draft', publish: 'Publish',
  },
  pt: {
    heading: 'Novo evento', details: 'Detalhes do evento', sections: 'Seções do evento', title: 'Título',
    venue: 'Local', search: 'Procurar locais', add: 'Adicionar local', zone: 'Fuso horário', startDate: 'Data de início',
    startTime: 'Hora de início', endDate: 'Data de fim', endTime: 'Hora de fim', upload: 'Enviar imagem',
    save: 'Salvar rascunho', publish: 'Publicar',
  },
};

async function fixture() {
  let event;
  let hold;
  const saves = [];
  const unexpected = [];
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.method === 'GET') {
      if (req.url === '/venues') return json({ venues: [venue] });
      if (['/catalog', '/artists', '/events', '/events/upcoming', '/events/past', '/partners', '/ticket-sales'].includes(req.url)) {
        return json({ events: [], artists: [], sales: [] });
      }
    } else if (req.method === 'POST' && req.url === '/private') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const role = sessions.readSessionSub(req.headers.cookie?.split('=')[1]);
      const { action, input } = sessions.openPayload(JSON.parse(body).token) ?? {};
      if (!role || !['admin', 'door', 'designer', 'user'].includes(role)) return res.writeHead(403).end();
      const reply = (result) => json({ ok: true, result });
      if (action === 'session-profile') return reply({ sub: role, role, status: 'active' });
      if (action === 'snapshot' && ['admin', 'door'].includes(role)) {
        return reply({ accounts: { profiles: [] }, tickets: [], orders: [], invites: [], guestLists: [], checkIns: [], traces: [], parties: [], eventIds: [], titles: [] });
      }
      if (role === 'admin') {
        if (action === 'admin-parties') return reply(event ? [{ ...draft, event }] : []);
        if (action === 'admin-orders') return reply([]);
        if (action === 'list-productions') return reply(event ? [emptyProduction({
          id: 'fixture-production', partyId: id, title: event.title, dateStart: event.dateStart, city: '',
          brand: 'other', currency: 'EUR', now: event.dateStart,
        })] : []);
        if (action === 'save-party' && input?.party?.publish === false && !input.party.unpublish) {
          const party = input.party;
          if (event ? party.id === id && party.venueId === venue.id : !party.id && party.title === 'New event') {
            saves.push(party);
            if (hold) await hold;
            event = {
              id, title: party.title, dateStart: party.dateStart, dateEnd: party.dateEnd,
              timezone: party.timezone, description: party.description, offers: [], venue: party.venueId ? venue : {},
            };
            return reply({ ...draft, event });
          }
        }
      }
      unexpected.push(`${role}: ${action}`);
      return json({ ok: false, error: 'Fixture rejects this request' }, 405);
    }
    unexpected.push(`${req.method} ${req.url}`);
    return res.writeHead(404).end();
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(4981, '127.0.0.1', resolve);
  });
  return {
    saves, unexpected, close: () => server.close(),
    pauseSave() {
      const { promise, resolve } = Promise.withResolvers();
      hold = promise;
      return () => { hold = undefined; resolve(); };
    },
  };
}

async function openPage(browser, width, height, language, installed, role = 'admin') {
  const viewport = { width, height };
  const context = await browser.newContext({
    ...devices[width < 768 ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language, serviceWorkers: 'block',
  });
  await context.addInitScript(({ installed, language, key }) => {
    Object.defineProperty(navigator, 'standalone', { value: installed });
    localStorage.setItem(key, language);
  }, { installed, language, key: languageStorageKey });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const proxy = /^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/.test(url.pathname);
    return url.origin === origin && !proxy ? route.continue() : route.abort();
  });
  if (role) await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(role), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(7_000);
  return { context, page };
}

async function fits(locator, width, touch = false) {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1, `Fits viewport: ${await locator.innerText()} ${JSON.stringify(box)}`);
  if (touch) assert.ok(box.width >= 44 && box.height >= 44, `44px touch target: ${await locator.innerText()} ${JSON.stringify(box)}`);
  return box;
}

async function textFits(locator) {
  const spill = await locator.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim() || walker.currentNode.parentElement.closest('.sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      if ([...range.getClientRects()].some((rect) => rect.width > 0 && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1))) {
        return walker.currentNode.textContent;
      }
    }
    return null;
  });
  assert.equal(spill, null, 'Text fits within the control or panel');
}

test('create an event in the production admin with loopback-only data', async (t) => {
  const api = await fixture();
  t.after(() => api.close());
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const [width, height, language, installed] of [
    [390, 844, 'pt', true],
    [320, 568, 'en', false],
    [320, 568, 'pt', false],
    [375, 667, 'en', true],
    [1280, 900, 'en', false],
  ]) {
    await t.test(`${width}x${height} ${language}${installed ? ' simulated standalone' : ''}`, async () => {
      const { context, page } = await openPage(browser, width, height, language, installed);
      const labels = copy[language];
      try {
        await page.goto(`${origin}/events`);
        await page.getByRole('button', { name: labels.heading, exact: true }).click();
        await page.waitForURL(`${origin}${detailPath}`);
        const main = page.getByRole('main');
        await main.getByRole('heading', { name: labels.heading, exact: true }).waitFor();
        await main.getByRole('heading', { name: labels.details, exact: true }).waitFor();
        assert.equal(api.saves.length, 1, 'First visit creates a draft; later visits reuse it');

        const form = main.locator('form').filter({ has: page.getByLabel(labels.title, { exact: true }) });
        const footer = form.locator(':scope > footer');
        const save = footer.getByRole('button', { name: labels.save, exact: true });
        const publish = footer.getByRole('button', { name: labels.publish, exact: true });
        const startDate = form.getByLabel(labels.startDate, { exact: true });
        const startTime = form.getByLabel(labels.startTime, { exact: true });
        const upload = form.getByRole('button', { name: labels.upload, exact: true });
        assert.ok(await form.getByLabel(labels.endTime, { exact: true }).isDisabled(), 'End time starts disabled until an end date is set');
        const startBox = await fits(startDate, width, true);
        const timeBox = await fits(startTime, width, true);
        const saveBox = await fits(save, width, true);
        const publishBox = await fits(publish, width, true);
        const flyerBox = await fits(upload, width, true);
        if (width < 768) {
          assert.ok(Math.abs(saveBox.y - publishBox.y) < 1 && Math.abs(saveBox.width - publishBox.width) < 1, 'Equal-width, aligned mobile actions');
          assert.ok(saveBox.y + saveBox.height <= height, 'Sticky save is visible within the phone viewport');
          assert.ok(width < 375 ? timeBox.y > startBox.y : Math.abs(timeBox.y - startBox.y) < 1, 'Native inputs stack only on the narrow phone');
          assert.ok(flyerBox.x < width / 2, 'Flyer follows the fields on mobile');
          await fits(main.locator('summary'), width, true);
          await fits(form.getByRole('button', { name: labels.add }), width, true);
          await fits(form.getByRole('button', { name: new RegExp(`^${labels.zone},`) }), width, true);
          for (const field of [startDate, startTime, form.getByLabel(labels.title, { exact: true }), form.locator('textarea')]) {
            assert.ok(await field.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)) >= 16, 'Mobile entry fields avoid focus zoom');
          }
          await textFits(footer);
        } else {
          assert.ok(await main.getByRole('navigation', { name: labels.sections }).isVisible(), 'Desktop keeps its sidebar');
          assert.ok(flyerBox.x > timeBox.x + timeBox.width, 'Desktop keeps flyer beside the fields');
        }
        if (width === 390 && process.env.CREATE_EVENT_SCREENSHOT) {
          await form.getByLabel(labels.title, { exact: true }).fill('Encontro Tropical');
          await form.locator('textarea').fill('Uma noite de música, arte e encontros em Lisboa.');
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: process.env.CREATE_EVENT_SCREENSHOT, animations: 'disabled' });
        }

        const select = form.getByRole('button', { name: new RegExp(`^${labels.venue},`) });
        await select.click();
        const search = page.getByRole('combobox', { name: labels.search });
        await search.fill('Intercontinental');
        const option = page.getByRole('option', { name: venueLabel, exact: true });
        await fits(option, width, width < 768);
        await textFits(option);
        await option.click();
        assert.ok(await form.getByRole('button', { name: `${labels.venue}, ${venueLabel}`, exact: true }).isVisible());
        if (width < 768) await textFits(select);
        if (width < 768) {
          await form.locator('textarea').fill(description);
          await textFits(form.getByRole('paragraph').filter({ hasText: description }));
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      } finally {
        await context.close();
      }
    });
  }

  await t.test('validation, publish confirmation, pending save, and persistence', async () => {
    const { context, page } = await openPage(browser, 320, 568, 'pt', false);
    try {
      await page.goto(`${origin}${detailPath}`);
      const form = page.getByRole('main').locator('form').filter({ has: page.getByLabel('Título', { exact: true }) });
      const footer = form.locator(':scope > footer');
      const save = footer.getByRole('button', { name: 'Salvar rascunho', exact: true });
      await save.click();
      await footer.getByRole('alert').getByText('Seleciona um local antes de guardar.').waitFor();
      await form.getByRole('button', { name: 'Adicionar local' }).click();
      const venueDialog = page.getByRole('dialog');
      await fits(venueDialog.getByRole('button', { name: 'Cancelar', exact: true }), 320, true);
      await venueDialog.getByRole('button', { name: 'Cancelar', exact: true }).click();

      await form.getByRole('button', { name: /^Local,/ }).click();
      await page.getByRole('option', { name: venueLabel, exact: true }).click();
      await form.getByLabel('Título', { exact: true }).fill('Encontro Tropical Sintético');
      await form.getByLabel('Data de início', { exact: true }).fill('2027-04-22');
      await form.getByLabel('Hora de início', { exact: true }).fill('22:00');
      await form.getByLabel('Data de fim', { exact: true }).fill('2027-04-22');
      await form.getByLabel('Hora de fim', { exact: true }).fill('06:00');
      await save.click();
      await footer.getByRole('alert').getByText(/^Verifica os horários/).waitFor();
      assert.equal(api.saves.length, 1, 'Validation did not submit');
      await form.getByLabel('Data de fim', { exact: true }).fill('2027-04-23');

      await footer.getByRole('button', { name: 'Publicar', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Publicar este evento?' });
      await fits(dialog.getByRole('button', { name: 'Publicar evento', exact: true }), 320, true);
      await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
      assert.equal(api.saves.length, 1, 'Cancelling publication did not submit');

      const release = api.pauseSave();
      try {
        await save.click();
        await save.getByRole('status').getByText('Salvando…').waitFor();
        assert.ok(await save.isDisabled(), 'Pending save prevents repeat clicks');
        assert.ok(await footer.getByRole('button', { name: 'Publicar', exact: true }).isDisabled());
      } finally {
        release();
      }
      await footer.getByRole('status').getByText('Evento salvo.').waitFor();
      assert.equal(api.saves.length, 2);
      assert.equal(api.saves[1].dateStart, '2027-04-22T21:00:00.000Z');
      assert.equal(api.saves[1].dateEnd, '2027-04-23T05:00:00.000Z');
      assert.equal(api.saves[1].publish, false);
      await page.reload();
      await page.getByRole('heading', { name: 'Encontro Tropical Sintético', exact: true }).waitFor();
    } finally {
      await context.close();
    }
  });

  await t.test('non-admin roles cannot open the create route', async () => {
    for (const role of [null, 'door', 'designer', 'user']) {
      const { context, page } = await openPage(browser, 390, 844, 'en', false, role);
      try {
        await page.goto(`${origin}/admin/events/new`);
        if (role === 'designer') {
          await page.getByRole('heading', { name: 'Events are closed' }).waitFor();
        } else {
          const target = role ? '/' : '/account/sign-in';
          await page.waitForURL(`${origin}${target}`);
        }
        assert.equal(await page.getByLabel('Title', { exact: true }).count(), 0);
      } finally {
        await context.close();
      }
    }
  });
  assert.deepEqual(api.unexpected, []);
});
