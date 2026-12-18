import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeRosterArtists, parseArtist } from '../src/schema/catalog.ts';

describe('roster merge', () => {
  it('fills an existing artist from the bookings roster without replacing a photo or bio', () => {
    const merged = mergeRosterArtists(
      [{ id: 'after-june', name: 'After June', bio: 'Already written', photo: '/artists/media/after-june', genres: ['Full-On'] }],
      [{
        slug: 'after-june',
        name: 'After June',
        role: 'Founder',
        base: 'Berlin, Germany',
        act: 'live',
        tier: 'founder',
        genres: ['Full-On'],
        bio: { en: 'Roster bio', pt: 'Biografia' },
        website: 'https://www.afterjunemusic.com',
        image: '/artists/after-june/avatar.png',
        links: { instagram: 'https://www.instagram.com/afterjunemusic/', youtube: 'https://www.youtube.com/@AfterJuneMusic' },
        sets: [{ label: 'Hipnodreams', href: 'https://www.youtube.com/watch?v=-H85pgjo0oA', badge: 'NEW' }],
      }],
    );
    const artist = merged[0];
    assert.equal(artist?.bio, 'Already written');
    assert.equal(artist?.bioPt, 'Biografia');
    assert.equal(artist?.photo, '/artists/media/after-june');
    assert.equal(artist?.role, 'Founder');
    assert.equal(artist?.act, 'live');
    const parsed = parseArtist(artist);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.value.sets?.[0]?.label, 'Hipnodreams');
      assert.equal(parsed.value.links?.youtube, 'https://www.youtube.com/@AfterJuneMusic');
    }
  });
});
