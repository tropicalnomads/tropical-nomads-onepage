import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  barSpan,
  boardArtists,
  buildScene,
  dateWindow,
  mergeImported,
  parseBookingsDesk,
  parseStoredSceneParty,
  artistOfferDraft,
  collapseDuplicateParties,
  sceneFromCatalog,
  sceneFromGoabase,
  contactsFromGoabaseJsonLd,
  contactsFromGoabaseList,
  contactsFromGoabaseParty,
  contactsFromText,
  fillEmptyContact,
  instagramProfileUrl,
  missingImportedContact,
  organizerWebsite,
  organizerWebsiteUrl,
  pageContainsContact,
  suggestForTour,
  tourWindow,
  worldCode,
  type SceneParty,
  type StoredSceneParty,
  type Tour,
} from '../src/index.ts';

const avan: Tour = {
  id: 'tour-abcdef01',
  artistId: 'avan7',
  startsOn: '2026-06-15',
  endsOn: '2026-07-02',
  precision: 'month',
  availability: 'open',
  region: 'europe',
};

function party(overrides: Partial<SceneParty> & Pick<SceneParty, 'id' | 'relationship' | 'title' | 'startsOn'>): SceneParty {
  return {
    endsOn: overrides.startsOn,
    city: 'Dublin',
    country: 'Ireland',
    isoCountry: 'IE',
    lineupNames: [],
    ...overrides,
  };
}

describe('tour suggestions', () => {
  it('expands a month window and keeps exact dates tight', () => {
    assert.deepEqual(tourWindow(avan), { startsOn: '2026-06-01', endsOn: '2026-07-31' });
    assert.deepEqual(tourWindow({ ...avan, precision: 'dates' }), { startsOn: '2026-06-15', endsOn: '2026-07-02' });
  });

  it('ranks friends, then our open parties, then imported contacts, then links', () => {
    const july = party({ id: 'goabase-3', relationship: 'imported', title: 'Link only', startsOn: '2026-07-03', sourceUrl: 'https://www.goabase.net/party/3' });
    const friend = party({ id: 'friend-abcdef01', relationship: 'friend', title: 'Psy Groove', startsOn: '2026-07-20', contact: { instagram: 'https://instagram.com/psy.groove' } });
    const ours = party({ id: 'ours-1', relationship: 'ours', title: 'Tropical Groove', startsOn: '2026-06-04', catalogPartyId: '1', lineupNames: ['Other'] });
    const imported = party({
      id: 'goabase-2',
      relationship: 'imported',
      title: 'Forest Night',
      startsOn: '2026-06-12',
      contact: { email: 'book@example.com' },
    });
    const may = party({ id: 'friend-abcdef02', relationship: 'friend', title: 'Too early', startsOn: '2026-05-31' });
    const suggestions = suggestForTour(avan, [july, may, imported, ours, friend], [], 'Avan7');
    assert.deepEqual(
      suggestions.open.map((item) => item.party.title),
      ['Psy Groove', 'Tropical Groove', 'Forest Night', 'Link only'],
    );
    assert.deepEqual(
      suggestForTour({ ...avan, precision: 'dates' }, [july], [], 'Avan7').open.map((item) => item.party.id),
      [],
    );
  });

  it('keeps a party already on our bill out of the pitch list', () => {
    const bookedIn = party({
      id: 'ours-9',
      relationship: 'ours',
      title: 'Our June',
      startsOn: '2026-06-20',
      catalogPartyId: '9',
      lineupNames: ['Avan7'],
    });
    const suggestions = suggestForTour(avan, [bookedIn], [], 'Avan7');
    assert.deepEqual(suggestions.open, []);
    assert.equal(suggestions.alreadyPlaying[0]?.party.title, 'Our June');
  });

  it('collapses an imported Goabase row into the matching our party and keeps the richer contact', () => {
    const ours = party({
      id: 'ours-118352',
      relationship: 'ours',
      title: 'New Year Utrecht',
      startsOn: '2026-06-20',
      catalogPartyId: '118352',
      sourceUrl: 'https://www.goabase.net/party/new-year/118352',
      goabaseId: '118352',
      contact: { instagram: 'https://www.instagram.com/pgp/' },
    });
    const imported = party({
      id: 'goabase-118352',
      relationship: 'imported',
      title: 'New Year Utrecht imported',
      startsOn: '2026-06-20',
      sourceUrl: 'https://www.goabase.net/party/new-year/118352',
      goabaseId: '118352',
      contact: { email: 'book@pgp.example' },
    });
    const collapsed = collapseDuplicateParties([ours, imported]);
    assert.deepEqual(collapsed.parties.map((item) => item.id), ['ours-118352']);
    assert.equal(collapsed.parties[0]?.contact?.email, 'book@pgp.example');
    assert.equal(collapsed.parties[0]?.contact?.instagram, 'https://www.instagram.com/pgp/');
    const suggestions = suggestForTour(avan, [ours, imported], [{ id: 'pitch-abcdef01', tourId: avan.id, scenePartyId: imported.id, status: 'talking' }], 'Avan7');
    assert.equal(suggestions.open.length, 1);
    assert.equal(suggestions.open[0]?.party.id, 'ours-118352');
    assert.equal(suggestions.open[0]?.pitch?.status, 'talking');
  });

  it('builds an artist offer with party details and optional press-kit links', () => {
    const partyRow = party({
      id: 'friend-abcdef01',
      relationship: 'friend',
      title: 'Carnival party Montijo',
      startsOn: '2027-02-06',
      city: 'Montijo',
      country: 'Portugal',
      isoCountry: 'PT',
      contact: { name: 'Joaquim', email: 'book@example.com' },
    });
    const draft = artistOfferDraft(partyRow, avan, { name: 'Avan7', pressKit: 'https://avan7.tropical-nomads.com', soundcloud: 'https://soundcloud.com/avan7' }, 'en');
    assert.equal(draft.to, 'book@example.com');
    assert.match(draft.subject, /Avan7/);
    assert.match(draft.body, /Carnival party Montijo/);
    assert.match(draft.body, /https:\/\/avan7\.tropical-nomads\.com/);
    assert.match(draft.body, /SoundCloud/);
    const bare = artistOfferDraft(partyRow, avan, { name: 'Avan7' }, 'pt');
    assert.equal(bare.body.includes('Press kit'), false);
    assert.match(bare.body, /Olá Joaquim/);
  });

  it('drops passed and booked parties from the open list and keeps a conversation', () => {
    const friend = party({ id: 'friend-abcdef01', relationship: 'friend', title: 'Talking', startsOn: '2026-06-10' });
    const passed = party({ id: 'friend-abcdef02', relationship: 'friend', title: 'Passed', startsOn: '2026-06-11' });
    const booked = party({ id: 'goabase-4', relationship: 'imported', title: 'Booked', startsOn: '2026-06-12' });
    const suggestions = suggestForTour(
      avan,
      [passed, booked, friend],
      [
        { id: 'pitch-abcdef01', tourId: avan.id, scenePartyId: friend.id, status: 'talking' },
        { id: 'pitch-abcdef02', tourId: avan.id, scenePartyId: passed.id, status: 'passed' },
        { id: 'pitch-abcdef03', tourId: avan.id, scenePartyId: booked.id, status: 'booked' },
      ],
      'Avan7',
    );
    assert.deepEqual(suggestions.open.map((item) => item.party.title), ['Talking']);
    const brazil = party({
      id: 'friend-abcdef03',
      relationship: 'friend',
      title: 'Universo Paralello',
      startsOn: '2026-06-14',
      city: 'Ituberá',
      country: 'Brazil',
      isoCountry: 'BR',
    });
    assert.deepEqual(
      suggestForTour(avan, [brazil], [], 'Avan7').open.map((item) => item.party.id),
      [],
    );
    assert.equal(suggestions.open[0]?.pitch?.status, 'talking');
    assert.deepEqual(suggestions.booked.map((item) => item.party.title), ['Booked']);
    assert.deepEqual(suggestions.passed.map((item) => item.party.title), ['Passed']);
  });

  it('places a January day at the start of a non-leap year', () => {
    assert.deepEqual(barSpan('2026-01-01', '2026-01-01', 2026), { left: 0, width: 100 / 365 });
    assert.equal(barSpan('2025-12-31', '2025-12-31', 2026), undefined);
  });

  it('splits the roster into coming, earlier this year, and no dates', () => {
    const artists = [
      { id: 'avan7', name: 'Avan7', genres: ['Full-On'] },
      { id: 'blazin-g', name: "Blazin'G", genres: [] },
      { id: 'karell', name: 'Karell', genres: [] },
    ];
    const board = boardArtists(
      artists,
      [
        { ...avan, startsOn: '2026-06-01', endsOn: '2026-06-30', precision: 'dates' },
        { ...avan, id: 'tour-abcdef02', artistId: 'blazin-g', startsOn: '2027-02-01', endsOn: '2027-02-10', precision: 'dates' },
      ],
      '2026-12-17',
      2026,
    );
    assert.deepEqual(board.coming.map((row) => row.artist.id), ['blazin-g']);
    assert.deepEqual(board.earlier.map((row) => row.artist.id), ['avan7']);
    assert.deepEqual(board.undated.map((artist) => artist.id), ['karell']);
    assert.equal(board.earlier[0]?.tours.length, 1);
    assert.equal(board.coming[0]?.tours.length, 0);
  });
});

describe('scene parties', () => {
  it('reads our published party instead of copying it, and keeps an extra note', () => {
    const scene = sceneFromCatalog(
      {
        id: '118352',
        title: 'Tropical Groove',
        dateStart: '2026-10-24T19:00:00+01:00',
        dateEnd: '2026-10-25T03:00:00+01:00',
        city: 'Dublin',
        country: 'Ireland',
        isoCountry: 'IE',
        goabaseUrl: 'https://www.goabase.net/party/118352',
        partnerName: 'Psy Groove',
        partnerInstagram: 'https://www.instagram.com/psy.groove/',
        lineupNames: ['Avan7'],
      },
      { catalogPartyId: '118352', note: 'Ask Gui' },
    );
    assert.equal(scene?.id, 'ours-118352');
    assert.equal(scene?.relationship, 'ours');
    assert.equal(scene?.startsOn, '2026-10-24');
    assert.equal(scene?.contact?.instagram, 'https://www.instagram.com/psy.groove/');
    assert.equal(scene?.contact?.note, 'Ask Gui');
  });

  it('only includes non-European published gigs when requested by the global agenda', () => {
    const source = {
      id: '1',
      title: 'Home',
      dateStart: '2026-01-01',
      city: 'Florianópolis',
      country: 'Brazil',
      isoCountry: 'BR',
      lineupNames: ['Avan7'],
    };
    assert.equal(sceneFromCatalog(source), undefined);
    const global = sceneFromCatalog(source, undefined, 'worldwide');
    assert.equal(global?.catalogPartyId, '1');
    assert.equal(global?.country, 'Brazil');
    assert.deepEqual(global?.lineupNames, ['Avan7']);
  });

  it('imports a Goabase party and a later run keeps a contact we typed', () => {
    const incoming = sceneFromGoabase({
      id: 118835,
      nameParty: 'X-Tatic',
      dateStart: '2026-12-18T18:00:00+01:00',
      dateEnd: '2026-12-19T01:00:00+01:00',
      nameCountry: 'Germany',
      isoCountry: 'DE',
      nameTown: 'Frankfurt am Main',
      nameOrganizer: 'Namastékk',
      urlOrganizer: 'https://www.instagram.com/namastekk_connectiv',
      urlPartyHtml: 'https://www.goabase.net/party/x-tatic/118835',
      nameStatus: 'Scheduled',
    });
    assert.equal(incoming?.id, 'goabase-118835');
    assert.equal(incoming?.contact?.instagram, 'https://www.instagram.com/namastekk_connectiv/');
    assert.equal(sceneFromGoabase({ id: 1, nameParty: 'Away', dateStart: '2026-01-01', nameTown: 'Siem Reap', nameCountry: 'Cambodia', isoCountry: 'KH' }), undefined);
    const friend: StoredSceneParty = {
      id: 'friend-abcdef01',
      relationship: 'friend',
      title: 'Friends',
      startsOn: '2026-06-01',
      endsOn: '2026-06-01',
      city: 'Lisbon',
      country: 'Portugal',
      isoCountry: 'PT',
    };
    const saved: StoredSceneParty = {
      ...(incoming as StoredSceneParty),
      title: 'Old title',
      contact: { email: 'book@example.com', instagram: 'https://www.instagram.com/namastekk_connectiv/' },
    };
    const merged = mergeImported([friend, saved], [incoming as StoredSceneParty]);
    assert.equal(merged.added, 0);
    assert.equal(merged.updated, 1);
    assert.equal(merged.parties[0]?.id, friend.id);
    assert.equal(merged.parties[1]?.title, 'X-Tatic');
    assert.equal(merged.parties[1]?.contact?.email, 'book@example.com');
  });

  it('reads Instagram from a multi-line organizer field and ignores post URLs', () => {
    const incoming = sceneFromGoabase({
      id: 118734,
      nameParty: 'The Lippen',
      dateStart: '2026-12-31T21:00:00+01:00',
      dateEnd: '2027-01-01T08:00:00+01:00',
      nameCountry: 'Germany',
      isoCountry: 'DE',
      nameTown: 'Emmendingen',
      nameOrganizer: 'The Lippen',
      urlOrganizer: 'https://www.instagram.com/the_lippen_psychedelic_events?dmpr=abc\nhttps://www.facebook.com/share/1KVHzsWzbQ/',
      urlPartyHtml: 'https://www.goabase.net/party/the-lippen/118734',
      nameStatus: 'Scheduled',
    });
    assert.equal(incoming?.contact?.instagram, 'https://www.instagram.com/the_lippen_psychedelic_events/');
    assert.equal(instagramProfileUrl('https://www.instagram.com/p/Df0Qz2cAgxl/'), undefined);
    assert.equal(instagramProfileUrl('http://instagram.com/raumklang_events'), 'https://www.instagram.com/raumklang_events/');
    assert.equal(instagramProfileUrl('insta@kingbongkong'), 'https://www.instagram.com/kingbongkong/');
    assert.equal(instagramProfileUrl('https://www.instagram.com/gmail.com/'), undefined);
    assert.equal(instagramProfileUrl('https://www.instagram.com/crazymarmots.ch/'), 'https://www.instagram.com/crazymarmots.ch/');
    assert.equal(instagramProfileUrl('https://www.instagram.com/media/'), undefined);
    assert.equal(contactsFromText('Write to book@gmail.com').instagram, undefined);
    assert.equal(organizerWebsite('https://parivararecords.com/'), 'https://parivararecords.com/');
  });

  it('reads the organizer email from Goabase JSON-LD and keeps a typed contact', () => {
    const fromParty = contactsFromGoabaseParty({
      party: {
        urlOrganizer: '',
        textMore: 'Write to book@example.com or https://www.instagram.com/forest.example/',
      },
    });
    const fromLd = contactsFromGoabaseJsonLd({
      organizer: { email: 'goldstein.eventproduction@gmail.com', name: 'Erek' },
      sameAs: ['https://www.goabase.net/party/nebula/118739'],
    });
    assert.equal(fromParty.email, 'book@example.com');
    assert.equal(fromParty.instagram, 'https://www.instagram.com/forest.example/');
    assert.equal(fromLd.email, 'goldstein.eventproduction@gmail.com');
    const kept = fillEmptyContact({ email: 'typed@example.com' }, fromLd);
    assert.equal(kept?.email, 'typed@example.com');
    assert.equal(contactsFromText('instagram.com/p/abc123').instagram, undefined);
    assert.deepEqual(pageContainsContact('Find us at https://www.instagram.com/forest.example/', { instagram: 'https://www.instagram.com/forest.example/' }), { instagram: 'https://www.instagram.com/forest.example/' });
  });

  it('only treats organizer links as organizer websites', () => {
    const website = 'https://cosmicfactory.ch/';
    assert.deepEqual(contactsFromGoabaseList({
      urlOrganizer: 'cosmicfactory.ch\nhttps://instagram.com/cosmicfactory',
      nameOrganizer: 'Cosmic Factory',
    }), { instagram: 'https://www.instagram.com/cosmicfactory/', website });
    assert.equal(contactsFromGoabaseList({ urlOrganiser: 'cosmicfactory.ch' }).website, website);
    assert.equal(contactsFromGoabaseParty({ party: { textOrganizer: 'Visit https://cosmicfactory.ch/' } }).website, website);
    assert.equal(contactsFromGoabaseParty({ party: { textLineUp: 'https://artist.example', textLocation: 'https://venue.example' } }).website, undefined);
    assert.equal(contactsFromGoabaseJsonLd({ organizer: { url: website } }).website, website);
    assert.equal(contactsFromGoabaseJsonLd({ organizer: { sameAs: ['https://facebook.com/cosmic', website] } }).website, website);
    assert.equal(contactsFromGoabaseJsonLd({ sameAs: ['https://goabase.net/party/1'], description: 'Tickets: https://tickets.example' }).website, undefined);
    for (const invalid of ['javascript:alert(1)', 'https://user@example.com/', 'https://goabase.net./party/1', 'https://instagram.com/cosmicfactory', 'https://localhost/', 'cosmicfactory.ch another.example']) {
      assert.equal(organizerWebsiteUrl(invalid), undefined, invalid);
    }
  });

  it('accepts a website-only contact and records website-only import changes without overwriting saved sites', () => {
    const imported = sceneFromGoabase({
      id: 700, nameParty: 'Cosmic', nameTown: 'Bern', nameCountry: 'Switzerland', isoCountry: 'CH',
      dateStart: '2027-01-01', urlPartyHtml: 'https://www.goabase.net/party/cosmic/700',
    });
    assert.ok(imported);
    const parsed = parseStoredSceneParty({ ...imported, contact: { website: 'cosmicfactory.ch' } });
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.value.contact, { website: 'https://cosmicfactory.ch/' });
    assert.equal(parseStoredSceneParty({ ...imported, contact: { website: 'javascript:example' } }).ok, false);
    assert.equal(parsed.value.sourceUrl, imported.sourceUrl);
    assert.equal(mergeImported([imported], [parsed.value]).updated, 1);
    const typed = { ...imported, contact: { website: 'https://typed.example/' } };
    const merged = mergeImported([typed], [parsed.value]);
    assert.equal(merged.updated, 0);
    assert.equal(merged.parties[0]?.contact?.website, typed.contact.website);
    assert.equal(missingImportedContact({ email: 'book@example.com', instagram: 'https://www.instagram.com/cosmicfactory/' }), true);
  });

  it('accepts a worldwide friend party and still refuses a secret', () => {
    assert.equal(worldCode('BR', 'Brazil'), 'BR');
    assert.equal(worldCode('', 'United States'), 'US');
    const brazil = parseStoredSceneParty({
      id: 'friend-abcdef01',
      relationship: 'friend',
      title: 'Universo Paralello',
      startsOn: '2026-12-27',
      endsOn: '2027-01-04',
      city: 'Ituberá',
      country: 'Brazil',
      isoCountry: 'BR',
      sourceUrl: 'https://universoparalello.org/',
    });
    assert.equal(brazil.ok, true);
    const parsed = parseBookingsDesk({
      version: 1,
      parties: brazil.ok ? [brazil.value] : [],
      notes: [],
      tours: [],
      pitches: [],
      contactLeads: [],
    });
    assert.equal(parsed.ok, true);
  });

  it('refuses a secret and a party outside Europe', () => {
    const parsed = parseBookingsDesk({
      version: 1,
      parties: [],
      notes: [],
      tours: [],
      pitches: [],
      contactLeads: [],
      secret: 'ticket-secret',
    });
    assert.equal(parsed.ok, false);
    const scene = buildScene(
      [
        {
          id: '10',
          title: 'Dublin',
          dateStart: '2026-08-01',
          city: 'Dublin',
          country: 'Ireland',
          isoCountry: 'IE',
          lineupNames: [],
        },
      ],
      {
        version: 1,
        parties: [
          {
            id: 'friend-abcdef01',
            relationship: 'friend',
            title: 'Lisbon friends',
            startsOn: '2026-08-02',
            endsOn: '2026-08-02',
            city: 'Lisbon',
            country: 'Portugal',
            isoCountry: 'PT',
          },
        ],
        notes: [],
        tours: [],
        pitches: [],
        contactLeads: [],
      },
    );
    assert.deepEqual(scene.map((item) => item.relationship), ['ours', 'friend']);
    assert.equal(dateWindow('2026-01-01', '2027-01-03'), undefined);
    assert.deepEqual(dateWindow('2026-06-01', '2026-07-31'), { from: '2026-06-01', to: '2026-07-31' });
  });
});
