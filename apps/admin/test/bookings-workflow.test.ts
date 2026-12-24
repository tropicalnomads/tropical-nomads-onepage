import assert from 'node:assert/strict';
import { it } from 'node:test';
import { emptyBookingsDesk, type SceneParty } from 'tropical-nomads-shared';
import { artistGroup } from '../src/artist-groups.ts';
import { tourDateRange, tourFormDate } from '../src/bookings-format.ts';
import { rosterGigs } from '../src/bookings-gigs.ts';
import { artistCommitments, dateConflict } from '../src/bookings-logistics.ts';
import { groupByMonth, offerDrafts, overlappingTours } from '../src/bookings-offer.ts';
import { deliveredMailIndex, deliveredPartyMailIndex, partyMailState } from '../src/bookings-outreach.ts';
import { huntPartyContact } from '../src/booking-contact-hunt.ts';
import { partyMatchesContactFilter } from '../src/bookings-contact-filters.ts';
import { importedPartyLinks, importedPartyPath } from '../src/bookings-party-details.ts';

it('distinguishes the signed roster, known partners, touring guests and other event artists', () => {
  const roster = new Set(['after-june', 'signed']);
  const touring = new Set(['signed', 'touring-guest']);
  const classify = (id: string, name: string) => artistGroup({ id, name }, roster, touring);
  assert.equal(classify('custom-id', 'After June'), 'roster');
  assert.equal(classify('signed', 'Signed'), 'roster');
  assert.equal(classify('avan7', 'Avan7'), 'partner');
  assert.equal(classify('custom-burn-id', 'Burn In Noise'), 'partner');
  assert.equal(classify('touring-guest', 'Touring Guest'), 'partner');
  assert.equal(classify('event-guest', 'Event Guest'), 'guest');
});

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

it('groups roster gigs by event and keeps worldwide lineups and confirmed pitches without counting leads', () => {
  const desk = emptyBookingsDesk();
  const details = { startsOn: '2027-06-01', endsOn: '2027-06-30', region: 'europe', precision: 'month', availability: 'open' } as const;
  desk.tours.push({ ...details, id: 'one', artistId: 'ana' }, { ...details, id: 'two', artistId: 'bob' });
  desk.pitches.push(
    { id: 'p1', tourId: 'one', scenePartyId: 'ours', status: 'booked' },
    { id: 'p2', tourId: 'two', scenePartyId: 'ours', status: 'booked' },
    { id: 'p3', tourId: 'two', scenePartyId: 'imported', status: 'talking' },
  );
  const ours: SceneParty = {
    id: 'ours', title: 'Weekend', startsOn: '2027-06-07', endsOn: '2027-06-08', city: 'Paris',
    country: 'France', isoCountry: 'FR', relationship: 'ours', lineupNames: ['Ana', 'Ana', 'Unrepresented Guest'],
  };
  const gigs = rosterGigs(desk, [ours, { ...ours, id: 'imported', relationship: 'imported', lineupNames: ['Bob'] }], [
    { id: 'ana', name: 'Ána' }, { id: 'bob', name: 'Bob' },
  ], [{ ...ours, id: 'world', title: 'Brazil', city: 'São Paulo', country: 'Brazil', isoCountry: 'BR', catalogPartyId: 'brasil' }]);
  assert.deepEqual(gigs.map((gig) => gig.id), ['world', 'ours']);
  assert.equal(gigs[0].href, '/admin/events/brasil');
  assert.equal(gigs[1].href, '/bookings/parties/ours');
  assert.deepEqual(gigs[1].artists, [
    { id: 'ana', name: 'Ána', onLineup: true, booked: true },
    { id: 'bob', name: 'Bob', onLineup: false, booked: true },
    { id: 'unrepresented-guest', name: 'Unrepresented Guest', onLineup: true, booked: false },
  ]);
});

it('marks a party as emailed only after a delivered send to its contact address', () => {
  const mailed = deliveredMailIndex([
    { to: ['Book@Example.com'], cc: [], status: 'delivered', at: '2026-12-01T10:00:00.000Z' },
    { to: ['later@example.com'], cc: ['book@example.com'], status: 'failed', at: '2026-12-02T10:00:00.000Z' },
    { to: ['other@example.com'], cc: [], status: 'delivered', at: '2026-12-03T10:00:00.000Z' },
  ]);
  assert.equal(partyMailState({ contact: { email: 'book@example.com' } }, mailed), 'sent');
  assert.equal(partyMailState({ contact: { email: 'later@example.com' } }, mailed), 'unsent');
  assert.equal(partyMailState({ contact: { email: 'missing@example.com' } }, mailed), 'unsent');
  assert.equal(partyMailState({}, mailed), 'none');
});

it('marks a party as emailed from a send stored against that party id', () => {
  const sends = [
    { to: ['other@example.com'], cc: [], status: 'delivered', at: '2026-12-04T10:00:00.000Z', partyId: 'friend-1' },
  ];
  const mailed = deliveredMailIndex(sends);
  const partyMailed = deliveredPartyMailIndex(sends);
  assert.equal(partyMailState({ id: 'friend-1', contact: { email: 'book@example.com' } }, mailed, partyMailed), 'sent');
  assert.equal(partyMailState({ id: 'friend-2', contact: { email: 'book@example.com' } }, mailed, partyMailed), 'unsent');
});

it('prefills an offer draft and groups overlapping tour parties by month', () => {
  const party = {
    id: 'friend-1', title: 'Montijo', relationship: 'friend' as const, startsOn: '2027-02-06', endsOn: '2027-02-06',
    city: 'Montijo', country: 'Portugal', isoCountry: 'PT', lineupNames: [], contact: { email: 'book@example.com' },
  };
  const tour = {
    id: 'tour-1', artistId: 'shivaion', startsOn: '2027-01-15', endsOn: '2027-02-20', precision: 'dates' as const,
    availability: 'open' as const, region: 'europe' as const,
  };
  assert.equal(overlappingTours(party, [tour]).length, 1);
  const drafts = offerDrafts(party, tour, { name: 'Shivaion', pressKit: 'https://shivaion.tropical-nomads.com' });
  assert.equal(drafts.en.to, 'book@example.com');
  assert.match(drafts.en.body, /Shivaion/);
  assert.match(drafts.pt.body, /Shivaion/);
  assert.deepEqual(groupByMonth([{ party }, { party: { ...party, startsOn: '2027-03-01' } }]).map(([month]) => month), ['2027-02', '2027-03']);
});

it('filters imported parties by missing email, missing Instagram, and review leads', () => {
  const imported = {
    id: 'goabase-1', relationship: 'imported' as const, title: 'Forest', startsOn: '2027-02-06', endsOn: '2027-02-06',
    city: 'Berlin', country: 'Germany', isoCountry: 'DE', lineupNames: [],
  };
  const leads = [{ id: 'lead-abcdef01', partyId: 'goabase-1', sourceUrl: 'https://forest.example/', email: 'book@example.com' }];
  assert.equal(partyMatchesContactFilter(imported, 'missing-email', []), true);
  assert.equal(partyMatchesContactFilter(imported, 'missing-instagram', []), true);
  assert.equal(partyMatchesContactFilter({ ...imported, contact: { email: 'book@example.com' } }, 'missing-email', []), false);
  assert.equal(partyMatchesContactFilter(imported, 'review', leads), true);
  assert.equal(partyMatchesContactFilter(imported, 'has', []), false);
});

it('keeps imported-party details and edit URLs separate and opens a party-specific email draft', () => {
  const party = {
    id: 'goabase-701', goabaseId: '701', sourceUrl: 'https://www.goabase.net/party/forest-night/701',
    contact: { website: 'cosmicfactory.ch', instagram: 'cosmicfactory', email: 'book@example.com' },
  };
  assert.equal(importedPartyPath(party.id), '/bookings/parties/goabase-701');
  assert.equal(importedPartyPath(party.id, true), '/bookings/parties/goabase-701?edit=1');
  assert.deepEqual(importedPartyLinks(party), {
    listing: party.sourceUrl,
    website: 'https://cosmicfactory.ch/',
    instagram: 'https://www.instagram.com/cosmicfactory/',
    email: { address: 'book@example.com', href: '/bookings/mail?compose=1&party=goabase-701' },
  });
  assert.deepEqual(importedPartyLinks({
    ...party, sourceUrl: 'https://goabase.net.example/701',
    contact: { website: 'javascript:example', instagram: 'https://instagram.com/p/abc123', email: 'book@example.com?cc=other@example.com' },
  }), { listing: 'https://www.goabase.net/party/701', website: undefined, instagram: undefined, email: undefined });
  assert.deepEqual(importedPartyLinks({ id: party.id }), { listing: undefined, website: undefined, instagram: undefined, email: undefined });
});

it('keeps a hunted contact only when the source page shows it', async () => {
  const party = {
    id: 'goabase-1', relationship: 'imported' as const, title: 'Forest', startsOn: '2027-02-06', endsOn: '2027-02-06',
    city: 'Berlin', country: 'Germany', isoCountry: 'DE', lineupNames: [], organizer: 'Forest',
  };
  const found = await huntPartyContact(
    party,
    async () => ['https://forest.example/contact'],
    async () => 'Write to book@forest.example and follow https://www.instagram.com/forest.example/',
  );
  assert.equal(found?.email, 'book@forest.example');
  assert.equal(found?.instagram, 'https://www.instagram.com/forest.example/');
  const missed = await huntPartyContact(
    party,
    async () => ['https://forest.example/contact'],
    async () => 'No contacts on this page.',
  );
  assert.equal(missed, undefined);
}); 
