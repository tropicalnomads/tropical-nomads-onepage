import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCaption,
  decideAccess,
  defaultInstagramPages,
  socialAccountHandle,
  matchSocialDesignerKey,
  facebookEventHref,
  generateCampaignShell,
  generateSocialPlan,
  mergeRegeneratedPlan,
  missingListingTodos,
  parseSocialAsset,
  parseSocialPost,
  socialChannelPostsSettled,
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
    assert.equal(plan.every((post) => post.channels.includes('instagram') && post.channels.includes('facebook')), true);
    assert.equal(plan.filter((post) => post.type === 'flyer').every((post) => post.kind === 'reel' && post.medium === 'static'), true);
    assert.equal(plan.filter((post) => post.type === 'aftermovie').every((post) => post.medium === 'motion'), true);
    const legacy = parseSocialPost({ ...plan[0], medium: undefined });
    assert.equal(legacy.ok, true);
    if (legacy.ok) assert.equal(legacy.value.medium, 'static');
    const withArtist = syncArtistPosts(shell, { event: dublin, today: '2026-10-01', artists: [{ name: 'FNX', id: 'fnx' }] });
    assert.equal(withArtist.some((post) => post.artistName === 'FNX'), true);
    const hidden = generateSocialPlan({ event: dublin, today: '2026-10-01', artists: [{ name: '*******' }, { name: '*******' }] });
    const hiddenIds = hidden.filter((post) => post.artistName === '*******').map((post) => post.id);
    assert.equal(hiddenIds.length, 2);
    assert.equal(new Set(hiddenIds).size, 2);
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
      type: 'artist',
    });
    assert.equal(caption.language, 'pt');
    assert.match(caption.caption, /Bilhetes no link da bio/);
    assert.match(caption.caption, /Live forest/);
  });

  it('keeps new and legacy review feedback when regenerating a campaign', () => {
    const plan = generateCampaignShell({ event: dublin, today: '2026-10-01' });
    const post = plan[0];
    assert.ok(post);
    const reviewed = {
      ...post, status: 'changes_requested' as const, reviewNote: 'Older note',
      reviewFeedback: [{ id: 'feedback-1', authorId: 'admin-1', authorName: 'Ada Admin', text: 'Change the date', createdAt: '2026-10-01T10:00:00Z' }],
    };
    const merged = mergeRegeneratedPlan([reviewed], plan).find((candidate) => candidate.id === post.id);
    assert.equal(merged, reviewed);
    const parsed = parseSocialPost(merged);
    assert.ok(parsed.ok);
    assert.equal(parsed.value.reviewNote, 'Older note');
    assert.deepEqual(parsed.value.reviewFeedback, reviewed.reviewFeedback);
  });

  it('writes flyer, artist, lineup and extra captions in the published Instagram style', () => {
    const party = { title: 'Tropical Groove: Pre St-Patricks', dateStart: '2027-03-12', venueName: 'The Sound House', city: 'Dublin', brand: 'tropical-groove' };
    const lineup = [
      { name: 'Araujah', startsAt: '19:00', genre: 'Progressive · Psytrance', isoCountry: 'BR', countryFlag: '🇧🇷' },
      { name: 'Shivaion b2b Blazin\'G', startsAt: '00:00', genre: 'Full-On · Psytrance', isoCountry: 'BR' },
    ];
    const flyer = buildCaption({ party, type: 'flyer', lineup, stages: ['Terrace', 'Soundhouse'] });
    assert.match(flyer.caption, /TROPICAL GROOVE: PRE ST-PATRICKS/);
    assert.match(flyer.caption, /March 12th, 2027/);
    assert.match(flyer.caption, /The Sound House, Dublin/);
    assert.match(flyer.caption, /LIMITED CAPACITY/);
    assert.match(flyer.caption, /Tickets via the link in bio/);
    assert.match(flyer.caption, /2 Areas/);
    const artist = buildCaption({
      party, type: 'artist',
      artist: { name: 'Respecter', bio: 'Respecter is the musical project of DJ and producer Rafael Oliveira.', genres: ['Progressive'] },
    });
    assert.match(artist.caption, /🌪️ Respecter 🌪️/);
    assert.match(artist.caption, /Rafael Oliveira/);
    const full = buildCaption({ party, type: 'lineup', lineup, stages: ['Terrace', 'Soundhouse'] });
    assert.match(full.caption, /OFFICIAL TIMETABLE/);
    assert.match(full.caption, /19:00 Araujah/);
    const extra = buildCaption({ party, type: 'extra', extraName: 'Chiara from Cunt', extraKind: 'body_painting' });
    assert.match(extra.caption, /BODY PAINTING by Chiara from Cunt/);
  });

  it('defaults Instagram pages and listing todos', () => {
    assert.equal(defaultInstagramPages(dublin)[0]?.handle, '@psy.groove');
    assert.equal(defaultInstagramPages(forest)[0]?.handle, '@shankarafestivalbr');
    assert.equal(defaultInstagramPages({ city: 'Amsterdam', title: 'Tropical Nomads' })[0]?.handle, '@tropicalnomads.events');
    assert.equal(socialAccountHandle('Psy Groove'), '@psy.groove');
    assert.equal(socialAccountHandle('Tropical Nomads'), '@tropicalnomads.events');
    assert.equal(socialAccountHandle('https://www.instagram.com/tropicalnomadsbookings/'), '@tropicalnomadsbookings');
    assert.equal(socialAccountHandle('tropicalnomads.bookings'), '@tropicalnomadsbookings');
    assert.equal(socialAccountHandle('Universe + TN / Caio'), 'Universe + TN / Caio');
    assert.equal(matchSocialDesignerKey({ username: 'juliolpiva', givenName: 'Júlio', familyName: 'Locatelli Piva' }), 'julio');
    assert.equal(matchSocialDesignerKey({ username: 'shivaionmusic', displayName: 'SHIVAION MUSIC', givenName: 'SHIVAION', familyName: 'MUSIC' }), 'shivaion');
    assert.equal(matchSocialDesignerKey({ username: 'dev-ai', displayName: 'Dev AI', givenName: 'Dev', familyName: 'AI' }), undefined);
    assert.deepEqual(missingListingTodos({ goabase: 'https://www.goabase.net/party/x' }), ['Facebook', 'Resident Advisor', 'Eventbrite']);
    assert.deepEqual(missingListingTodos({ listingStatus: { facebook: 'not_needed', goabase: 'not_needed', residentAdvisor: 'not_needed', eventbrite: 'not_needed' } }), []);
    assert.equal(facebookEventHref('https://www.facebook.com/events/123456789'), 'https://www.facebook.com/events/123456789');
    assert.equal(facebookEventHref('https://example.com/events/123'), undefined);
  });

  it('keeps Instagram and Facebook when a post lists extra channels', () => {
    const plan = generateSocialPlan({
      event: dublin,
      today: '2026-10-01',
    });
    const post = plan[0];
    assert.ok(post);
    const parsed = parseSocialPost({ ...post, channels: ['youtube', 'tiktok'] });
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.deepEqual(parsed.value.channels, ['instagram', 'facebook', 'youtube', 'tiktok']);
    }
    assert.equal(socialChannelPostsSettled({ instagram: { status: 'posted', url: 'https://instagram.com/p/x' } }), false);
    assert.equal(socialChannelPostsSettled({
      instagram: { status: 'posted', url: 'https://instagram.com/p/x' },
      facebook: { status: 'skipped' },
      whatsapp: { status: 'skipped' },
      youtube: { status: 'skipped' },
      tiktok: { status: 'skipped' },
    }), true);
  });

  it('treats a legacy artwork file as the post size', () => {
    const legacy = parseSocialAsset({
      id: 'asset-1',
      postId: 'social-1',
      version: 1,
      contentType: 'image/jpeg',
      key: 'social/social-1/asset-1',
      uploadedBy: 'designer-1',
      uploadedAt: '2026-12-01T00:00:00.000Z',
    });
    assert.equal(legacy.ok, true);
    if (legacy.ok) assert.equal(legacy.value.format, 'post');
    const story = parseSocialAsset({
      id: 'asset-2',
      postId: 'social-1',
      version: 1,
      format: 'story',
      contentType: 'image/jpeg',
      key: 'social/social-1/asset-2',
      uploadedBy: 'designer-1',
      uploadedAt: '2026-12-01T00:00:00.000Z',
    });
    assert.equal(story.ok, true);
    if (story.ok) assert.equal(story.value.format, 'story');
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
