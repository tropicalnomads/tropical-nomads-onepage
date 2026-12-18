import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chooseYear, requestedYear, startYear, summarizeYear, yearsOf } from '../src/year-board.ts';

describe('year board', () => {
  it('groups parties by the start year and ignores other years of sales', () => {
    assert.equal(startYear('2026-06-01T22:00:00.000Z'), 2026);
    assert.equal(startYear('not-a-date'), undefined);
    assert.deepEqual(yearsOf([2027, 2026, 2026]), [2027, 2026]);
    assert.equal(chooseYear([2027, 2026], undefined, 2026), 2026);
    assert.equal(chooseYear([2027, 2026], 2027, 2026), 2027);
    assert.equal(chooseYear([2027], 2026, 2026), 2027);
    assert.equal(requestedYear('2026'), 2026);
    assert.equal(requestedYear(['2025']), 2025);
    assert.equal(requestedYear('26'), undefined);
    assert.equal(requestedYear(undefined), undefined);
    const totals = summarizeYear(
      2026,
      [
        { id: 'a', year: 2026, phase: 'published' },
        { id: 'b', year: 2026, phase: 'draft' },
        { id: 'c', year: 2026, phase: 'ended' },
        { id: 'd', year: 2027, phase: 'published' },
      ],
      [
        { partyId: 'a', status: 'confirmed', currency: 'EUR', purpose: 'tickets', amount: 40, tickets: 2 },
        { partyId: 'a', status: 'pending_provider', currency: 'EUR', purpose: 'tickets', amount: 15, tickets: 1 },
        { partyId: 'd', status: 'confirmed', currency: 'EUR', purpose: 'tickets', amount: 90, tickets: 3 },
        { partyId: 'c', status: 'confirmed', currency: 'USD', purpose: 'tickets', amount: 10, tickets: 1 },
      ],
      ['a', 'a', 'd'],
    );
    assert.deepEqual(totals, {
      parties: 3,
      draft: 1,
      published: 1,
      ended: 1,
      ticketsSold: 2,
      salesEur: 40,
      checkedIn: 2,
    });
  });
});
