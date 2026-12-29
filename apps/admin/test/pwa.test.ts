import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import manifest from '../app/manifest.ts';
import { adminManifest, adminMetadata, adminViewport, appleTouchIcon } from '../src/pwa.ts';

const icons = [
  appleTouchIcon,
  ...adminManifest.icons.map((icon) => ({ url: icon.src, sizes: icon.sizes, type: icon.type })),
];

function assertPng(bytes: Buffer, sizes: string | undefined) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, sizes);
}

it('uses one stable, same-origin admin identity independently of login', () => {
  const { id, name, short_name, start_url, scope, display, theme_color, background_color } = manifest();
  assert.equal(id, '/tropical-nomads-admin');
  assert.equal(name, 'Tropical Nomads Admin');
  assert.equal(name, adminMetadata.title);
  assert.equal(short_name, adminMetadata.appleWebApp.title);
  assert.equal(start_url, '/');
  assert.equal(scope, '/');
  assert.equal(display, 'standalone');
  assert.equal(adminMetadata.appleWebApp.capable, true);
  assert.equal(adminMetadata.appleWebApp.statusBarStyle, 'black');
  assert.equal(adminViewport.viewportFit, 'auto');
  assert.equal(theme_color, '#042f2e');
  assert.equal(theme_color, adminViewport.themeColor);
  assert.equal(background_color, theme_color);
});

it('advertises the real branded PNGs at the expected sizes', () => {
  assert.deepEqual(icons.map(({ sizes }) => sizes), ['180x180', '192x192', '512x512', '512x512']);
  for (const { url, sizes, type } of icons) {
    assert.equal(type, 'image/png');
    assertPng(readFileSync(new URL(`../../web/public${url}`, import.meta.url)), sizes);
  }
});

const origin = process.env.ADMIN_PWA_TEST_URL;

it('serves install metadata and icons without a session while protecting admin pages', { skip: !origin }, async () => {
  const get = (path: string) => fetch(new URL(path, origin), {
    redirect: 'manual',
    headers: {
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
    },
  });
  for (const path of ['/', '/social', '/social/art/fixture', '/api/artist-booking-file']) {
    const response = await get(path);
    assert.equal(response.status, 307, path);
    assert.equal(new URL(response.headers.get('location') ?? '', origin).pathname, '/account/sign-in', path);
    assert.match(response.headers.get('cache-control') ?? '', /\bno-store\b/, path);
  }

  const login = await get('/account/sign-in');
  assert.equal(login.status, 200);
  assert.match(login.headers.get('cache-control') ?? '', /\bno-store\b/);
  const head = (await login.text()).split('</head>', 1)[0];
  assert.ok(head.includes('<link rel="manifest" href="/manifest.webmanifest"'), 'missing manifest in head');
  assert.ok(head.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"'), 'missing Apple icon in head');
  assert.ok(head.includes('<meta name="apple-mobile-web-app-capable" content="yes"'), 'missing legacy iOS capability');
  assert.ok(head.includes('<meta name="apple-mobile-web-app-status-bar-style" content="black"'), 'missing iOS status bar style');

  const response = await get('/manifest.webmanifest');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /^application\/manifest\+json\b/);
  assert.deepEqual(await response.json(), manifest());
  for (const { url, sizes } of icons) {
    const image = await get(url);
    assert.equal(image.status, 200, url);
    assert.match(image.headers.get('content-type') ?? '', /^image\/png\b/, url);
    assertPng(Buffer.from(await image.arrayBuffer()), sizes);
  }
});
