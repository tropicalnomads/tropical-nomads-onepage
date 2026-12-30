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
    schedule: 'Date and time', searchZone: 'Search timezones',
    venue: 'Venue', search: 'Search venues', add: 'Add venue', zone: 'Timezone', startDate: 'Start date',
    startTime: 'Start time', endDate: 'End date', endTime: 'End time', upload: 'Upload image',
    save: 'Save draft', publish: 'Publish',
  },
  pt: {
    heading: 'Novo evento', details: 'Detalhes do evento', sections: 'Seções do evento', title: 'Título',
    schedule: 'Data e hora', searchZone: 'Procurar fusos',
    venue: 'Local', search: 'Procurar locais', add: 'Adicionar local', zone: 'Fuso horário', startDate: 'Data de início',
    startTime: 'Hora de início', endDate: 'Data de fim', endTime: 'Hora de fim', upload: 'Enviar imagem',
    save: 'Salvar rascunho', publish: 'Publicar',
  },
};

async function fixture() {
  let event;
  let publication = draft.publication;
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
        if (action === 'admin-parties') return reply(event ? [{ ...draft, publication, event }] : []);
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
    usePublishedFixture() {
      publication = 'published';
      event = { ...event, venue: { ...venue, name: 'Centro Cultural' } };
    },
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
    viewport, screen: viewport, deviceScaleFactor: 1, locale: language === 'pt' ? 'pt-PT' : 'en-GB', serviceWorkers: 'block',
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
  page.setDefaultNavigationTimeout(15_000);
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

async function scheduleLayout(section, stacked, stressed = false) {
  const { card, fields, viewport, documentWidth, cardWidth, cardScrollWidth } = await section.evaluate((node) => {
    const rect = (element) => element.getBoundingClientRect().toJSON();
    return {
      card: rect(node), cardWidth: node.clientWidth, cardScrollWidth: node.scrollWidth,
      viewport: window.innerWidth, documentWidth: document.documentElement.scrollWidth,
      fields: [...node.querySelectorAll('input[type=date], input[type=time]')].map((input) => {
        const label = input.labels[0];
        const box = input.parentElement === label ? input : input.parentElement;
        return { label: rect(label), box: rect(box), input: rect(input), font: parseFloat(getComputedStyle(input).fontSize) };
      }),
    };
  });
  assert.equal(fields.length, 4);
  for (const [index, { label, box, input, font }] of fields.entries()) {
    assert.ok(box.left >= card.left && box.right <= card.right && box.left >= 0 && box.right <= viewport,
      `Control ${index + 1} stays inside the card and viewport: ${JSON.stringify(box)}`);
    assert.ok(Math.abs(box.left - label.left) < 1 && Math.abs(box.right - label.right) < 1, 'Control aligns with its label');
    if (stacked) assert.ok(input.height >= 44 && box.width >= 44 && font >= 16, 'Mobile controls are tappable without focus zoom');
    if (stressed) {
      assert.ok(input.width >= 384 && input.width > box.width, 'Stress fixture forces an oversized native control');
    } else {
      assert.ok(input.left >= box.left && input.right <= box.right && input.bottom <= box.bottom, 'Native input fits its own box');
    }
  }
  for (const [date, time] of [[fields[0], fields[1]], [fields[2], fields[3]]]) {
    if (stacked) {
      assert.ok(date.box.bottom + 8 <= time.label.top, 'Date and time have a vertical gap');
      assert.equal(date.box.left, time.box.left);
      assert.equal(date.box.right, time.box.right);
    } else {
      assert.ok(date.box.right + 8 <= time.box.left && Math.abs(date.box.top - time.box.top) < 1,
        `Desktop keeps aligned columns: ${JSON.stringify([date.box, time.box])}`);
    }
  }
  assert.ok(cardScrollWidth <= cardWidth, 'No horizontal card overflow');
  assert.equal(documentWidth, viewport, 'No horizontal page overflow');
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
    [390, 844, 'en', false],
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
        const schedule = form.locator('section').filter({ has: page.getByRole('heading', { name: labels.schedule, exact: true }) });
        const startDate = form.getByLabel(labels.startDate, { exact: true });
        const startTime = form.getByLabel(labels.startTime, { exact: true });
        const endDate = form.getByLabel(labels.endDate, { exact: true });
        const endTime = form.getByLabel(labels.endTime, { exact: true });
        const zone = schedule.getByRole('button', { name: new RegExp(`^${labels.zone},`) });
        const upload = form.getByRole('button', { name: labels.upload, exact: true });
        assert.ok(await endTime.isDisabled(), 'End time starts disabled until an end date is set');
        assert.equal(await endDate.inputValue(), '');
        assert.equal(await endTime.inputValue(), '');
        await scheduleLayout(schedule, width < 768);
        const saveBox = await fits(save, width, true);
        const publishBox = await fits(publish, width, true);
        const flyerBox = await fits(upload, width, true);
        if (width < 768) {
          assert.ok(Math.abs(saveBox.y - publishBox.y) < 1 && Math.abs(saveBox.width - publishBox.width) < 1, 'Equal-width, aligned mobile actions');
          assert.ok(saveBox.y + saveBox.height <= height, 'Sticky save is visible within the phone viewport');
          assert.ok(flyerBox.x < width / 2, 'Flyer follows the fields on mobile');
          const menu = page.getByRole('banner').locator('summary:visible').filter({ hasText: /^Menu$/ });
          await fits(menu, width, true);
          assert.equal(await main.locator('summary').filter({ hasText: labels.sections }).count(), 0);
          await menu.click();
          const eventLinks = page.getByRole('banner').getByRole('navigation', { name: labels.sections });
          await eventLinks.waitFor();
          await eventLinks.locator('a[aria-current=page][href$="?part=details"]').waitFor();
          await menu.press('Escape');
          await eventLinks.waitFor({ state: 'hidden' });
          await fits(form.getByRole('button', { name: labels.add }), width, true);
          await fits(zone, width, true);
          for (const field of [startDate, startTime, form.getByLabel(labels.title, { exact: true }), form.locator('textarea')]) {
            assert.ok(await field.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)) >= 16, 'Mobile entry fields avoid focus zoom');
          }
          await textFits(footer);
        } else {
          const timeBox = await fits(startTime, width, true);
          assert.ok(await main.getByRole('navigation', { name: labels.sections }).isVisible(), 'Desktop keeps its sidebar');
          assert.ok(flyerBox.x > timeBox.x + timeBox.width, 'Desktop keeps flyer beside the fields');
          assert.notEqual(await startDate.evaluate((input) => getComputedStyle(input).appearance), 'none');
        }
        if (width === 390 && process.env.CREATE_EVENT_SCREENSHOT) {
          await form.getByLabel(labels.title, { exact: true }).fill('Encontro Tropical');
          await form.locator('textarea').fill('Uma noite de música, arte e encontros em Lisboa.');
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: process.env.CREATE_EVENT_SCREENSHOT, animations: 'disabled' });
        }

        await startDate.fill('');
        await startTime.fill('');
        for (const field of [startDate, startTime]) {
          assert.ok(await field.evaluate((input) => input.validity.valueMissing), 'Blank start values still fail native validation');
        }
        await scheduleLayout(schedule, width < 768);
        await startDate.fill('2028-09-27');
        assert.equal(await endDate.inputValue(), '2028-09-28', 'The start date still suggests the next morning');
        assert.equal(await endTime.inputValue(), '03:00');
        await startTime.fill('22:15');
        await endDate.fill('2028-09-28');
        await endTime.fill('06:30');
        assert.deepEqual(await Promise.all([startDate, startTime, endDate, endTime].map((field) => field.inputValue())),
          ['2028-09-27', '22:15', '2028-09-28', '06:30']);
        await scheduleLayout(schedule, width < 768);

        if (width < 768) {
          // Linux WebKit cannot reproduce the iOS picker itself. Force wide
          // native boxes and value content to exercise the paint/hit boundary.
          const stress = await page.addStyleTag({ content: `
            input:is([type=date], [type=time]),
            input:is([type=date], [type=time])::-webkit-date-and-time-value {
              min-inline-size: 24rem !important;
            }
          ` });
          await scheduleLayout(schedule, true, true);
          for (const field of [startDate, startTime, endDate, endTime]) {
            assert.ok(await field.evaluate((input) => {
              const box = input.parentElement;
              box.scrollIntoView({ block: 'center' });
              const bounds = box.getBoundingClientRect();
              const y = bounds.top + bounds.height / 2;
              return document.elementFromPoint(bounds.left + 8, y) === input
                && document.elementFromPoint(bounds.right + 4, y) !== input;
            }), 'The native control is only hittable inside its visible box');
            const border = await field.evaluate((input) => getComputedStyle(input.parentElement).borderColor);
            await field.focus();
            assert.ok(await field.evaluate((input, restingBorder) =>
              input.matches(':focus') && getComputedStyle(input.parentElement).borderColor !== restingBorder, border),
            'The native input receives focus and its visible box shows it');
            await scheduleLayout(schedule, true, true);
          }
          await stress.evaluate((style) => style.remove());
        }

        await zone.click();
        const zoneSearch = page.getByRole('combobox', { name: labels.searchZone });
        await zoneSearch.fill('Sao_Paulo');
        const zoneOption = page.getByRole('option', { name: 'America/Sao_Paulo', exact: true });
        await fits(zoneOption, width, width < 768);
        await zoneOption.click();
        assert.equal(await zone.getAttribute('aria-expanded'), 'false');
        assert.ok(await schedule.getByRole('button', { name: `${labels.zone}, America/Sao_Paulo`, exact: true }).isVisible());
        assert.equal(await startTime.inputValue(), '22:15', 'Choosing a zone preserves the entered wall time');

        if (width === 390 && language === 'pt' && process.env.EVENT_SCHEDULE_SCREENSHOT) {
          await zone.blur();
          await page.evaluate(() => document.fonts.ready);
          await schedule.evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
          const card = await schedule.boundingBox();
          const bar = await footer.boundingBox();
          assert.ok(card.y + card.height <= bar.y, 'The entire schedule card is above the sticky save bar for the capture');
          await schedule.screenshot({ path: process.env.EVENT_SCHEDULE_SCREENSHOT, animations: 'disabled' });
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
      const startTime = form.getByLabel('Hora de início', { exact: true });
      await startTime.fill('');
      await save.click();
      assert.ok(await startTime.evaluate((input) => input.validity.valueMissing && input === document.activeElement));
      assert.equal(api.saves.length, 1, 'Native required validation did not submit');
      await startTime.fill('22:00');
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

      const endDate = form.getByLabel('Data de fim', { exact: true });
      const endTime = form.getByLabel('Hora de fim', { exact: true });
      assert.equal(await endDate.inputValue(), '2027-04-23');
      assert.equal(await endTime.inputValue(), '06:00');
      await endDate.fill('');
      assert.ok(await endTime.isDisabled());
      assert.equal(await endTime.inputValue(), '');
      await form.getByRole('button', { name: /^Fuso horário,/ }).click();
      await page.getByRole('combobox', { name: 'Procurar fusos' }).fill('Sao_Paulo');
      await page.getByRole('option', { name: 'America/Sao_Paulo', exact: true }).click();
      await save.click();
      await footer.getByRole('status').getByText('Evento salvo.').waitFor();
      assert.equal(api.saves.length, 3);
      assert.equal(api.saves[2].timezone, 'America/Sao_Paulo');
      assert.equal(api.saves[2].dateStart, '2027-04-23T01:00:00.000Z');
      assert.equal(api.saves[2].dateEnd, '');
      assert.equal(api.saves[2].publish, false);
      await page.reload();
      await form.getByRole('button', { name: 'Fuso horário, America/Sao_Paulo', exact: true }).waitFor();
      assert.equal(await startTime.inputValue(), '22:00');
      assert.equal(await endDate.inputValue(), '');
      assert.ok(await endTime.isDisabled());
    } finally {
      await context.close();
    }
  });

  await t.test('the mobile Details card also fits for an existing published event', async () => {
    api.usePublishedFixture();
    const { context, page } = await openPage(browser, 390, 844, 'pt', false);
    try {
      await page.goto(`${origin}${detailPath}`);
      const schedule = page.locator('section').filter({ has: page.getByRole('heading', { name: copy.pt.schedule, exact: true }) });
      await schedule.waitFor();
      await scheduleLayout(schedule, true);
      assert.equal(await schedule.getByLabel(copy.pt.startTime, { exact: true }).inputValue(), '22:00');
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
