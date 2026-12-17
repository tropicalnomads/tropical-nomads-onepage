import assert from 'node:assert/strict';
import { it } from 'node:test';
import { buildLogisticsAgenda, logisticsDay, logisticsMonthDays } from '../src/logistics-agenda.ts';

it('groups arrivals, shuttle runs and departures by local day and keeps stays on the calendar', () => {
  const agenda = buildLogisticsAgenda({
    travel: [{
      id: 'crew', person: 'Crew', arrivesAt: '2027-01-30T16:30+02:00', departsAt: '2027-03-03 12:00',
      fromPlace: 'Airport', toPlace: 'Station', stay: 'Guesthouse',
    }],
    runs: [
      { id: 'pickup', at: '2027-01-30T15:00', origin: 'Airport', destination: 'Guesthouse' },
      { id: 'legacy', at: 'after sound check', origin: 'Venue', destination: 'Guesthouse' },
    ],
  }, '2027-02-01');

  assert.deepEqual(agenda.days, ['2027-01-30', '2027-02-01', '2027-03-03']);
  assert.deepEqual(agenda.onDay('2027-01-30').map(({ kind, time }) => [kind, time]), [
    ['shuttle', '15:00'], ['arrival', '16:30'], ['stay', ''],
  ]);
  assert.equal(agenda.onDay('2027-02-28')[0]?.detail, 'Guesthouse');
  assert.deepEqual(agenda.onDay('2027-03-03').map(({ kind, detail }) => [kind, detail]), [['departure', 'Station'], ['stay', 'Guesthouse']]);
  assert.deepEqual(agenda.onDay('2027-03-04'), []);
  assert.equal(agenda.unscheduled[0]?.time, 'after sound check');
});

it('keeps unscheduled artist notes and stays linked to their event booking', () => {
  const agenda = buildLogisticsAgenda({
    travel: [], runs: [],
    artistBookings: [{
      id: 'artist:example', name: 'Example DJ', phone: '', email: '', contract: 'undecided',
      rider: '', logistics: 'Call on arrival', stay: 'Hotel', arrivesAt: '', departsAt: '', files: [],
    }],
  }, '');
  assert.deepEqual(agenda.unscheduled.map(({ bookingId, kind, detail }) => [bookingId, kind, detail]), [
    ['artist:example', 'stay', 'Hotel'], ['artist:example', 'note', 'Call on arrival'],
  ]);
});

it('handles leap days, Monday-first months and invalid legacy dates without normalizing them', () => {
  assert.equal(logisticsDay('2027-02-29T10:00'), '');
  assert.equal(logisticsDay('2028-02-29T23:10-03:00'), '2028-02-29');
  assert.equal(logisticsMonthDays('2028-02').blanks, 1);
  assert.equal(logisticsMonthDays('2028-02').days.at(-1), '2028-02-29');
});
