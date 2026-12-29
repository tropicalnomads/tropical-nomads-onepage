import assert from 'node:assert/strict';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';
import { captureInstallPrompt, installPlatform, requestInstall } from '../src/install-prompt.ts';

const iphone = { userAgent: 'iPhone', maxTouchPoints: 5 };
const android = { userAgent: 'Android', maxTouchPoints: 5 };
const desktop = { userAgent: 'Macintosh', maxTouchPoints: 0 };

it('offers installation only to mobile browser sessions', () => {
  assert.equal(installPlatform(iphone, true, false), 'ios');
  assert.equal(installPlatform({ ...desktop, maxTouchPoints: 5 }, true, false), 'ios');
  assert.equal(installPlatform(android, true, false), 'mobile');
  assert.equal(installPlatform(desktop, true, false), null);
  assert.equal(installPlatform(iphone, false, false), null);
  assert.equal(installPlatform({ ...iphone, standalone: true }, true, false), null);
  assert.equal(installPlatform(android, true, true), null);
});

function setup(pathname = '/', device = android, inBrowser = true) {
  const window = Object.assign(new EventTarget(), {
    location: { pathname },
    navigator: device,
    matchMedia: () => ({ matches: inBrowser }),
    __tnAdminInstall: { installed: false },
  });
  runInNewContext(captureInstallPrompt, { window });
  return window;
}

it('captures an early prompt and consumes it once on the click', async () => {
  const window = setup();
  let calls = 0;
  const prompt = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    async prompt() { calls++; return { outcome: 'dismissed' } as const; },
  });
  window.dispatchEvent(prompt);
  assert.equal(prompt.defaultPrevented, true);
  assert.equal(calls, 0);
  const result = requestInstall({ install: async () => assert.fail('A deferred prompt takes priority') }, window.__tnAdminInstall);
  assert.equal(calls, 1);
  assert.equal(await result, 'dismissed');
  assert.equal(await requestInstall({}, window.__tnAdminInstall), 'manual');
  assert.equal(calls, 1);
});

it('does not suppress the browser UI on desktop or away from the chooser', () => {
  for (const window of [setup('/events'), setup('/', desktop), setup('/', android, false)]) {
    const prompt = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => undefined });
    window.dispatchEvent(prompt);
    assert.equal(prompt.defaultPrevented, false);
  }
});

it('clears the deferred event when the browser reports installation', async () => {
  const window = setup();
  window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: () => assert.fail() }));
  window.dispatchEvent(new Event('appinstalled'));
  assert.equal(window.__tnAdminInstall.installed, true);
  assert.equal(await requestInstall({}, window.__tnAdminInstall), 'manual');
});

it('uses Navigator.install with its receiver and falls back on failure but not cancellation', async () => {
  const device = {
    async install() {
      assert.equal(this, device);
      return {};
    },
  };
  assert.equal(await requestInstall(device), 'accepted');
  assert.equal(await requestInstall({ install: async () => { throw new DOMException('', 'AbortError'); } }), 'dismissed');
  assert.equal(await requestInstall({ install: async () => { throw new DOMException('', 'DataError'); } }), 'manual');
  assert.equal(await requestInstall({}), 'manual');
});
