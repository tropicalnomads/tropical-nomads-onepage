import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const server = new URL('../.next/server/app/', import.meta.url);
const socialRoutes = [
  'social/page.js.nft.json',
  'social/[postId]/page.js.nft.json',
  '@postBrief/(.)social/[postId]/page.js.nft.json',
];

test('Social SSR traces do not depend on Turbopack’s external S3 alias', () => {
  for (const route of socialRoutes) {
    const { files } = JSON.parse(readFileSync(new URL(route, server), 'utf8'));
    const aliases = files.filter((file) => /(?:^|\/)node_modules\/@aws-sdk\/client-s3-[a-f0-9]+(?:\/|$)/i.test(file));
    assert.deepEqual(aliases, [], route);
  }
});
