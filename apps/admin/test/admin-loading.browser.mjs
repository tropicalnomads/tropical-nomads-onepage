import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';

// Opt-in from the repository root. Start the companion fixture separately:
//   export PATH=/exec-daemon:$PATH # Node 24 on the cloud VM
//   export ACCOUNT_SESSION_SECRET=admin-loading-browser-fixtures-only-never-use-on-a-real-service
//   node apps/admin/test/admin-loading.fixture.mjs
// Build and start the production admin with API_BASE_URL=http://127.0.0.1:4967
// and the same secret: `pnpm --filter tropical-nomads-admin build`, then
// `pnpm --filter tropical-nomads-admin exec next start --hostname 127.0.0.1 --port 4968`.
// Run `node --test apps/admin/test/admin-loading.browser.mjs`; NODE_PATH can
// point at an external Playwright install. Set ADMIN_LOADING_SCREENSHOT to capture.
// The fixture prints its fresh operational root. Export that path as
// TROPICAL_NOMADS_OPERATIONAL_ROOT when starting Next; leave DB credentials empty.
const require = createRequire(import.meta.url);
const { devices, webkit } = require('playwright');
const origin = new URL(process.env.ADMIN_LOADING_ORIGIN ?? 'http://127.0.0.1:4968');
const proxy = new URL(process.env.ADMIN_LOADING_PROXY ?? 'http://127.0.0.1:4967');
const secret = 'admin-loading-browser-fixtures-only-never-use-on-a-real-service';
assert.equal(process.env.ACCOUNT_SESSION_SECRET, secret);
for (const url of [origin, proxy]) assert.equal(`${url.protocol}//${url.hostname}`, 'http://127.0.0.1');
const sessions = createSessionTools(() => secret);
const postUrl = '/social/loading-fixture-post';
const routePending = '[data-admin-route-loading]';
const linkPending = '[data-admin-link-pending]';
const timeout = 7_000;
const runId = Date.now().toString(36);

const labels = {
  en: {
    events: 'Events overview', workspace: 'Switch workspace', chooser: 'Admin workspaces',
    years: 'Year', eventSections: 'Event sections', load: 'Loading…', work: 'Working…',
    menu: 'Menu', social: 'Social Media', socialLoad: 'Loading campaigns…', error: 'Couldn’t load the page',
    authError: 'Couldn’t verify the session', retry: 'Try again',
    denied: 'This account cannot open the admin.', door: 'Your events',
    saving: 'Saving…', saved: 'Post saved.',
    newPost: 'New post', creating: 'Creating…',
  },
  pt: {
    events: 'Visão geral de eventos', workspace: 'Trocar de área', chooser: 'Áreas do admin',
    years: 'Ano', eventSections: 'Seções do evento', load: 'A carregar…', work: 'A processar…',
    menu: 'Menu', social: 'Redes sociais', socialLoad: 'A carregar campanhas…', error: 'Não foi possível carregar a página',
    authError: 'Não foi possível verificar a sessão', retry: 'Tentar novamente',
    denied: 'Esta conta não abre o admin.', door: 'Seus eventos',
    saving: 'A guardar…', saved: 'Post guardado.',
    newPost: 'Novo post', creating: 'A criar…',
  },
};

async function fixture(value) {
  const result = await fetch(new URL('/fixture', proxy), {
    method: value === undefined ? 'GET' : 'POST',
    headers: { 'x-fixture-key': secret },
    body: value === undefined ? undefined : JSON.stringify(value),
    signal: AbortSignal.timeout(timeout),
  });
  assert.ok(result.ok, `Fixture control: ${result.status}`);
  return result.json();
}

async function poll(check, description) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await delay(25);
  }
  assert.fail(description);
}

async function hold(action) {
  const after = await fixture({ action, mode: 'hold' });
  const trace = async () => (await fixture()).traces.slice(after).find((row) => row.action === action && row.held);
  const outstanding = async () => {
    const row = await poll(trace, `${action} did not reach the Hono proxy`);
    assert.equal(row.released, undefined, `${action} was already released`);
    assert.equal(row.status, undefined, `${action} already had a response`);
    return row;
  };
  return {
    outstanding,
    async finish() {
      const { started } = await outstanding();
      await delay(Math.max(0, 1_250 - (Date.now() - started)));
      const row = await outstanding();
      assert.ok(Date.now() - row.started >= 1_200, `${action} was observed outstanding for at least 1.2s`);
      await fixture(null);
      const done = await poll(async () => {
        const row = await trace();
        return row?.status ? row : null;
      }, `No response for ${action} after release`);
      assert.equal(done.status, 200, `${action} failed in the real Hono API`);
    },
    async assertSingleCall() {
      assert.equal((await fixture()).traces.slice(after).filter((row) => row.action === action).length, 1, `${action} was sent more than once`);
    },
  };
}

async function makeContext(browser, viewport, language, mobile, role) {
  const context = await browser.newContext({
    ...devices[mobile ? 'iPhone 13' : 'Desktop Safari'],
    viewport, screen: viewport, deviceScaleFactor: 1,
    locale: language === 'pt' ? 'pt-PT' : 'en-GB',
    serviceWorkers: 'block', reducedMotion: viewport.width === 320 ? 'reduce' : 'no-preference',
  });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    // Even same-origin requests for these paths can hit production rewrites.
    if (url.origin !== origin.origin || /^\/(?:catalog-assets|events\/media|shop\/media|artists\/media|_next\/image)(?:\/|$)/.test(url.pathname)) {
      return route.abort();
    }
    return route.continue();
  });
  if (role) await context.addCookies([{
    name: sessionCookieName, value: sessions.createSessionToken(`browser-${role}`), url: origin.origin,
  }]);
  if (mobile) await context.addInitScript(() => {
    // Linux WebKit cannot install an iOS PWA; model the reported state.
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  return context;
}

async function inAdminPage(browser, viewport, language, mobile, run) {
  const context = await makeContext(browser, viewport, language, mobile, 'admin');
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(timeout);
    await run(page);
  } finally {
    await fixture(null);
    await context.close();
  }
}

async function shown(page, selector, text) {
  try {
    await page.waitForFunction(({ selector, text }) => [...document.querySelectorAll(selector)].some((node) =>
      (!text || node.textContent.includes(text)) && node.getBoundingClientRect().width > 0 &&
      getComputedStyle(node).visibility === 'visible' && Number(getComputedStyle(node).opacity) > 0.9,
    ), { selector, text }, { polling: 25 });
  } catch (error) {
    const observed = await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => ({
      text: node.textContent, width: node.getBoundingClientRect().width,
      opacity: getComputedStyle(node).opacity, visibility: getComputedStyle(node).visibility,
    })));
    throw new Error(`Did not see ${text ?? selector}: ${JSON.stringify(observed)}`, { cause: error });
  }
}

async function noHints(page) {
  await page.locator(`${routePending}, ${linkPending}`).first().waitFor({ state: 'detached' });
}

async function observeQuickReturn(page, shellHeader, text) {
  const home = shellHeader.getByRole('link', { name: text.workspace, exact: true });
  await home.evaluate((link, selector) => {
    link.addEventListener('click', () => {
      const start = performance.now();
      const probe = { painted: false, elapsed: undefined };
      window.pendingProbe = probe;
      function frame() {
        probe.painted ||= [...document.querySelectorAll(selector)].some((node) =>
          node.getClientRects().length > 0 && Number(getComputedStyle(node).opacity) > 0 &&
          getComputedStyle(node).visibility === 'visible');
        if (location.pathname === '/' && document.querySelector('main.admin-workspace-chooser')?.getClientRects().length) {
          probe.elapsed = performance.now() - start;
          return;
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }, { once: true });
  }, `${routePending}, ${linkPending}`);
  await home.click();
  await page.waitForFunction(() => window.pendingProbe?.elapsed !== undefined);
  await noHints(page);
  return page.evaluate(() => window.pendingProbe);
}

async function checkRole(browser, viewport, language, mobile, role, text) {
  const context = await makeContext(browser, viewport, language, mobile, role);
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(timeout);
    await page.goto(new URL('/events', origin).href);
    if (!role) {
      await page.waitForURL(/\/account\/sign-in/);
    } else {
      await page.waitForURL(origin.origin + '/');
      await page.getByRole('heading', { name: role === 'door' ? text.door : text.denied, exact: true }).waitFor();
    }
    assert.equal(await page.locator('[data-admin-area="events"]').count(), 0, 'Non-admin never sees admin workspace chrome');
    if (role === 'door') assert.equal(await page.locator('[data-admin-area="door"]').count(), 1);
    await noHints(page);
  } finally {
    await context.close();
  }
}

async function checkRetry(page, text, action) {
  const session = action === 'session-profile';
  const after = await fixture({ action, mode: 'fail' });
  await page.goto(new URL('/events?year=2027', origin).href);
  const heading = page.getByRole('heading', { name: text.events, exact: true });
  await page.getByRole('heading', { name: session ? text.authError : text.error, exact: true }).waitFor();
  assert.ok((await fixture()).traces.slice(after).some((row) => row.action === action && row.status === 503));
  if (session) {
    assert.equal(await page.locator('[data-admin-area="events"]').count(), 0, 'Auth failure does not expose admin chrome');
    assert.equal(await heading.count(), 0, 'Auth failure does not expose protected content');
  }
  const retry = await hold(action);
  const retryButton = page.getByRole('button', { name: text.retry, exact: true });
  await retryButton.click();
  await retry.outstanding();
  await page.getByRole('status').filter({ hasText: text.load }).first().waitFor({ state: 'attached' });
  await retry.finish();
  await heading.waitFor();
  await noHints(page);
}

async function verifyMutation(page, button, workLabel, action) {
  const form = button.locator('xpath=ancestor::form');
  const invalid = await form.evaluate((node) =>
    [...node.elements].filter((field) => field.validity && !field.validity.valid)
      .map((field) => `${field.name}: ${field.validationMessage}`));
  assert.deepEqual(invalid, [], `${action}: browser accepted the fixture fields`);
  const pending = await hold(action);
  await button.click();
  await pending.outstanding();
  assert.ok(await button.isDisabled(), `${action}: disable the submit while pending`);
  await button.getByRole('status').filter({ hasText: workLabel }).waitFor({ state: 'attached' });
  // Dispatch a second submit even if the disabled button would suppress clicks.
  await button.evaluate((node) => node.form.requestSubmit(node));
  await pending.finish();
  return pending;
}

async function savePost(page, text, language) {
  const caption = `Browser fixture caption ${runId} ${language}`;
  const path = `${postUrl}-${language}`;
  await page.goto(new URL(path, origin).href);
  const captionField = page.getByRole('dialog', { name: 'Post', exact: true }).locator('textarea[name="caption"]');
  await captionField.waitFor();
  await captionField.focus();
  await captionField.press('ControlOrMeta+a');
  await captionField.pressSequentially(caption);
  assert.equal(await captionField.evaluate((field) => new FormData(field.form).get('caption')), caption);
  const save = page.locator('button[value="save-post"]');
  const saving = await verifyMutation(page, save, text.saving, 'save-social-post');
  await page.getByText(text.saved, { exact: true }).waitFor();
  await saving.assertSingleCall();
  await page.reload();
  assert.equal(await captionField.inputValue(), caption);
}

async function createDraft(page, text, language) {
  await page.goto(new URL('/social', origin).href);
  await page.getByRole('button', { name: text.newPost, exact: true }).click();
  const draftTitle = `Loading Fixture Draft ${runId} ${language}`;
  const draft = page.getByRole('dialog', { name: text.newPost });
  await draft.locator('input[name="name"]').fill(draftTitle);
  const creating = await verifyMutation(page, draft.locator('button[type="submit"]'), text.creating, 'add-social-post');
  await page.waitForURL(/\/social\/(?!loading-fixture-post)[^/]+$/);
  await page.getByRole('dialog', { name: 'Post', exact: true }).getByRole('heading', { name: draftTitle }).waitFor();
  await creating.assertSingleCall();
}

async function addTask(page, text, language, productionId) {
  const taskTitle = `Fixture task ${runId} ${language}`;
  await page.goto(new URL(`/production/${productionId}?part=tasks`, origin).href);
  await page.locator('input[name="title"]').last().fill(taskTitle);
  const wallet = page.locator('select[name="ownerWalletId"]').last();
  await wallet.selectOption({ index: 1 });
  const taskSubmit = page.locator('form:has(input[name="intent"][value="add-task"]) button[type="submit"]');
  const task = await verifyMutation(page, taskSubmit, text.work, 'change-production');
  await page.getByRole('heading', { name: taskTitle }).waitFor();
  await task.assertSingleCall();
}

async function addFriendParty(page, text, language) {
  const partyTitle = `Fixture friend party ${runId} ${language}`;
  await page.goto(new URL('/bookings/parties/new', origin).href);
  await page.locator('input[name="title"]').fill(partyTitle);
  await page.locator('input[name="startsOn"]').fill('2027-04-04');
  await page.locator('input[name="endsOn"]').fill('2027-04-05');
  await page.locator('input[name="city"]').fill('Berlin');
  await page.locator('select[name="isoCountry"]').selectOption('DE');
  const saveParty = page.locator('form:has(input[name="intent"][value="save-friend"]) button[type="submit"]');
  const party = await verifyMutation(page, saveParty, text.work, 'save-friend-party');
  await page.getByRole('heading', { name: partyTitle }).waitFor();
  await party.assertSingleCall();
}

test('Authenticated admin loading in production WebKit', async (t) => {
  const { productionId } = await fixture();
  const browser = await webkit.launch();
  t.after(() => browser.close());
  for (const [width, height, mobile] of [[320, 568, true], [390, 844, true], [1280, 900, false]]) {
    for (const language of ['en', 'pt']) {
      const description = `${width}×${height} ${language} ${mobile ? 'simulated standalone' : 'desktop'}`;
      const text = labels[language];
      const viewport = { width, height };
      await t.test(`${description}: first load`, () =>
        inAdminPage(browser, viewport, language, mobile, async (page) => {
          const auth = await hold('session-profile');
          const firstLoad = page.goto(new URL('/events?year=2027', origin).href, { waitUntil: 'commit' });
          firstLoad.catch(() => {}); // Await after observing the stream.
          await auth.outstanding();
          await shown(page, routePending, text.load);
          await auth.outstanding();
          assert.equal(await page.locator('[data-admin-area="events"]').count(), 0, 'No admin chrome before authorization');
          await auth.finish();
          await firstLoad;
          await page.getByRole('heading', { name: text.events, exact: true }).waitFor();
          await noHints(page);
          assert.equal(await page.evaluate(() => navigator.standalone ?? false), mobile);
        }));
      await t.test(`${description}: navigation`, () =>
        inAdminPage(browser, viewport, language, mobile, async (page) => {
          await page.goto(new URL('/events?year=2027', origin).href);
          await page.getByRole('heading', { name: text.events, exact: true }).waitFor();
          const yearNav = page.getByRole('navigation', { name: text.years, exact: true });
          const socialHeading = page.getByRole('heading', { name: text.social, exact: true });
          const shellHeader = page.locator('[data-admin-area] > header');
          await noHints(page);
          await page.evaluate(({ selector, text }) => {
            const watch = new MutationObserver(() => {
              const hint = [...document.querySelectorAll(selector)].find((node) => node.textContent.includes(text));
              if (!hint) return;
              window.firstSocialHintOpacity = getComputedStyle(hint).opacity;
              watch.disconnect();
            });
            watch.observe(document.body, { childList: true, subtree: true, characterData: true });
          }, { selector: routePending, text: text.socialLoad });
          if (mobile) await shellHeader.locator('summary').filter({ hasText: text.menu }).click();
          const slow = await hold('list-social');
          await page.getByRole('link', { name: text.social, exact: true }).click();
          await slow.outstanding();
          await shown(page, routePending, text.socialLoad);
          assert.equal(await page.evaluate(() => window.firstSocialHintOpacity), '0', 'The held Social route starts with a hidden skeleton');
          await page.locator('[data-admin-area="events"]').waitFor();
          if (width === 320) {
            const icon = page.locator(`${routePending} svg`).first();
            assert.deepEqual(await icon.evaluate((node) => ({
              reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
              animation: getComputedStyle(node).animationName,
            })), { reduced: true, animation: 'none' }, 'Reduced motion shows the indicator without spinning');
          }
          if (process.env.ADMIN_LOADING_SCREENSHOT && width === 390 && language === 'en') {
            const { started } = await slow.outstanding();
            await delay(Math.max(0, 1_000 - (Date.now() - started)));
            await shown(page, routePending, text.socialLoad);
            await page.screenshot({ path: process.env.ADMIN_LOADING_SCREENSHOT });
            await slow.outstanding();
            t.diagnostic('Screenshot captured while list-social was held before forwarding to Hono');
          }
          await slow.finish();
          await socialHeading.waitFor();
          await noHints(page);

          if (width === 390) {
            await page.goto(new URL('/events?year=2027', origin).href);
            const year = yearNav.locator('a:not([aria-current])').first();
            const href = await year.getAttribute('href');
            const filter = await hold('admin-parties');
            await year.click({ noWaitAfter: true });
            await filter.outstanding();
            await shown(page, routePending, text.load);
            await filter.finish();
            await page.waitForURL(new URL(href, origin).href);
            await yearNav.locator(`[aria-current="page"][href="${href}"]`).waitFor();
            await noHints(page);
          }

          // A newer event-section click must win while its predecessor is still
          // outstanding. The standalone-sized menu and desktop sidebar both use AdminLink.
          const base = `/production/${productionId}`;
          await page.goto(new URL(base, origin).href);
          await page.getByRole('heading', { name: 'Loading Fixture Event', exact: true }).waitFor();
          if (mobile) await page.locator('summary').filter({ hasText: text.eventSections }).click();
          const nav = page.getByRole('navigation', { name: text.eventSections });
          const tasks = nav.locator(`[href="${base}?part=tasks"]`);
          const logistics = nav.locator(`[href="${base}?part=logistics"]`);
          const sections = await hold('list-productions');
          await tasks.click();
          await sections.outstanding();
          await shown(page, `[href="${base}?part=tasks"] ${linkPending}`);
          await logistics.click();
          await sections.outstanding();
          await sections.finish();
          await page.waitForURL(new URL(`${base}?part=logistics`, origin).href);
          await page.locator(`[aria-current="page"][href="${base}?part=logistics"]`).first().waitFor({ state: 'attached' });
          await noHints(page);

          // Only judge routes completed within the reveal delay.
          const quickTimes = [];
          for (let attempt = 0; attempt < 3; attempt++) {
            await page.goto(new URL('/social', origin).href);
            await socialHeading.waitFor();
            await noHints(page);
            if (mobile) await shellHeader.locator('summary').filter({ hasText: text.menu }).click();
            const quick = await observeQuickReturn(page, shellHeader, text);
            quickTimes.push(quick.elapsed);
            await page.getByRole('navigation', { name: text.chooser, exact: true }).waitFor();
            if (quick.elapsed < 160) {
              assert.equal(quick.painted, false, 'A quick in-app visit never paints feedback');
              t.diagnostic(`${description}: workspace chooser painted in ${Math.round(quick.elapsed)}ms without feedback`);
              break;
            }
          }
          if (!quickTimes.some((ms) => ms < 160)) {
            t.diagnostic(`No sub-160ms workspace chooser sample (${quickTimes.map(Math.round).join(', ')}ms); verified hidden-on-insertion on held Social instead`);
          }
        }));
    }
  }
  for (const language of ['en', 'pt']) {
    const text = labels[language];
    const viewport = { width: 390, height: 844 };
    await t.test(`Direct access for signed-out, denied and door profiles (${language})`, async () => {
      for (const role of [undefined, 'user', 'door']) await checkRole(browser, viewport, language, true, role, text);
    });
    for (const action of ['admin-parties', 'session-profile']) {
      await t.test(`Failure and retry for ${action} (${language})`, () =>
        inAdminPage(browser, viewport, language, true, (page) => checkRetry(page, text, action)));
    }
  }
  for (const [language, viewport, mobile] of [
    ['pt', { width: 390, height: 844 }, true],
    ['en', { width: 1280, height: 900 }, false],
  ]) {
    for (const [name, run] of [
      ['Social save', savePost], ['Social draft creation', createDraft],
      ['Events task creation', addTask], ['Bookings friend party creation', addFriendParty],
    ]) {
      await t.test(`${name} (${language})`, () =>
        inAdminPage(browser, viewport, language, mobile, (page) => run(page, labels[language], language, productionId)));
    }
  }
});
