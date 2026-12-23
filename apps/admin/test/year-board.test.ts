import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chooseYear, eventActivity, requestedYear, showsInYear, startYear, summarizeEventActivity, summarizeYear, withRecordedCrowd, yearsOf } from '../src/year-board.ts';

describe('year board', () => {
  it('fills tickets and attendance from the spreadsheet until the event chooses a source', () => {
    const sheet = [{ id: 'sheet-dublin', dateStart: '2026-11-20', city: 'Dublin', ticketsSold: 134, attendance: 160 }];
    const filled = withRecordedCrowd({ id: 'sheet-dublin', dateStart: '2026-11-20T22:00:00.000Z', city: 'Dublin' }, sheet);
    assert.deepEqual(filled, { id: 'sheet-dublin', dateStart: '2026-11-20T22:00:00.000Z', city: 'Dublin', ticketing: 'external', ticketsSold: 134, attendance: 160 });
    const sameDay = withRecordedCrowd({ id: 'linked', dateStart: '2026-11-20', city: ' dublin ' }, sheet);
    assert.equal(sameDay.ticketsSold, 134);
    const chosen = withRecordedCrowd({ id: 'sheet-dublin', dateStart: '2026-11-20', city: 'Dublin', ticketing: 'platform' as const }, sheet);
    assert.equal(chosen.ticketsSold, undefined);
    const saved = withRecordedCrowd({ id: 'other', dateStart: '2026-01-01', city: 'Berlin', ticketsSold: 12 }, sheet);
    assert.equal(saved.ticketing, undefined);
  });

  it('counts confirmed tickets and accepted check-ins separately for each event', () => {
    const activity = eventActivity([
      { partyId: 'a', status: 'confirmed', currency: 'EUR', purpose: 'tickets', amount: 40, tickets: 2 },
      { partyId: 'a', status: 'confirmed', currency: 'USD', purpose: 'tickets', amount: 10, tickets: 1 },
      { partyId: 'a', status: 'confirmed', currency: 'EUR', purpose: 'shop', amount: 30, tickets: 1 },
      { partyId: 'b', status: 'pending_provider', currency: 'EUR', purpose: 'tickets', amount: 15, tickets: 1 },
      { partyId: 'c', status: 'confirmed', currency: 'EUR', purpose: 'tickets', amount: 10, tickets: 1 },
    ], ['a', 'a', 'd']);

    assert.deepEqual(activity.get('a'), { ticketsSold: 3, checkedIn: 2, salesEurCents: 4000 });
    assert.equal(activity.get('b'), undefined);
    assert.deepEqual(activity.get('c'), { ticketsSold: 1, salesEurCents: 1000 });
    assert.deepEqual(activity.get('d'), { checkedIn: 1 });
  });

  it('combines ticketing sources without double counting attendance or using upcoming events in the average', () => {
    const result = summarizeEventActivity([
      { external: false, phase: 'ended', activity: { externalTicketing: true, ticketsSold: 134, attendance: 160, salesEurCents: 276700 } },
      { external: false, phase: 'ended', activity: { ticketsSold: 10, checkedIn: 8, attendance: 9, salesEurCents: 20000 } },
      { external: false, phase: 'ended', activity: { checkedIn: 2 } },
      { external: false, phase: 'published', activity: { ticketsSold: 3, salesEurCents: 6000 } },
      { external: true, phase: 'ended', activity: { ticketsSold: 42, attendance: 42 } },
      { external: false, cancelled: true, phase: 'ended', activity: { ticketsSold: 50, attendance: 50 } },
    ]);
    assert.deepEqual(result, {
      ticketsSold: 147, salesEurCents: 302700, externalTickets: 134, externalSalesEurCents: 276700,
      attendanceEvents: 3, attendance: 171, reportedPastEvents: 2, averageTickets: 72,
    });
  });

  it('groups parties by the start year and ignores other years of sales', () => {
    assert.equal(startYear('2026-06-01T22:00:00.000Z'), 2026);
    assert.equal(startYear('not-a-date'), undefined);
    assert.deepEqual(yearsOf([2027, 2026, 2026]), [2027, 2026]);
    assert.equal(chooseYear([2027, 2026], undefined, 2026), 2026);
    assert.equal(chooseYear([2027, 2026], undefined, 2027), 2027);
    assert.equal(chooseYear([2027, 2026], 2026, 2027), 2026);
    assert.equal(chooseYear([2027, 2026], 2027, 2026), 2027);
    assert.equal(chooseYear([2027], 2026, 2026), 2027);
    assert.deepEqual(
      showsInYear(
        [
          { id: 'nye', dateStart: '2027-01-15' },
          { id: 'dublin', dateStart: '2026-11-20' },
        ],
        2026,
      ).map((show) => show.id),
      ['dublin'],
    );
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
