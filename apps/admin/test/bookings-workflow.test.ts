import assert from 'node:assert/strict';
import { it } from 'node:test';
import { emptyBookingsDesk, type SceneParty } from 'tropical-nomads-shared';
import { tourDateRange, tourFormDate } from '../src/bookings-format.ts';
import { artistCommitments, dateConflict } from '../src/bookings-logistics.ts';

it('turns the selected months into the first and last day, including leap February', () => {
  assert.equal(tourFormDate('2028-01', 'month', 'start'), '2028-01-01');
  assert.equal(tourFormDate('2028-02', 'month', 'end'), '2028-02-29');
  assert.equal(tourFormDate('2028-02-15', 'dates', 'end'), '2028-02-15');
  assert.equal(tourFormDate('2028-00', 'month', 'start'), '2028-00');
});

it('labels month-only windows without implying exact dates and shows both years when needed', () => {
  assert.equal(tourDateRange('2027-06-01', '2027-07-31', 'month', 'pt'), 'Jun a Jul · 2027');
  assert.equal(tourDateRange('2027-06-01', '2027-06-30', 'month', 'en'), 'Jun 2027');
  assert.equal(tourDateRange('2026-12-01', '2027-01-31', 'month', 'en'), 'Dec 2026 – Jan 2027');
  assert.equal(tourDateRange('2026-12-30', '2027-01-02', 'dates', 'en'), '30/12/2026 – 02/01/2027');
});

it('finds conflicts with gigs from another tour of this artist, but not another artist', () => {
  const desk = emptyBookingsDesk();
  const dates = { startsOn: '2027-06-01', endsOn: '2027-06-30', region: 'europe', precision: 'month', availability: 'open' } as const;
  desk.tours.push({ ...dates, id: 'one', artistId: 'avan7' }, { ...dates, id: 'two', artistId: 'other' });
  desk.pitches.push(
    { id: 'a', tourId: 'one', scenePartyId: 'booked', status: 'booked' },
    { id: 'b', tourId: 'two', scenePartyId: 'unrelated', status: 'booked' },
  );
  const party = (id: string, startsOn: string, endsOn = startsOn): SceneParty => ({
    id, title: id, relationship: 'friend', city: 'Paris', country: 'France', isoCountry: 'FR', startsOn, endsOn, lineupNames: [],
  });
  const booked = party('booked', '2027-06-10', '2027-06-11');
  const commitments = artistCommitments(desk, [
    booked, party('unrelated', '2027-06-18'),
    { ...party('lineup', '2027-06-20'), relationship: 'ours', lineupNames: ['Avan7'] },
  ], { id: 'avan7', name: 'Avan7' });
  assert.equal(dateConflict(booked, commitments), false);
  assert.equal(dateConflict(party('conflict', '2027-06-11'), commitments), true);
  assert.equal(dateConflict(party('free', '2027-06-18'), commitments), false);
  assert.equal(dateConflict(party('lineup-conflict', '2027-06-20'), commitments), true);
});
