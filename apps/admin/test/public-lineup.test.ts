import assert from 'node:assert/strict';
import { it } from 'node:test';
import { publicLineupFromProduction } from '../src/public-lineup.ts';
import type { Production } from 'tropical-nomads-shared';

it('publishes stage names, set times, and card artists from the production lineup', () => {
  const production = {
    stages: [
      {
        id: 'stage-1',
        name: 'Terrace',
        slots: [
          { id: 'slot-1', startsAt: '19:00', artistName: 'Italouco', genre: '', country: '', logistics: false, kit: false, posted: false },
          { id: 'slot-2', startsAt: '21:00', artistName: 'End', genre: '', country: '', logistics: false, kit: false, posted: false },
        ],
      },
    ],
  } as Production;
  const published = publicLineupFromProduction(production, [
    { id: 'italouco', name: 'Italouco', country: 'Brazil', genres: ['Full On'] },
  ]);
  assert.deepEqual(published.cardArtists, ['Italouco']);
  assert.equal(published.stages[0]?.name, 'Terrace');
  assert.deepEqual(published.stages[0]?.artists, [{ name: 'Italouco', countryFlag: 'Brazil', startsAt: '19:00' }]);
  assert.deepEqual(published.stages[0]?.genres, ['Full On']);
});
