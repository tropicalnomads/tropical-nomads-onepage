import assert from 'node:assert/strict';
import { it } from 'node:test';
import { handOffPostLink, socialPostLink } from '../src/social-post-share.ts';

it('builds the absolute protected post URL, without tab, query or fragment state', () => {
  const origin = 'https://admin.example.test';
  assert.equal(socialPostLink(`${origin}/social/previous?tab=publish#artwork`, 'social-0123'), `${origin}/social/social-0123`);
  assert.equal(socialPostLink('http://127.0.0.1:3200', 'a/b?#c'), 'http://127.0.0.1:3200/social/a%2Fb%3F%23c');
});

it('synchronously shares only the link and distinguishes cancellation from a denied share', async () => {
  const calls: ShareData[] = [];
  const url = 'https://admin.example.test/social/social-0123';
  const result = handOffPostLink(async (payload) => { calls.push(payload); }, url);
  assert.deepEqual(calls, [{ url }]);
  assert.equal(await result, 'opened');
  assert.equal(await handOffPostLink(() => Promise.reject(new DOMException('Dismissed', 'AbortError')), url), 'cancelled');
  assert.equal(await handOffPostLink(() => Promise.reject(new DOMException('Blocked', 'NotAllowedError')), url), 'blocked');
});
