import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { artistFromCatalog } from '../src/lib/roster.ts';

describe('catalog roster', () => {
  it('maps a catalog artist onto the bookings profile and skips artists outside the roster', () => {
    const artist = artistFromCatalog({
      id: 'shivaion',
      name: 'Shivaion',
      role: 'Co-Founder',
      tier: 'founder',
      act: 'live',
      bio: 'English bio',
      bioPt: 'Bio em português',
      photo: '/artist-portraits/shivaion.webp',
      instagram: 'https://www.instagram.com/shivaionmusic',
      links: { facebook: 'https://www.facebook.com/shivaionmusic/' },
      sets: [{ label: 'Fuinneamh 2024', href: 'https://www.youtube.com/watch?v=B0ZK_4UI3DU' }],
    });
    assert.equal(artist?.slug, 'shivaion');
    assert.equal(artist?.bio.pt, 'Bio em português');
    assert.equal(artist?.image, '/artist-portraits/shivaion.webp');
    assert.equal(artist?.links.facebook, 'https://www.facebook.com/shivaionmusic/');
    assert.equal(artist?.sets?.[0]?.label, 'Fuinneamh 2024');
    assert.equal(artistFromCatalog({ id: 'guest', name: 'Guest', tier: undefined }), undefined);
  });
});
