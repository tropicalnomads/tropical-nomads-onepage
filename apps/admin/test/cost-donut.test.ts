import assert from 'node:assert/strict';
import { it } from 'node:test';
import { costDonut } from '../src/cost-donut.ts';

it('ranks costs and covers the full ring without zero-value slices', () => {
  const rows = [
    { id: 'venue', cents: 100 },
    { id: 'lineup', cents: 300 },
    { id: 'uncategorized', cents: 100 },
    { id: 'food', cents: 0 },
  ];
  assert.deepEqual(costDonut(rows, 500).map(({ id, start, end, share }) => [id, start, end, share]), [
    ['lineup', 0, 0.6, 0.6],
    ['venue', 0.6, 0.8, 0.2],
    ['uncategorized', 0.8, 1, 0.2],
  ]);
  assert.equal(costDonut([{ cents: 100 }], 100)[0]?.end, 1);
});

it('does not chart zero, signed, or unreconciled costs', () => {
  assert.deepEqual(costDonut([], 0), []);
  assert.deepEqual(costDonut([{ cents: 100 }, { cents: -10 }], 90), []);
  assert.deepEqual(costDonut([{ cents: 100 }], 101), []);
});
