import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Production } from 'tropical-nomads-shared';
import { artistParties, samePartyDay } from '../src/artist-history.ts';

const catalog = [
  { id: 'shivaion', name: 'Shivaion', country: 'BR', genres: ['Forest'] },
  { id: 'blazin-g', name: "Blazin'G", country: 'BR', genres: ['Full-On'] },
];

function show(overrides: Pick<Production, 'id' | 'title' | 'dateStart' | 'stages'> & { partyId?: string }): Production {
  return {
    version: 1,
    city: 'Dublin',
    venueName: 'Sound House',
    brand: 'tropical-groove',
    status: 'booked',
    currency: 'EUR',
    budgetCents: 0,
    ticketGoal: 0,
    mark: '',
    source: 'app',
    note: '',
    wallets: [],
    lines: [],
    tasks: [],
    scenarios: [],
    travel: [],
    runs: [],
    debrief: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('collects each party a catalog artist played, including one act in a B2B set', () => {
  const parties = artistParties(
    [
      show({
        id: 'older',
        partyId: 'party-older',
        title: 'Older party',
        dateStart: '2025-05-01',
        stages: [{ id: 'stage', name: 'Terrace', slots: [{ id: 'slot', startsAt: '23:00', artistName: 'Shivaion (BR)', artistId: 'shivaion', genre: 'Forest', country: 'BR', logistics: false, kit: false, posted: false }] }],
      }),
      show({
        id: 'newer',
        title: 'Newer party',
        dateStart: '2026-11-20',
        stages: [{ id: 'stage', name: 'Terrace', slots: [{ id: 'slot', startsAt: '23:00', artistName: "After June, Shivaion & Blazin'G", genre: 'Night', country: '', logistics: false, kit: false, posted: false }] }],
      }),
    ],
    { id: 'shivaion', name: 'Shivaion' },
    catalog,
  );
  assert.deepEqual(parties.map((party) => [party.title, party.sets[0]?.stage, party.href.includes('party-older')]), [
    ['Newer party', 'Terrace', false],
    ['Older party', 'Terrace', true],
  ]);
  assert.equal(parties[1]?.sets[0]?.startsAt, '23:00');
  assert.equal(samePartyDay({ date: '2026-11-20T20:00:00Z', place: 'Soundhouse, Dublin' }, { date: '2026-11-20', place: 'The Sound House, Dublin' }), true);
  assert.equal(samePartyDay({ date: '2026-11-20', place: 'Dublin' }, { date: '2026-11-21', place: 'Dublin' }), false);
});
