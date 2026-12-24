import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SocialPost } from 'tropical-nomads-shared';
import { buildPartyExport, buildPostExport, crc32, zipStore } from '../src/social-export.ts';

const post = {
  id: 'post-1', version: 1, partyId: 'geral', brand: '@tropicalnomads.events',
  accounts: ['@tropicalnomads.events'], collabAccounts: ['@psy.groove'],
  type: 'custom', kind: 'feed', medium: 'static', name: 'Merry Christmas Post',
  scheduledOn: '2026-12-25', hour: '18:00', timezone: 'Europe/Dublin',
  caption: 'Merry Christmas\n\n#TropicalNomads', status: 'approved', designer: 'Júlio',
  artDueOn: '2026-12-25', reviewDueOn: '2026-12-25', imported: false,
  channels: ['instagram', 'facebook'], createdAt: '', updatedAt: '',
} satisfies SocialPost;

describe('social export', () => {
  it('packs markdown, json, and artwork into a stored zip', () => {
    const image = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
    const pack = buildPostExport(post, [{ format: 'post', contentType: 'image/jpeg', bytes: image, version: 2 }]);
    assert.equal(pack.zipName, 'Merry-Christmas-Post.zip');
    assert.deepEqual(pack.files.map((file) => file.name), ['post.md', 'post.json', 'post.jpg']);
    const markdown = new TextDecoder().decode(pack.files[0]?.bytes);
    const json = JSON.parse(new TextDecoder().decode(pack.files[1]?.bytes)) as { description: string; artwork: { post: string } };
    assert.match(markdown, /Merry Christmas/);
    assert.match(markdown, /post\.jpg/);
    assert.equal(json.description, post.caption);
    assert.equal(json.artwork.post, 'post.jpg');
    const zip = zipStore(pack.files);
    assert.equal(zip[0], 0x50);
    assert.equal(zip[1], 0x4b);
    assert.equal(crc32(image) > 0, true);
    assert.equal(new TextDecoder().decode(zip).includes('post.md'), true);
  });

  it('packs every party post into one campaign zip', () => {
    const image = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
    const later = { ...post, id: 'post-2', name: 'Lineup', scheduledOn: '2026-12-26' };
    const pack = buildPartyExport('Dublin Night', [
      { post: later, assets: [] },
      { post, assets: [{ format: 'post', contentType: 'image/jpeg', bytes: image, version: 1 }] },
    ]);
    assert.equal(pack.zipName, 'Dublin-Night-social.zip');
    assert.equal(pack.files[0]?.name, 'campaign.md');
    assert.equal(pack.files[1]?.name, 'campaign.json');
    assert.equal(pack.files.some((file) => file.name === 'posts/01-2026-12-25-Merry-Christmas-Post/post.jpg'), true);
    const markdown = new TextDecoder().decode(pack.files[0]?.bytes);
    assert.match(markdown, /Schedule every post/);
    assert.match(markdown, /Merry Christmas Post/);
    assert.match(markdown, /Lineup/);
  });
});
