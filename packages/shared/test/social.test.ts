import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCaption,
  decideAccess,
  defaultInstagramPages,
  generateCampaignShell,
  generateSocialPlan,
  missingListingTodos,
  parseSocialPost,
  suggestPostHour,
  syncArtistPosts,
} from '../src/index.ts';

const dublin = {
  id: 'dublin-1',
  title: 'Tropical Groove Dublin',
  dateStart: '2026-11-20',
  city: 'Dublin',
  country: 'Ireland',
  isoCountry: 'IE',
  timezone: 'Europe/Dublin',
  brand: 'tropical-groove',
};

const forest = {
  id: 'forest-1',
  title: 'Forest Shankara',
  dateStart: '2026-12-12',
  city: 'Sao Paulo',
  country: 'Brazil',
  isoCountry: 'BR',
  timezone: 'America/Sao_Paulo',
  type: 'Festival',
};

describe('social templates', () => {
  it('builds a club shell and artist posts from the lineup', () => {
    const shell = generateCampaignShell({ event: dublin, today: '2026-10-01' });
    assert.equal(shell.some((post) => post.type === 'flyer'), true);
    assert.equal(shell.some((post) => post.type === 'artist'), false);
    const plan = generateSocialPlan({
      event: dublin,
      today: '2026-10-01',
      artists: [{ name: 'Fluffy', id: 'fluffy' }, { name: 'Becker', id: 'becker', headliner: true }],
    });
    assert.equal(plan.filter((post) => post.type === 'artist').length, 2);
    assert.equal(plan.some((post) => post.type === 'tbt'), false);
    assert.equal(plan.every((post) => parseSocialPost(post).ok), true);
    const withArtist = syncArtistPosts(shell, { event: dublin, today: '2026-10-01', artists: [{ name: 'FNX', id: 'fnx' }] });
    assert.equal(withArtist.some((post) => post.artistName === 'FNX'), true);
  });

  it('uses festival posts and Portuguese hours for Brazil', () => {
    const plan = generateSocialPlan({ event: forest, today: '2026-08-01', artists: [{ name: 'Alucii', id: 'alucii' }] });
    assert.equal(plan.some((post) => post.type === 'save_the_date'), true);
    assert.equal(plan.some((post) => post.type === 'practical'), true);
    assert.equal(plan.some((post) => post.type === 'tbt'), false);
    assert.equal(suggestPostHour(forest, 'feed', 'artist'), '12:00');
    assert.equal(suggestPostHour(dublin, 'story', 'today'), '19:00');
    const caption = buildCaption({
      artist: { name: 'Alucii', bioPt: 'Live forest.', genres: ['Forest'], links: { pressKit: 'https://drive.google.com/drive/folders/kit' } },
      party: forest,
    });
    assert.equal(caption.language, 'pt');
    assert.match(caption.caption, /Ingressos na bio/);
  });

  it('defaults Instagram pages and listing todos', () => {
    assert.equal(defaultInstagramPages(dublin)[0]?.handle, '@psy.groove');
    assert.equal(defaultInstagramPages(forest)[0]?.handle, '@shankarafestivalbr');
    assert.equal(defaultInstagramPages({ city: 'Amsterdam', title: 'Tropical Nomads' })[0]?.handle, '@tropicalnomads.events');
    assert.deepEqual(missingListingTodos({ goabase: 'https://www.goabase.net/party/x' }), ['Resident Advisor', 'Eventbrite']);
    assert.deepEqual(missingListingTodos({ listingStatus: { goabase: 'not_needed', residentAdvisor: 'not_needed', eventbrite: 'not_needed' } }), []);
  });

  it('denies a designer money and another event', () => {
    assert.equal(decideAccess({ action: 'manage-production', role: 'designer', actorId: 'd1' }).effect, 'deny');
    assert.equal(
      decideAccess({
        action: 'upload-social-art',
        role: 'designer',
        actorId: 'd1',
        partyId: 'other',
        assignment: { partyIds: ['dublin-1'], revoked: false },
      }).effect,
      'deny',
    );
  });
});
