import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  importGoabaseWindow,
  fillImportedContacts,
  approveContactLead,
  rejectContactLead,
  saveContactLeads,
  readBookingsScene,
  deleteTour,
  saveFriendParty,
  saveImportedContact,
  saveOursNote,
  savePitchNote,
  saveTour,
  setPitch,
} from '../src/bookings.ts';

const admin = { role: 'admin' as const, actorId: 'admin-1' };
const eventsPath = fileURLToPath(new URL('../../one-pager/public/data/events.json', import.meta.url));

function root(): string {
  return mkdtempSync(join(tmpdir(), 'tn-bookings-'));
}

describe('bookings desk', () => {
  it('keeps promoter contacts away from door and from the public events file', async () => {
    const directory = root();
    const before = readFileSync(eventsPath, 'utf8');
    await assert.rejects(() => readBookingsScene({ role: 'door', actorId: 'door-1' }, directory), /bookings is not allowed/);
    await assert.rejects(() => readBookingsScene({ role: 'user', actorId: 'user-1' }, directory), /bookings is not allowed/);
    const saved = await saveFriendParty(
      admin,
      1,
      {
        title: 'Friends in Lisbon',
        startsOn: '2026-06-12',
        endsOn: '2026-06-13',
        city: 'Lisbon',
        country: 'Portugal',
        isoCountry: 'PT',
        email: 'book@example.com',
        instagram: 'https://instagram.com/friends',
      },
      directory,
    );
    assert.equal(saved.desk.version, 2);
    assert.equal(saved.party.contact?.email, 'book@example.com');
    await assert.rejects(
      () =>
        saveFriendParty(
          admin,
          1,
          {
            title: 'Again',
            startsOn: '2026-06-12',
            endsOn: '2026-06-13',
            city: 'Lisbon',
            country: 'Portugal',
            isoCountry: 'PT',
          },
          directory,
        ),
      /bookings was changed/,
    );
    const scene = await readBookingsScene(admin, directory);
    assert.equal(scene.parties.some((party) => party.relationship === 'friend' && party.contact?.email === 'book@example.com'), true);
    assert.equal(scene.parties.some((party) => party.relationship === 'ours' && party.id.startsWith('ours-')), true);
    assert.equal(readFileSync(eventsPath, 'utf8'), before);
    assert.equal(readFileSync(join(directory, 'bookings.json'), 'utf8').includes('book@example.com'), true);
    assert.equal(before.includes('book@example.com'), false);
  });

  it('saves a worldwide friend party with an official page', async () => {
    const directory = root();
    const saved = await saveFriendParty(
      admin,
      1,
      {
        title: 'Universo Paralello',
        startsOn: '2026-12-27',
        endsOn: '2027-01-04',
        city: 'Ituberá',
        country: 'Brazil',
        isoCountry: 'BR',
        organizer: 'Universo Paralello',
        sourceUrl: 'https://universoparalello.org/',
        instagram: 'https://www.instagram.com/universoparalello/',
      },
      directory,
    );
    assert.equal(saved.party.isoCountry, 'BR');
    assert.equal(saved.party.sourceUrl, 'https://universoparalello.org/');
    const scene = await readBookingsScene(admin, directory);
    assert.equal(scene.parties.some((party) => party.title === 'Universo Paralello' && party.isoCountry === 'BR'), true);
  });

  it('imports Goabase parties in the window without writing the public events file', async () => {
    const directory = root();
    const before = readFileSync(eventsPath, 'utf8');
    const pages = [
      {
        partylist: [
          {
            id: 501,
            nameParty: 'June forest',
            dateStart: '2026-06-18T22:00:00+02:00',
            dateEnd: '2026-06-19T06:00:00+02:00',
            nameTown: 'Berlin',
            nameCountry: 'Germany',
            isoCountry: 'DE',
            nameOrganizer: 'Forest',
            urlOrganizer: 'https://www.instagram.com/forest.example',
            urlPartyHtml: 'https://www.goabase.net/party/june-forest/501',
            nameStatus: 'Scheduled',
          },
          {
            id: 502,
            nameParty: 'Too late',
            dateStart: '2026-08-01T22:00:00+02:00',
            nameTown: 'Berlin',
            nameCountry: 'Germany',
            isoCountry: 'DE',
          },
          {
            id: 503,
            nameParty: 'Cambodia',
            dateStart: '2026-06-18T22:00:00+02:00',
            nameTown: 'Siem Reap',
            nameCountry: 'Cambodia',
            isoCountry: 'KH',
          },
        ],
      },
      { partylist: [] },
    ];
    let calls = 0;
    const imported = await importGoabaseWindow(admin, 1, '2026-06-01', '2026-06-30', directory, async (url) => {
      if (url.includes('/json/501') || url.includes('/jsonld/501')) {
        return url.includes('jsonld')
          ? { organizer: { email: 'forest-jsonld@example.com', url: 'https://forest.example/' } }
          : { party: { urlOrganizer: 'https://www.instagram.com/forest.example', textMore: '' } };
      }
      assert.match(url, /offset=/);
      const page = pages[calls] ?? { partylist: [] };
      calls += 1;
      return page;
    }, async () => '');
    assert.equal(imported.added, 1);
    assert.equal(imported.desk.parties.length, 1);
    assert.equal(imported.desk.parties[0]?.id, 'goabase-501');
    assert.equal(imported.desk.parties[0]?.contact?.email, 'forest-jsonld@example.com');
    assert.equal(imported.desk.parties[0]?.contact?.instagram, 'https://www.instagram.com/forest.example/');
    assert.equal(imported.desk.parties[0]?.contact?.website, 'https://forest.example/');
    const withMail = await saveImportedContact(admin, imported.desk.version, 'goabase-501', { email: 'forest@example.com' }, directory);
    assert.equal(withMail.parties[0]?.contact?.website, 'https://forest.example/');
    const again = await importGoabaseWindow(
      admin,
      withMail.version,
      '2026-06-01',
      '2026-06-30',
      directory,
      async () => ({
        partylist: [
          {
            id: 501,
            nameParty: 'June forest renamed',
            dateStart: '2026-06-18T22:00:00+02:00',
            dateEnd: '2026-06-19T06:00:00+02:00',
            nameTown: 'Berlin',
            nameCountry: 'Germany',
            isoCountry: 'DE',
            urlPartyHtml: 'https://www.goabase.net/party/june-forest/501',
          },
        ],
      }),
    );
    assert.equal(again.updated, 1);
    assert.equal(again.added, 0);
    assert.equal(again.desk.parties[0]?.title, 'June forest renamed');
    assert.equal(again.desk.parties[0]?.contact?.email, 'forest@example.com');
    assert.equal(readFileSync(eventsPath, 'utf8'), before);
  });

  it('opens a tour and records a pitch against a real party', async () => {
    const directory = root();
    const events = JSON.parse(readFileSync(eventsPath, 'utf8')) as { events: { id: string; venue?: { country?: string } }[] };
    const catalogId = events.events.find((event) => event.venue?.country === 'Ireland')?.id;
    assert.ok(catalogId);
    const noted = await saveOursNote(admin, 1, { catalogPartyId: catalogId, email: 'ours@example.com' }, directory);
    const scene = await readBookingsScene(admin, directory);
    const ours = scene.parties.find((party) => party.catalogPartyId === catalogId);
    assert.equal(ours?.contact?.email, 'ours@example.com');
    const tour = await saveTour(
      admin,
      noted.version,
      { artistId: 'avan7', startsOn: '2026-06-01', endsOn: '2026-07-31', precision: 'month', availability: 'open' },
      directory,
    );
    assert.equal(tour.artistId, 'avan7');
    assert.ok(ours);
    const pitched = await setPitch(admin, tour.desk.version, tour.id, ours.id, 'talking', directory);
    assert.equal(pitched.pitches[0]?.status, 'talking');
    const booked = await setPitch(admin, pitched.version, tour.id, ours.id, 'booked', directory);
    await assert.rejects(() => setPitch(admin, pitched.version, tour.id, ours.id, 'talking', directory), /bookings was changed/);
    assert.equal(booked.pitches[0]?.status, 'booked');
    const pitchNoted = await savePitchNote(admin, booked.version, tour.id, ours.id, 'Asked for a Friday slot', directory);
    assert.equal(pitchNoted.pitches[0]?.note, 'Asked for a Friday slot');
    const cleared = await setPitch(admin, pitchNoted.version, tour.id, ours.id, 'open', directory);
    assert.equal(cleared.pitches.length, 0);
    assert.equal(readFileSync(eventsPath, 'utf8').includes('ours@example.com'), false);
  });

  it('deletes a tour and the pitches that belonged to it', async () => {
    const directory = root();
    const events = JSON.parse(readFileSync(eventsPath, 'utf8')) as { events: { id: string; venue?: { country?: string } }[] };
    const catalogId = events.events.find((event) => event.venue?.country === 'Ireland')?.id;
    assert.ok(catalogId);
    const noted = await saveOursNote(admin, 1, { catalogPartyId: catalogId, email: 'ours@example.com' }, directory);
    const scene = await readBookingsScene(admin, directory);
    const ours = scene.parties.find((party) => party.catalogPartyId === catalogId);
    assert.ok(ours);
    const kept = await saveTour(
      admin,
      noted.version,
      { artistId: 'avan7', startsOn: '2026-06-01', endsOn: '2026-07-31', precision: 'month', availability: 'open' },
      directory,
    );
    const removed = await saveTour(
      admin,
      kept.desk.version,
      { artistId: 'other', startsOn: '2026-08-01', endsOn: '2026-08-31', precision: 'month', availability: 'open' },
      directory,
    );
    const pitchedKept = await setPitch(admin, removed.desk.version, kept.id, ours.id, 'talking', directory);
    const pitchedRemoved = await setPitch(admin, pitchedKept.version, removed.id, ours.id, 'booked', directory);
    await assert.rejects(() => deleteTour({ role: 'door', actorId: 'door-1' }, pitchedRemoved.version, removed.id, directory), /bookings is not allowed/);
    await assert.rejects(() => deleteTour(admin, pitchedRemoved.version, 'missing-tour', directory), /bookings was not saved/);
    const desk = await deleteTour(admin, pitchedRemoved.version, removed.id, directory);
    assert.equal(desk.tours.some((tour) => tour.id === removed.id), false);
    assert.equal(desk.tours.some((tour) => tour.id === kept.id), true);
    assert.deepEqual(desk.pitches.map((pitch) => pitch.tourId), [kept.id]);
    await assert.rejects(() => deleteTour(admin, pitchedRemoved.version, kept.id, directory), /bookings was changed/);
  });

  it('backfills websites for parties that already have both contact channels', async () => {
    const directory = root();
    const imported = await importGoabaseWindow(admin, 1, '2026-06-01', '2026-06-30', directory, async (url) => {
      if (url.includes('offset=')) {
        return {
          partylist: [{
            id: 701,
            nameParty: 'Forest night',
            dateStart: '2026-06-18T22:00:00+02:00',
            dateEnd: '2026-06-19T06:00:00+02:00',
            nameTown: 'Berlin',
            nameCountry: 'Germany',
            isoCountry: 'DE',
            nameOrganizer: 'Forest',
            urlPartyHtml: 'https://www.goabase.net/party/forest-night/701',
            nameStatus: 'Scheduled',
          }],
        };
      }
      return { partylist: [] };
    }, async () => '');
    const typed = await saveImportedContact(admin, imported.desk.version, 'goabase-701', {
      email: 'typed@example.com',
      instagram: 'typed.example',
    }, directory);
    const requestedSites: string[] = [];
    const filled = await fillImportedContacts(
      admin,
      typed.version,
      directory,
      async (url) => {
        if (url.includes('/jsonld/701')) {
          return { organizer: { email: 'goabase@example.com' } };
        }
        if (url.includes('/json/701')) {
          return { party: { urlOrganizer: 'https://forest.example/\nhttps://www.instagram.com/forest.example/' } };
        }
        return {};
      },
      async (url) => {
        requestedSites.push(url);
        return 'Bookings: write goabase@example.com';
      },
    );
    assert.equal(filled.filledEmail, 0);
    assert.equal(filled.filledInstagram, 0);
    assert.equal(filled.filledWebsite, 1);
    assert.equal(filled.remaining, 0);
    assert.deepEqual(requestedSites, []);
    assert.equal(filled.lastId, 'goabase-701');
    assert.equal(filled.desk.parties[0]?.contact?.email, 'typed@example.com');
    assert.equal(filled.desk.parties[0]?.contact?.instagram, 'https://www.instagram.com/typed.example/');
    assert.equal(filled.desk.parties[0]?.contact?.website, 'https://forest.example/');
    assert.equal(filled.desk.parties[0]?.sourceUrl, 'https://www.goabase.net/party/forest-night/701');
    await assert.rejects(() => saveImportedContact(admin, filled.desk.version, 'goabase-701', { website: 'javascript:example' }, directory), /bookings was not saved/);
    const edited = await saveImportedContact(admin, filled.desk.version, 'goabase-701', { website: 'cosmicfactory.ch' }, directory);
    assert.deepEqual((await readBookingsScene(admin, directory)).parties.find((party) => party.id === 'goabase-701')?.contact, { website: 'https://cosmicfactory.ch/' });
    const cleared = await saveImportedContact(admin, edited.version, 'goabase-701', { website: '' }, directory);
    assert.equal(cleared.parties[0]?.contact, undefined);
  });

  it('still reads missing email and Instagram when filling a Goabase contact', async () => {
    const directory = root();
    const imported = await importGoabaseWindow(admin, 1, '2026-06-01', '2026-06-30', directory, async (url) => {
      if (!url.includes('offset=')) return {};
      return { partylist: [{
        id: 702, nameParty: 'Forest night', dateStart: '2026-06-20', nameTown: 'Berlin',
        nameCountry: 'Germany', isoCountry: 'DE',
      }] };
    });
    const filled = await fillImportedContacts(admin, imported.desk.version, directory, async (url) => {
      return url.includes('/json/702') ? { party: { urlOrganizer: 'forest.example\ninstagram.com/forest.example' } } : {};
    }, async (url) => url === 'https://forest.example/' ? 'Bookings: email office@forest.example' : '');
    assert.equal(filled.filledEmail, 1);
    assert.equal(filled.filledInstagram, 1);
    assert.deepEqual(filled.desk.parties[0]?.contact, {
      email: 'office@forest.example', instagram: 'https://www.instagram.com/forest.example/', website: 'https://forest.example/',
    });
  });

  it('keeps a guessed contact off the party until the lead is approved', async () => {
    const directory = root();
    const imported = await importGoabaseWindow(admin, 1, '2026-06-01', '2026-06-30', directory, async (url) => {
      if (url.includes('offset=')) {
        return {
          partylist: [{
            id: 801,
            nameParty: 'Lead night',
            dateStart: '2026-06-20T22:00:00+02:00',
            dateEnd: '2026-06-21T06:00:00+02:00',
            nameTown: 'Berlin',
            nameCountry: 'Germany',
            isoCountry: 'DE',
            urlOrganizer: 'https://organizer.example/',
            urlPartyHtml: 'https://www.goabase.net/party/lead-night/801',
            nameStatus: 'Scheduled',
          }],
        };
      }
      return {};
    }, async () => '');
    const saved = await saveContactLeads(admin, imported.desk.version, [{
      partyId: 'goabase-801',
      sourceUrl: 'https://lead.example/contact',
      email: 'lead@example.com',
      instagram: 'https://www.instagram.com/lead.example/',
    }], directory);
    assert.equal(saved.parties[0]?.contact?.email, undefined);
    assert.equal(saved.contactLeads.length, 1);
    const approved = await approveContactLead(admin, saved.version, saved.contactLeads[0]?.id ?? '', directory);
    assert.equal(approved.parties[0]?.contact?.email, 'lead@example.com');
    assert.equal(approved.parties[0]?.contact?.instagram, 'https://www.instagram.com/lead.example/');
    assert.equal(approved.parties[0]?.contact?.website, 'https://organizer.example/');
    assert.equal(approved.contactLeads.length, 0);
    const again = await saveContactLeads(admin, approved.version, [{
      partyId: 'goabase-801',
      sourceUrl: 'https://lead.example/other',
      email: 'other@example.com',
    }], directory);
    assert.equal(again.contactLeads.length, 0);
    const rejectedDesk = await saveContactLeads(admin, again.version, [{
      partyId: 'goabase-801',
      sourceUrl: 'https://lead.example/ig',
      instagram: 'https://www.instagram.com/other.example/',
    }], directory);
    assert.equal(rejectedDesk.contactLeads.length, 0);
    const missing = await importGoabaseWindow(admin, rejectedDesk.version, '2026-07-01', '2026-07-31', directory, async (url) => {
      if (url.includes('offset=')) {
        return {
          partylist: [{
            id: 802,
            nameParty: 'Reject night',
            dateStart: '2026-07-04T22:00:00+02:00',
            dateEnd: '2026-07-05T06:00:00+02:00',
            nameTown: 'Berlin',
            nameCountry: 'Germany',
            isoCountry: 'DE',
            urlPartyHtml: 'https://www.goabase.net/party/reject-night/802',
            nameStatus: 'Scheduled',
          }],
        };
      }
      return {};
    }, async () => '');
    const leadDesk = await saveContactLeads(admin, missing.desk.version, [{
      partyId: 'goabase-802',
      sourceUrl: 'https://lead.example/reject',
      email: 'reject@example.com',
    }], directory);
    const rejected = await rejectContactLead(admin, leadDesk.version, leadDesk.contactLeads[0]?.id ?? '', directory);
    assert.equal(rejected.parties.find((party) => party.id === 'goabase-802')?.contact?.email, undefined);
    assert.equal(rejected.contactLeads.length, 0);
  });
});
