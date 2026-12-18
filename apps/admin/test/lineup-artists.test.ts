import assert from 'node:assert/strict';
import { test } from 'node:test';
import { artistBookingHref, artistProfileHref, lineupAct, lineupActParts, lineupGenres, lineupScheduleNames } from '../src/lineup-artists.ts';

const artists = [
  { id: 'shivaion', name: 'Shivaion', country: 'BR', genres: ['Forest'] },
  { id: 'blazin-g', name: "Blazin'G", country: 'BR', genres: ['Full-On'] },
  { id: 'act', name: 'An Artist & Friends', country: 'IE', genres: [] },
];

test('links both B2B performers and matches imported name variations', () => {
  const parts = lineupActParts('Shivaion (BR) B2B BlazinG (BR)', artists);
  assert.deepEqual(parts.map((part) => part.trim()), ['Shivaion (BR)', 'B2B', 'BlazinG (BR)']);
  const acts = [lineupAct(parts[0]!, artists), lineupAct(parts[2]!, artists)];
  assert.deepEqual(acts.map(({ key, name }) => [key, name]), [
    ['artist:shivaion', 'Shivaion'],
    ['artist:blazin-g', "Blazin'G"],
  ]);
  assert.equal(artistBookingHref('/production/event', acts[1]!.key), '/production/event?part=lineup&artist=artist%3Ablazin-g');
  assert.equal(artistProfileHref(acts[0]!), '/admin/artists/shivaion');
  assert.equal(artistProfileHref(lineupAct('Guest DJ', artists)), '/admin/artists/guest?name=Guest+DJ');
  assert.equal(lineupAct('Öcto (BR)', [{ id: 'octo', name: 'Octo', country: 'BR', genres: ['Progressive'] }]).key, 'artist:octo');
});

test('preserves a catalog act containing an ampersand and supports an uncataloged guest', () => {
  assert.deepEqual(lineupActParts('An Artist & Friends', artists), ['An Artist & Friends']);
  assert.deepEqual(lineupAct('Guest DJ (IN)', artists), { key: 'guest:guest dj', name: 'Guest DJ', profile: undefined });
});

test('uses current profile genres for solo and B2B acts, deduplicating shared genres', () => {
  const [shivaion, blazin, withoutGenres] = artists;
  assert.equal(lineupGenres([shivaion]), 'Forest');
  assert.equal(lineupGenres([shivaion, { ...blazin!, genres: ['Forest', 'Darkpsy'] }]), 'Forest · Darkpsy');
  assert.equal(lineupGenres([withoutGenres, undefined]), '');
  assert.equal(lineupGenres([undefined]), undefined);
});

test('uses the stage timetable as the event lineup, including each B2B artist once', () => {
  assert.deepEqual(lineupScheduleNames([
    { slots: [{ artistName: 'Shivaion (BR)', artistId: 'shivaion' }, { artistName: "After June, Shivaion & BlazinG" }] },
    { slots: [{ artistName: 'Guest DJ (IN)' }] },
  ], artists), ['Shivaion', 'After June', "Blazin'G", 'Guest DJ']);
});
