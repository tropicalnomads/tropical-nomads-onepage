import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { upcomingSpotlight, type UpcomingShow } from '../src/upcoming.ts';

const now = new Date('2026-12-17T12:00:00.000Z');

function party(input: Partial<UpcomingShow> & Pick<UpcomingShow, 'id' | 'dateStart'>): UpcomingShow {
  return { title: input.id, place: 'Hall', phase: 'published', ...input };
}

describe('upcoming spotlight', () => {
  it('counts calendar days until the next show and keeps the ones after it', () => {
    const spotlight = upcomingSpotlight(
      [
        party({ id: 'later', dateStart: '2026-12-30', place: 'Dublin' }),
        party({ id: 'next', dateStart: '2026-12-20', place: 'Lisbon' }),
        party({ id: 'past', dateStart: '2026-11-01', phase: 'draft' }),
        party({ id: 'new-year', dateStart: '2027-01-15T23:00:00+01:00', dateEnd: '2027-01-16T05:00:00+01:00', timezone: 'Europe/Amsterdam' }),
      ],
      now,
    );
    assert.ok(spotlight);
    assert.equal(spotlight.count, 3);
    assert.equal(spotlight.next.show.id, 'next');
    assert.deepEqual(spotlight.next.timing, { kind: 'ahead', days: 3 });
    assert.deepEqual(
      spotlight.after.map((entry) => [entry.show.id, entry.timing.kind === 'ahead' ? entry.timing.days : entry.timing.kind]),
      [
        ['later', 13],
        ['new-year', 29],
      ],
    );
  });

  it('says today when the show starts later the same calendar day', () => {
    const spotlight = upcomingSpotlight(
      [party({ id: 'tonight', dateStart: '2026-12-17T23:00:00Z', timezone: 'UTC' })],
      now,
    );
    assert.deepEqual(spotlight?.next.timing, { kind: 'today', daysUntilEnd: 0, started: false });
  });

  it('marks a show as started once its clock time has passed', () => {
    const spotlight = upcomingSpotlight(
      [party({ id: 'live', dateStart: '2026-12-17T10:00:00Z', dateEnd: '2026-12-19T04:00:00Z', timezone: 'UTC' })],
      new Date('2026-12-17T20:00:00.000Z'),
    );
    assert.deepEqual(spotlight?.next.timing, { kind: 'today', daysUntilEnd: 2, started: true });
  });

  it('counts the days left of a show already underway, including the last day', () => {
    const underway = upcomingSpotlight(
      [party({ id: 'festival', dateStart: '2026-12-15', dateEnd: '2026-12-19' })],
      now,
    );
    assert.deepEqual(underway?.next.timing, { kind: 'underway', daysUntilEnd: 2 });
    const last = upcomingSpotlight(
      [party({ id: 'festival', dateStart: '2026-12-15', dateEnd: '2026-12-17' })],
      now,
    );
    assert.deepEqual(last?.next.timing, { kind: 'underway', daysUntilEnd: 0 });
  });

  it('reads timestamps in the show timezone and leaves date-only values on that calendar day', () => {
    const sameEvening = upcomingSpotlight(
      [party({ id: 'sao-paulo', dateStart: '2026-12-18T02:00:00Z', timezone: 'America/Sao_Paulo' })],
      now,
    );
    assert.deepEqual(sameEvening?.next.timing, { kind: 'today', daysUntilEnd: 0, started: false });

    const dateOnly = upcomingSpotlight(
      [party({ id: 'dated', dateStart: '2026-12-18', timezone: 'America/Sao_Paulo' })],
      new Date('2026-12-18T02:00:00.000Z'),
    );
    assert.deepEqual(dateOnly?.next.timing, { kind: 'ahead', days: 1 });

    const auckland = upcomingSpotlight(
      [party({ id: 'auckland', dateStart: '2026-12-18', timezone: 'Pacific/Auckland' })],
      now,
    );
    assert.deepEqual(auckland?.next.timing, { kind: 'today', daysUntilEnd: 0, started: false });
  });

  it('skips cancelled shows, ended shows, and shows with no real date', () => {
    const spotlight = upcomingSpotlight(
      [
        party({ id: 'cancelled', dateStart: '2026-12-18', cancelled: true }),
        party({ id: 'ended', dateStart: '2026-12-18', phase: 'ended' }),
        party({ id: 'blank', dateStart: 'soon' }),
        party({ id: 'kept', dateStart: '2026-12-19' }),
      ],
      now,
    );
    assert.equal(spotlight?.next.show.id, 'kept');
    assert.equal(spotlight?.count, 1);
  });

  it('orders the same day by start time and then id', () => {
    const spotlight = upcomingSpotlight(
      [
        party({ id: 'b', dateStart: '2026-12-20T22:00:00Z' }),
        party({ id: 'a', dateStart: '2026-12-20T18:00:00Z' }),
        party({ id: 'c', dateStart: '2026-12-20T18:00:00Z' }),
      ],
      now,
    );
    assert.deepEqual(spotlight?.after.map((entry) => entry.show.id), ['c', 'b']);
    assert.equal(spotlight?.next.show.id, 'a');
  });

  it('keeps a future start when the end date is earlier, and ignores a clock that cannot be zoned', () => {
    const swapped = upcomingSpotlight(
      [party({ id: 'swapped', dateStart: '2026-12-20', dateEnd: '2026-12-01' })],
      now,
    );
    assert.deepEqual(swapped?.next.timing, { kind: 'ahead', days: 3 });
    const fallback = upcomingSpotlight(
      [party({ id: 'zone', dateStart: '2026-12-18T00:30:00Z', timezone: 'Not/AZone' })],
      now,
    );
    assert.deepEqual(fallback?.next.timing, { kind: 'ahead', days: 1 });
  });

  it('returns nothing when every show is behind or the clock is invalid', () => {
    assert.equal(upcomingSpotlight([party({ id: 'old', dateStart: '2026-12-01' })], now), undefined);
    assert.equal(upcomingSpotlight([party({ id: 'next', dateStart: '2026-12-20' })], new Date('nope')), undefined);
    assert.equal(upcomingSpotlight([], now), undefined);
  });
});
