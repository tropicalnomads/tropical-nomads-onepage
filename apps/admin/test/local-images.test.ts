import assert from 'node:assert/strict';
import { it } from 'node:test';
import { adminImageRewrites } from '../src/image-rewrites.ts';
import { apiImageResponse, catalogAssetResponse } from '../src/local-images.ts';

it('reads event flyers from disk while developing the admin app', async () => {
  const image = await catalogAssetResponse('banners', '118352.jpg');
  const bytes = new Uint8Array(await image.arrayBuffer());
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/jpeg');
  assert.equal(bytes[0], 0xff);
  assert.equal(bytes[1], 0xd8);
  assert.equal((await catalogAssetResponse('banners', '../events.json')).status, 404);
});

it('does not send local admin images through the public website', () => {
  assert.deepEqual(adminImageRewrites('development'), []);
  assert.deepEqual(adminImageRewrites(undefined), []);
  const production = adminImageRewrites('production').map((rewrite) => rewrite.destination);
  assert.equal(production.some((destination) => destination.includes('127.0.0.1')), false);
  assert.ok(production.includes('https://www.tropical-nomads.com/catalog-assets/:path*'));
  assert.ok(production.includes('https://www.tropical-nomads.com/artists/media/:path*'));
});

it('turns an API image payload into image bytes', async () => {
  const previous = process.env.API_BASE_URL;
  process.env.API_BASE_URL = 'http://images.test';
  const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64');
  const original = globalThis.fetch;
  globalThis.fetch = (async (input) => {
    assert.equal(String(input), 'http://images.test/event-image/party-1');
    return new Response(JSON.stringify({ contentType: 'image/png', bytes: payload }));
  }) as typeof fetch;
  try {
    const image = await apiImageResponse('/event-image', 'party-1', /^[A-Za-z0-9_-]{1,80}$/);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert.deepEqual(new Uint8Array(await image.arrayBuffer()), new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    assert.equal((await apiImageResponse('/event-image', '../secret', /^[A-Za-z0-9_-]{1,80}$/)).status, 404);
  } finally {
    globalThis.fetch = original;
    if (previous === undefined) {
      delete process.env.API_BASE_URL;
    } else {
      process.env.API_BASE_URL = previous;
    }
  }
});
