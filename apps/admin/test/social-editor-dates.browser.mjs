import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';

// Opt-in: use the production admin and API with a disposable user and post.
// NODE_PATH can point at an external Playwright install.
const require = createRequire(import.meta.url);
const { devices, webkit } = require('playwright');
const origin = new URL(process.env.SOCIAL_EDITOR_ORIGIN ?? 'http://127.0.0.1:4968');
const { SOCIAL_EDITOR_POST_ID: postId, SOCIAL_EDITOR_ADMIN_SUB: adminSub, ACCOUNT_SESSION_SECRET: secret } = process.env;
assert.equal(`${origin.protocol}//${origin.hostname}`, 'http://127.0.0.1', 'Run only against the loopback test app');
assert.ok(postId && adminSub && secret?.length >= 32, 'Set test post, user, and session secret');
const sessions = createSessionTools(() => secret);
const labels = {
  en: ['Publish date', 'Time', 'Artwork due', 'Review due'],
  pt: ['Data de publicação', 'Hora', 'Prazo da arte', 'Prazo da revisão'],
};
const fieldNames = ['scheduledOn', 'hour', 'artDueOn', 'reviewDueOn'];

async function measurements(panel) {
  return panel.evaluate((node, names) => {
    const form = node.querySelector('form');
    const dialog = node.closest('dialog');
    const rect = (element) => {
      const { x, y, right, bottom, width, height } = element.getBoundingClientRect();
      return { x, y, right, bottom, width, height };
    };
    const fields = names.map((name) => {
      const input = form.elements.namedItem(name);
      const label = input.labels[0];
      const box = input.parentElement === label ? input : input.parentElement;
      return { name, input: rect(input), label: rect(label), box: rect(box), type: input.type,
        overflow: getComputedStyle(box).overflowX, appearance: getComputedStyle(input).appearance,
        boxSizing: getComputedStyle(input).boxSizing };
    });
    return { fields, width: dialog.clientWidth, scrollWidth: dialog.scrollWidth };
  }, fieldNames);
}

function assertStacked({ fields, width, scrollWidth }) {
  assert.ok(scrollWidth <= width, `Horizontal editor overflow: ${scrollWidth} > ${width}`);
  for (const { name, label, box, input, type } of fields) {
    assert.ok(box.x >= 0 && box.right <= width, `${name}: control stays within overlay`);
    assert.ok(Math.abs(box.x - label.x) <= 1 && Math.abs(box.right - label.right) <= 1, `${name}: control fills row`);
    assert.ok(box.height >= 44, `${name}: 44px tap target`);
    assert.equal(type, name === 'hour' ? 'text' : 'date');
    assert.ok(Math.abs(input.y - box.y) <= 1, `${name}: input is at the top of its box`);
  }
  for (const [first, second] of [[fields[0], fields[1]], [fields[2], fields[3]]]) {
    assert.ok(first.box.bottom < second.label.y, `${first.name} does not cover ${second.name}`);
    assert.equal(first.box.x, second.box.x);
    assert.equal(first.box.right, second.box.right);
  }
}

test('Social editor native dates remain isolated in narrow production WebKit', async (t) => {
  const browser = await webkit.launch();
  t.after(() => browser.close());

  for (const [width, height, language, standalone, mobile] of [
    [320, 568, 'en', true, true], [390, 844, 'pt', true, true],
    [320, 568, 'pt', false, true], [390, 844, 'en', false, true],
    [844, 390, 'en', true, true], [1280, 900, 'en', false, false],
  ]) {
    await t.test(`${width}×${height} ${language} ${standalone ? 'simulated standalone' : 'browser'}`, async () => {
      const device = devices[mobile ? 'iPhone 13' : 'Desktop Safari'];
      const context = await browser.newContext({
        ...device, viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 1,
        locale: language === 'pt' ? 'pt-PT' : 'en-GB',
      });
      try {
        await context.addCookies([{ name: sessionCookieName, value: sessions.createSessionToken(adminSub), url: origin.origin }]);
        const attemptedWrites = [];
        await context.route('**/*', (route) => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.origin !== origin.origin) return route.abort();
          if (request.method() === 'GET') return route.continue();
          attemptedWrites.push(`${request.method()} ${url.pathname}`);
          return route.abort();
        });
        if (mobile) await context.addInitScript((installed) => {
          // Linux WebKit cannot install an iOS PWA. Model the reported standalone
          // state, keep the same CSS viewport, and separately stress native geometry.
          Object.defineProperty(navigator, 'standalone', { value: installed });
        }, standalone);
        const page = await context.newPage();
        await page.goto(new URL(`/social/${encodeURIComponent(postId)}`, origin).href);
        assert.equal(await page.evaluate(() => navigator.standalone ?? false), standalone);
        const panel = page.getByRole('tabpanel', { name: language === 'pt' ? 'Descrição' : 'Description' });
        await panel.waitFor();
        const fields = labels[language].map((label) => panel.getByLabel(label, { exact: true }));
        for (const field of fields) assert.ok(await field.inputValue(), 'native or text value is present');
        const before = await measurements(panel);
        if (!mobile) {
          const [date, time, art, review] = before.fields;
          assert.ok(date.box.right < time.box.x && art.box.right < review.box.x, 'Desktop still has adjacent columns');
          assert.notEqual(date.appearance, 'none', 'Desktop keeps its native date appearance');
          return;
        }

        assertStacked(before);
        for (const { name, appearance, overflow, boxSizing } of before.fields.filter(({ type }) => type === 'date')) {
          assert.equal(appearance, 'none', `${name}: only the mobile appearance is overridden`);
          assert.match(overflow, /^(clip|hidden)$/, `${name}: separate clipping box`);
          assert.equal(boxSizing, 'border-box');
        }

        if (process.env.SOCIAL_EDITOR_SCREENSHOT && width === 390 && language === 'en') {
          await panel.locator('summary').filter({ hasText: 'Post settings' }).click();
          await panel.locator('summary').filter({ hasText: 'Post settings' }).click();
          await page.getByRole('button', { name: 'Save post', exact: true }).scrollIntoViewIfNeeded();
          await page.screenshot({ path: process.env.SOCIAL_EDITOR_SCREENSHOT });
        }

        // A wide and tall native box at the geometry boundary observed on iOS,
        // plus an even wider internal value. This does not imitate the OS picker.
        await page.addStyleTag({ content: `
          dialog [role="tabpanel"] input[type="date"] {
            min-inline-size: 340px !important;
            min-block-size: 60px !important;
          }
          dialog [role="tabpanel"] input[type="date"]::-webkit-date-and-time-value {
            min-inline-size: 340px !important;
            max-inline-size: none !important;
          }
        ` });
        const stressed = await measurements(panel);
        assert.ok(stressed.fields.filter(({ type }) => type === 'date').every(({ input }) => input.width >= 340 && input.height >= 60));
        assertStacked(stressed);
        for (const date of [fields[0], fields[2], fields[3]]) {
          assert.ok(await date.evaluate((input) => {
            const box = input.parentElement;
            box.scrollIntoView({ block: 'center' });
            const { right, left, top, height } = box.getBoundingClientRect();
            const y = top + height / 2;
            return document.elementFromPoint(left + 8, y) === input && document.elementFromPoint(right + 4, y) !== input;
          }), 'A stretched native control remains tappable inside its box only');
        }

        const newValues = ['2027-12-29', '21:15', '2027-12-25', '2027-12-27'];
        for (const [index, field] of fields.entries()) {
          await field.fill(newValues[index]);
          assert.ok(await field.evaluate((input) => input.validity.valid));
        }
        const serialized = await panel.locator('form').evaluate((form, names) => {
          const values = new FormData(form);
          return names.map((name) => values.get(name));
        }, fieldNames);
        assert.deepEqual(serialized, newValues);
        for (const dueDate of [fields[2], fields[3]]) {
          await dueDate.fill('');
          assert.ok(await dueDate.evaluate((input) => input.validity.valueMissing));
        }
        await fields[2].evaluate((input) => { input.closest('details').open = false; });
        await page.getByRole('button', { name: language === 'pt' ? 'Guardar post' : 'Save post', exact: true }).click();
        assert.ok(await fields[2].isVisible(), 'Native validation reopens collapsed settings');
        assert.deepEqual(attemptedWrites, [], 'Native validation blocks submission');
      } finally {
        await context.close();
      }
    });
  }
});
