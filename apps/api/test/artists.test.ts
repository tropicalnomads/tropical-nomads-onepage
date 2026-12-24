import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { patchArtistPressKit, readArtistSave, withProfile } from '../src/artists.ts';

describe('artist country', () => {
  it('keeps the country name and its code', () => {
    const saved = readArtistSave({ name: 'After June', country: 'Brazil', isoCountry: 'br', genres: ['Full-On'] });
    assert.equal(saved.country, 'Brazil');
    assert.equal(saved.isoCountry, 'BR');
  });

  it('leaves an omitted code unchanged and clears an empty code', () => {
    assert.equal(readArtistSave({ name: 'After June', country: 'Brazil', genres: [] }).isoCountry, undefined);
    assert.equal(readArtistSave({ name: 'After June', country: '', isoCountry: '', genres: [] }).isoCountry, '');
  });

  it('replaces a stored flag when the country changes', () => {
    const saved = readArtistSave({ name: 'After June', country: 'American Samoa', isoCountry: 'AS', genres: [] });
    const next = withProfile({ id: 'after-june', name: 'After June', country: 'BR', isoCountry: 'BR', countryFlag: '🇧🇷' }, saved);
    assert.equal(next.country, 'American Samoa');
    assert.equal(next.isoCountry, 'AS');
    assert.equal(next.countryFlag, 'AS');
    const cleared = withProfile(next, readArtistSave({ name: 'After June', country: '', isoCountry: '', genres: [] }));
    assert.equal('isoCountry' in cleared, false);
    assert.equal('countryFlag' in cleared, false);
    const kept = withProfile(
      { countryFlag: '🇧🇷', isoCountry: 'BR', country: 'Brazil' },
      readArtistSave({ name: 'After June', country: 'Brazil', genres: [] }),
    );
    assert.equal(kept.countryFlag, '🇧🇷');
    assert.equal(kept.isoCountry, 'BR');
  });
});

describe('press kit patch', () => {
  it('sets id and pressKit without wiping bio, photo, or socials', () => {
    const next = patchArtistPressKit(
      {
        name: 'Aram',
        bio: 'Forest bio',
        photo: '/artist-portraits/aram.png',
        instagram: 'https://www.instagram.com/aram/',
        genres: ['Forest'],
        links: { youtube: 'https://www.youtube.com/@aram' },
      },
      'https://drive.google.com/drive/folders/1b6tTn0fgK6M9IFVWbdwkRMvvnMTKm-nU',
    );
    assert.equal(next.id, 'aram');
    assert.equal(next.bio, 'Forest bio');
    assert.equal(next.photo, '/artist-portraits/aram.png');
    assert.equal(next.instagram, 'https://www.instagram.com/aram/');
    assert.deepEqual(next.links, {
      youtube: 'https://www.youtube.com/@aram',
      pressKit: 'https://drive.google.com/drive/folders/1b6tTn0fgK6M9IFVWbdwkRMvvnMTKm-nU',
    });
  });

  it('does not overwrite a different existing kit', () => {
    const next = patchArtistPressKit(
      { id: 'fnx', name: 'FNX', bio: 'Live', links: { pressKit: 'https://drive.google.com/drive/folders/kept' } },
      'https://drive.google.com/drive/folders/harvested',
    );
    assert.equal((next.links as { pressKit: string }).pressKit, 'https://drive.google.com/drive/folders/kept');
    assert.equal(next.bio, 'Live');
  });

  it('lets an explicit edit replace a private link without touching either bio or other links', () => {
    const artist = {
      id: 'aram', name: 'Aram', bio: 'Forest bio', bioPt: 'Biografia',
      links: { pressKit: 'https://example.com/private', youtube: 'https://www.youtube.com/@aram' },
    };
    assert.deepEqual(patchArtistPressKit(artist, 'https://example.com/public', true), {
      ...artist, links: { ...artist.links, pressKit: 'https://example.com/public' },
    });
    assert.throws(() => patchArtistPressKit(artist, 'http://example.com/public', true));
  });
});
