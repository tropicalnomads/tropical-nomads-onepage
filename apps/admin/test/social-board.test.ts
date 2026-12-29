import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SocialPost } from 'tropical-nomads-shared';
import { campaignFocus, compareSchedule, eventTitle, filterSocialPeriod, filterSocialPosts, groupSocialDays, matchBriefArtist, offsetSocialDay, socialCalendarDate, socialEventChoices, socialMonthWeeks, socialWeekDays, sortSocialPosts, tbtPlaceholdersForThursdays, unassignedDesignerFilter, weeklyTbtPlaceholders } from '../src/social-board.ts';

const alpha = 'party-cfe34a6ce78174eb57';
const beta = '13-03-st-patrick';
const titles = { [alpha]: 'Équinox Gathering' };
const today = '2026-03-10';

function post(overrides: Partial<SocialPost> = {}): SocialPost {
  return {
    id: 'artist', version: 1, partyId: alpha, brand: 'Nomads', accounts: [], collabAccounts: [],
    type: 'artist', kind: 'feed', medium: 'static', name: 'Artist spotlight', artistName: 'Kobot (BR)',
    scheduledOn: '2026-03-12', hour: '09:00', timezone: 'Europe/Lisbon', caption: '',
    status: 'planned', designer: 'Nóis', artDueOn: '2026-03-09', reviewDueOn: '2026-03-11',
    imported: false, channels: ['instagram'], createdAt: '', updatedAt: '', ...overrides,
  };
}

describe('social board', () => {
  it('keeps seven Monday-to-Sunday dates in the calendar week across months and years', () => {
    const days = socialWeekDays('2027-01-02');
    assert.deepEqual(days, ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    assert.deepEqual(socialWeekDays(offsetSocialDay('2027-01-02', 7)).slice(0, 1), ['2027-01-04']);
    const posts = [post({ scheduledOn: '2026-12-30' }), post({ scheduledOn: '2027-01-03' }), post({ scheduledOn: '2027-01-04' })];
    assert.deepEqual(filterSocialPeriod(posts, '', { start: days[0]!, end: days[6]! }), posts.slice(0, 2));
    assert.deepEqual([...tbtPlaceholdersForThursdays([], days.slice(3, 4), '2026-12-24')], ['2026-12-31']);
  });

  it('only offers unclaimed Thursdays, regardless of posts from another party', () => {
    const records = [
      post({ partyId: 'geral', type: 'tbt', scheduledOn: '2027-01-07' }),
      post({ id: 'social-weekly-tbt-2027-01-21', partyId: 'geral', type: 'tbt', scheduledOn: '2027-01-22' }),
      post({ partyId: alpha, type: 'tbt', scheduledOn: '2027-01-14' }),
    ];
    assert.deepEqual([...weeklyTbtPlaceholders(records, '2027-01', 31, 4, '2027-01-01')], ['2027-01-14', '2027-01-28']);
    assert.deepEqual([...weeklyTbtPlaceholders(records, '2027-01', 31, 4, '2027-01-14')], ['2027-01-28']);
    assert.equal(weeklyTbtPlaceholders([], '2027-01', 31, 4, '2027-02-01').size, 0);
  });

  it('orders upcoming events soonest first and past events most recent first in the selected year', () => {
    const dates = { soon: '2027-07-01', later: '2027-09-10', older: '2027-01-03', recent: '2027-05-01', outside: '2026-12-01' };
    const posts = [...Object.keys(dates), 'unknown'].map((partyId) => post({ partyId, scheduledOn: '2027-06-17' }));
    assert.deepEqual(socialEventChoices(posts, dates, '2027', '2027-06-15').map(({ id, upcoming }) => [id, upcoming]),
      [['unknown', true], ['soon', true], ['later', true], ['recent', false], ['older', false]]);
  });

  it('only treats real ISO calendar days as dated, preserving undated legacy posts and their event filter', () => {
    const legacy = post({ id: 'legacy', partyId: 'legacy-event', type: 'bookings', scheduledOn: '2026-03-99' });
    const valid = post({ id: 'valid', scheduledOn: '2026-03-12' });
    const posts = [legacy, valid];
    for (const date of ['2026-03-99', '2026-02-29', '0000-01-01', '2026-03-12T00:00:00Z', '']) {
      assert.equal(socialCalendarDate(date), undefined, date);
    }
    assert.equal(socialCalendarDate('2028-02-29')?.toISOString(), '2028-02-29T00:00:00.000Z');
    assert.deepEqual(socialEventChoices(posts, { [alpha]: '2026-02-29' }, '2026', today), [
      { id: alpha, date: valid.scheduledOn, upcoming: true },
      { id: legacy.partyId, date: undefined, upcoming: false },
    ]);
    assert.deepEqual(campaignFocus(posts, today, '2026-06-01'), { next: valid, month: '2026-03' });
    assert.deepEqual(campaignFocus([legacy], today, '2026-06-01'), { next: undefined, month: '2026-06' });
    assert.deepEqual(filterSocialPosts(posts, { event: legacy.partyId, type: 'bookings' }, titles, today), [legacy]);
  });

  it('combines list date ranges with event filters without leaking days across months or years', () => {
    const weeks = socialMonthWeeks('2024-02', 29, 3);
    assert.deepEqual(weeks[0], { start: '2024-02-01', end: '2024-02-04' });
    assert.deepEqual(weeks.at(-1), { start: '2024-02-26', end: '2024-02-29' });
    const leapDay = post({ id: 'leap', scheduledOn: '2024-02-29' });
    const march = post({ id: 'march', scheduledOn: '2024-03-01' });
    const nextYear = post({ id: 'next', scheduledOn: '2025-02-28' });
    const otherEvent = post({ id: 'other', partyId: beta, scheduledOn: '2024-02-27' });
    const posts = filterSocialPosts([leapDay, march, nextYear, otherEvent], { event: alpha }, titles, today);
    assert.deepEqual(filterSocialPeriod(posts, '2024'), [leapDay, march]);
    assert.deepEqual(filterSocialPeriod(posts, '2024-02', weeks.at(-1)), [leapDay]);
    assert.deepEqual(filterSocialPeriod(posts, ''), [leapDay, march, nextYear]);
    assert.deepEqual([...groupSocialDays([march, leapDay, { ...leapDay, id: 'second' }])].map(([day, items]) => [day, items.length]),
      [['2024-03-01', 1], ['2024-02-29', 2]]);
  });

  it('opens the campaign in the next active post’s month, then falls back to history or the event date', () => {
    const late = post({ scheduledOn: '2026-05-01' });
    const next = post({ scheduledOn: '2026-04-04', status: 'approved' });
    const posted = post({ scheduledOn: '2026-03-15', status: 'posted' });
    const skipped = post({ scheduledOn: '2026-03-13', status: 'skipped' });
    const eventDate = '2026-05-11';
    assert.deepEqual(campaignFocus([late, posted, next, skipped], today, eventDate), { next, month: '2026-04' });
    assert.deepEqual(campaignFocus([posted, skipped], '2026-06-01', eventDate), { next: undefined, month: '2026-03' });
    assert.deepEqual(campaignFocus([], today, eventDate), { next: undefined, month: '2026-05' });
  });

  it('prefers a known title and makes historical slugs readable without showing opaque IDs', () => {
    assert.equal(eventTitle(alpha, titles, 'Untitled event'), 'Équinox Gathering');
    assert.equal(eventTitle(alpha, {}, 'Untitled event'), 'Untitled event');
    assert.equal(eventTitle(beta, {}, 'Untitled event'), '13 03 St Patrick');
    assert.equal(eventTitle('toString', {}, 'Untitled event'), 'ToString');
  });

  it('combines filters with folded title search and stage-specific overdue status', () => {
    const match = post();
    const posts = [
      match, post({ id: 'posted', status: 'posted' }), post({ id: 'other-event', partyId: beta }),
      post({ id: 'other-designer', designer: 'FLN' }),
      post({ id: 'other-type', type: 'flyer' }), post({ id: 'due-today', artDueOn: today }),
      post({ id: 'unassigned', designer: '' }), post({ id: 'review', status: 'art_uploaded' }),
    ];
    const filters = { event: alpha, designer: 'Nóis', status: 'planned', type: 'artist', overdue: true, query: ' equinox ' };
    assert.deepEqual(filterSocialPosts(posts, filters, titles, today), [match]);
    assert.deepEqual(filterSocialPosts(posts, { designer: unassignedDesignerFilter }, titles, today).map(({ id }) => id), ['unassigned']);
    assert.deepEqual(filterSocialPosts(posts, { status: 'art_uploaded', overdue: true }, titles, today), []);
    assert.deepEqual(filterSocialPosts([match, post({ id: 'story', kind: 'story' })], { kind: 'story' }, titles, today).map(({ id }) => id), ['story']);
    assert.deepEqual(filterSocialPosts([match, post({ id: 'carousel', kind: 'carousel' })], { kind: 'carousel' }, titles, today).map(({ id }) => id), ['carousel']);
    assert.deepEqual(filterSocialPosts([match], { query: 'planeado' }, titles, today, () => ['Planeado']), [match]);
  });

  it('sorts by schedule, event title, status and designer without changing the source order', () => {
    const late = post({ id: 'late', hour: '18:00', status: 'posted', designer: 'B' });
    const early = post({ id: 'early', designer: 'A' });
    const prior = post({ id: 'prior', scheduledOn: '2026-03-11', partyId: beta, designer: 'B' });
    const source = [late, early, prior];
    const ids = (posts: readonly SocialPost[]) => posts.map(({ id }) => id);
    assert.deepEqual(ids([...source].sort(compareSchedule)), ['prior', 'early', 'late']);
    assert.deepEqual(ids(sortSocialPosts(source, 'date', true, titles)), ['late', 'early', 'prior']);
    assert.deepEqual(ids(sortSocialPosts(source, 'event', false, titles)), ['prior', 'early', 'late']);
    assert.deepEqual(ids(sortSocialPosts(source, 'status', true, titles)), ['late', 'prior', 'early']);
    assert.deepEqual(ids(sortSocialPosts(source, 'designer', false, titles)), ['early', 'prior', 'late']);
    assert.deepEqual(ids(source), ['late', 'early', 'prior']);
  });

  it('filters Bookings drafts separately from older categories', () => {
    const booking = post({ id: 'booking', type: 'bookings' });
    const custom = post({ id: 'custom', type: 'custom' });
    assert.deepEqual(filterSocialPosts([custom, booking], { type: 'bookings' }, titles, today), [booking]);
    assert.deepEqual(filterSocialPosts([custom, booking], { type: 'custom' }, titles, today), [custom]);
  });

  it('filters scheduled posts separately from drafts and completed posts', () => {
    const scheduled = post({ channelPosts: { instagram: { status: 'scheduled' } } });
    const published = post({ id: 'published', status: 'posted', channelPosts: { instagram: { status: 'posted' } } });
    const posts = [scheduled, published, post({ id: 'draft' })];
    assert.deepEqual(filterSocialPosts(posts, { status: 'scheduled' }, titles, today), [scheduled]);
    assert.deepEqual(filterSocialPosts(posts, { status: 'posted' }, titles, today), [published]);
    assert.deepEqual(filterSocialPosts(posts, { status: 'scheduled', overdue: true }, titles, today), []);
    assert.deepEqual(filterSocialPosts(posts, { status: 'scheduled', overdue: true }, titles, '2026-03-13'), [scheduled]);
  });
});

describe('brief artist lookup', () => {
  const kobot = { id: 'artist-42', name: 'Kobot' };
  const aram = { id: 'aram', name: 'ARAM' };
  const octo = { id: 'artist-43', name: 'Öcto' };
  const alias = { id: 'dolce-vita', name: 'DOLCE VITA' };
  const oldId = { id: 'archived-name', name: 'Current Name' };
  const artists = [kobot, aram, octo, alias, oldId];

  it('prefers an explicit ID, then resolves generated names, aliases and slug IDs', () => {
    assert.equal(matchBriefArtist(artists, { artistId: 'aram', artistName: 'Kobot (BR)' }), aram);
    assert.equal(matchBriefArtist(artists, { artistName: 'Kobot (BR)' }), kobot);
    assert.equal(matchBriefArtist(artists, { artistName: 'Aram (BR)' }), aram);
    assert.equal(matchBriefArtist(artists, { artistName: 'Octo' }), octo);
    assert.equal(matchBriefArtist(artists, { artistName: 'Doce Vita' }), alias);
    assert.equal(matchBriefArtist(artists, { artistName: 'Archived Name' }), oldId);
    assert.equal(matchBriefArtist(artists, { artistName: 'Kobotics' }), undefined);
    assert.equal(matchBriefArtist(artists, {}), undefined);
  });
});
