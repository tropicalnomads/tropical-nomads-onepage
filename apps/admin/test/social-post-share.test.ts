import assert from 'node:assert/strict';
import { it } from 'node:test';
import { handOffPost, postShareData, readShareArtwork, selectShareArtwork } from '../src/social-post-share.ts';

it('chooses the saved artwork for the post format and falls back when that size is missing', () => {
  const all = { post: 'feed image', story: 'story image', motion: 'video' };
  assert.equal(selectShareArtwork('feed', all), all.post);
  assert.equal(selectShareArtwork('carousel', all), all.post);
  assert.equal(selectShareArtwork('story', all), all.story);
  assert.equal(selectShareArtwork('reel', all), all.motion);
  assert.equal(selectShareArtwork('reel', { post: all.post, story: all.story }), all.post);
  assert.equal(selectShareArtwork('story', {}), undefined);
});

it('hands off only saved caption and allowed file, or text alone when file sharing is blocked', () => {
  const file = new File(['jpeg'], 'social-artwork.jpg', { type: 'image/jpeg' });
  const caption = 'Hey!\n\n#TropicalNomads';
  assert.deepEqual(postShareData(caption, file, () => true), { text: caption, files: [file] });
  assert.deepEqual(postShareData(caption, file, () => false), { text: caption });
  assert.deepEqual(postShareData(caption, file, () => { throw new Error('Unsupported'); }), { text: caption });
  assert.deepEqual(postShareData(caption, file), { text: caption });
  assert.deepEqual(postShareData(caption), { text: caption });
  assert.deepEqual(postShareData(' ', file, () => true), { files: [file] });
  assert.equal(postShareData('\n  '), undefined);
});

it('copies a nonempty authorized response into a generic filename; rejects HTML, HTTP errors, empty and oversized responses', async () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
  const headers = { 'content-type': 'image/jpeg', 'content-disposition': 'attachment; filename="private-draft-id.jpg"' };
  const file = await readShareArtwork(new Response(jpeg, { headers }), 'image/jpeg');
  assert.equal(file.name, 'social-artwork.jpg');
  assert.equal(file.type, 'image/jpeg');
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), jpeg);
  await assert.rejects(() => readShareArtwork(new Response('signed out', { headers: { 'content-type': 'text/html' } }), 'image/jpeg'));
  await assert.rejects(() => readShareArtwork(new Response(jpeg, { status: 404, headers }), 'image/jpeg'));
  await assert.rejects(() => readShareArtwork(new Response('', { headers }), 'image/jpeg'));
  await assert.rejects(() => readShareArtwork(new Response(jpeg, { headers: { ...headers, 'content-length': '12000001' } }), 'image/jpeg'));
  let cancelled = false;
  const oversized = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(12_000_001)); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(() => readShareArtwork(new Response(oversized, { headers }), 'image/jpeg'), /too large/);
  assert.equal(cancelled, true);
});

it('starts the native handoff synchronously and distinguishes cancellation from a denied share', async () => {
  const calls: ShareData[] = [];
  const data = { text: 'Ready to share' };
  const result = handOffPost(async (payload) => { calls.push(payload); }, data);
  assert.deepEqual(calls, [data]);
  assert.equal(await result, 'opened');
  assert.equal(await handOffPost(() => Promise.reject(new DOMException('Dismissed', 'AbortError')), data), 'cancelled');
  assert.equal(await handOffPost(() => Promise.reject(new DOMException('Blocked', 'NotAllowedError')), data), 'blocked');
});
