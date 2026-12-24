import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyPressKits,
  canonicalPressKitName,
  foldPressKitName,
  isPressKitExtra,
} from '../src/events/presskit-catalog.ts';

describe('press kit catalog', () => {
  it('folds numbering, checkmarks, country suffixes, and file extensions', () => {
    assert.equal(foldPressKitName('13. DJ - SEKTORLOGIC 🆗.txt'), 'sektorlogic');
    assert.equal(foldPressKitName('Deutsch (BR).txt'), 'deutsch');
    assert.equal(canonicalPressKitName('Öcto'), 'octo');
    assert.equal(canonicalPressKitName('Doce Vita'), 'dolce vita');
    assert.equal(canonicalPressKitName('Niahm'), 'niamh');
    assert.equal(canonicalPressKitName('Shivaion in Dub'), 'shivaion');
  });

  it('skips extras and empty files', () => {
    assert.equal(isPressKitExtra('Body Painting'), true);
    assert.equal(isPressKitExtra('SAVE THE DATE'), true);
    const result = applyPressKits(
      [{ name: 'Aram', bio: 'Keep this bio', genres: ['Forest'] }],
      [
        { name: 'Body Painting', url: 'https://drive.google.com/drive/folders/skip' },
        { name: 'Goide Moran', url: '' },
        { name: 'Aram', url: 'https://drive.google.com/drive/folders/aram-kit' },
      ],
    );
    assert.deepEqual(result.report.skippedExtras, ['Body Painting']);
    assert.deepEqual(result.report.emptyFiles, ['Goide Moran']);
    assert.equal(result.artists[0]?.bio, 'Keep this bio');
    assert.equal(result.artists[0]?.id, 'aram');
    assert.equal(result.artists[0]?.links?.pressKit, 'https://drive.google.com/drive/folders/aram-kit');
  });

  it('keeps an existing kit and logs a conflict', () => {
    const result = applyPressKits(
      [{ id: 'fnx', name: 'FNX', bio: 'Live', links: { pressKit: 'https://drive.google.com/drive/folders/kept' } }],
      [{ name: 'FNX', url: 'https://drive.google.com/drive/folders/harvested' }],
    );
    assert.equal(result.artists[0]?.links?.pressKit, 'https://drive.google.com/drive/folders/kept');
    assert.equal(result.artists[0]?.bio, 'Live');
    assert.equal(result.report.conflicts.length, 1);
  });

  it('creates a thin missing artist without inventing a bio', () => {
    const result = applyPressKits([], [{ name: 'Alucii (BR)', url: 'https://drive.google.com/drive/folders/alucii', country: 'BR' }]);
    assert.equal(result.artists[0]?.name, 'Alucii');
    assert.equal(result.artists[0]?.id, 'alucii');
    assert.equal(result.artists[0]?.isoCountry, 'BR');
    assert.equal(result.artists[0]?.bio, undefined);
    assert.deepEqual(result.report.created, ['Alucii']);
  });

  it('attaches a B2B kit to each named artist and does not invent a combined artist', () => {
    const result = applyPressKits(
      [
        { name: 'After June', id: 'after-june' },
        { name: 'Octo', id: 'octo' },
      ],
      [
        { name: 'After June', url: 'https://drive.google.com/drive/folders/after' },
        { name: 'Octo', url: 'https://drive.google.com/drive/folders/octo' },
        { name: 'After June b2b Octo', url: 'https://drive.google.com/drive/folders/b2b' },
      ],
    );
    assert.equal(result.artists.some((artist) => artist.name.toLowerCase().includes('b2b')), false);
    assert.equal(result.artists.find((artist) => artist.name === 'After June')?.links?.pressKit, 'https://drive.google.com/drive/folders/after');
    assert.equal(result.artists.find((artist) => artist.name === 'Octo')?.links?.pressKit, 'https://drive.google.com/drive/folders/octo');
  });
});
