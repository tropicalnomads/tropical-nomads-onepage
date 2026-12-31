import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, describe, it } from 'node:test';
import pg from 'pg';
import { createSessionTools, sessionCookieName } from '../../../packages/account/src/session.ts';
import { createArtistProfile, patchArtistPressKit, readArtistSave, withProfile } from '../src/artists.ts';
import { databaseSettings, databaseTls } from '../src/database.ts';
import { handlePrivate } from '../src/private-api.ts';
import { closeStoredDatabase, insertStoredArtist, readStoredArtist } from '../src/sql-store.ts';
import { loadTestEnvironment } from './test-environment.ts';

loadTestEnvironment();
const settings = databaseSettings();
after(closeStoredDatabase);

describe('create-only artist save', () => {
  it('refuses a caller-supplied ID', async () => {
    await assert.rejects(() => createArtistProfile({ id: 'existing-id', name: 'Synthetic Artist' }), /artist was not saved/);
  });

  it('requires an active admin, creates one canonical ID and never overwrites it', async (t) => {
    if (!settings) return t.skip('requires disposable local PostgreSQL');
    const client = new pg.Client({ ...settings, ssl: databaseTls() });
    await client.connect();
    const suffix = randomUUID();
    const sub = `artist-admin-${suffix}`;
    const id = `synthetic-artist-${suffix}`;
    const rollbackId = `rollback-${suffix}`;
    const secret = process.env.ACCOUNT_SESSION_SECRET;
    assert.ok(secret);
    const sessions = createSessionTools(() => secret);
    const cookie = `${sessionCookieName}=${sessions.createSessionToken(sub)}`;
    const draft = { name: `Sýnthetic Artist ${suffix}`, bio: 'Original profile' };
    const request = (session: string | undefined, artist = draft) => handlePrivate({
      token: sessions.sealPayload({ action: 'create-artist', input: { caller: { actorId: sub, role: 'admin' }, artist } }, 60),
    }, session);
    t.after(async () => {
      try {
        await client.query('delete from artist where id = any($1)', [[id, rollbackId]]);
        await client.query('delete from profile where sub = $1', [sub]);
      } finally {
        await client.end();
      }
    });

    assert.equal((await request(undefined)).body.ok, false);
    const now = new Date().toISOString();
    const profile = {
      sub, email: `${sub}@example.test`, username: sub, givenName: 'Synthetic', familyName: 'Artist',
      emailVerified: true, providers: [{ provider: 'cognito', subject: sub }], status: 'active', role: 'designer',
      createdAt: now, updatedAt: now,
    };
    await client.query(
      `insert into profile (sub,email,email_verified,username,given_name,family_name,created_at,updated_at,status,role,document)
       values ($1,$2,true,$1,'Synthetic','Artist',$3,$3,'active','designer',$4)`, [sub, profile.email, now, profile],
    );
    assert.equal((await request(cookie)).body.ok, false);
    assert.equal(await readStoredArtist(id), undefined);
    await client.query("update profile set role = 'admin', document = document || '{\"role\":\"admin\"}' where sub = $1", [sub]);

    const results = await Promise.all([request(cookie), request(cookie)]);
    assert.equal(results.filter(({ body }) => body.ok).length, 2);
    assert.deepEqual(results.map(({ body }) => body.result).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))), [{ exists: true }, { id }]);
    assert.deepEqual((await request(cookie, { ...draft, bio: 'Must not overwrite' })).body.result, { exists: true });
    assert.equal((await readStoredArtist(id))?.bio, 'Original profile');

    await assert.rejects(() => insertStoredArtist({ id: rollbackId, name: 'Fixture artist' }, async () => {
      throw new Error('Photo could not be stored');
    }), /Photo could not be stored/);
    assert.equal(await readStoredArtist(rollbackId), undefined, 'Incomplete creations are rolled back');
  });
});

describe('artist country', () => {
  it('keeps the country name and its code', () => {
    const saved = readArtistSave({ name: 'After June', country: 'Brazil', isoCountry: 'br', genres: ['Full-On'] });
    assert.equal(saved.country, 'Brazil');
    assert.equal(saved.isoCountry, 'BR');
  });

  it('leaves an omitted code unchanged and clears an empty code', () => {
    assert.equal(readArtistSave({ name: 'After June', country: 'Brazil', genres: [] }).isoCountry, undefined);
    assert.equal(readArtistSave({ name: 'After June', country: '', isoCountry: '', genres: [] }).isoCountry, '');
  });

  it('replaces a stored flag when the country changes', () => {
    const saved = readArtistSave({ name: 'After June', country: 'American Samoa', isoCountry: 'AS', genres: [] });
    const next = withProfile({ id: 'after-june', name: 'After June', country: 'BR', isoCountry: 'BR', countryFlag: '🇧🇷' }, saved);
    assert.equal(next.country, 'American Samoa');
    assert.equal(next.isoCountry, 'AS');
    assert.equal(next.countryFlag, 'AS');
    const cleared = withProfile(next, readArtistSave({ name: 'After June', country: '', isoCountry: '', genres: [] }));
    assert.equal('isoCountry' in cleared, false);
    assert.equal('countryFlag' in cleared, false);
    const kept = withProfile(
      { countryFlag: '🇧🇷', isoCountry: 'BR', country: 'Brazil' },
      readArtistSave({ name: 'After June', country: 'Brazil', genres: [] }),
    );
    assert.equal(kept.countryFlag, '🇧🇷');
    assert.equal(kept.isoCountry, 'BR');
  });
});

describe('press kit patch', () => {
  it('sets id and pressKit without wiping bio, photo, or socials', () => {
    const next = patchArtistPressKit(
      {
        name: 'Aram',
        bio: 'Forest bio',
        photo: '/artist-portraits/aram.png',
        instagram: 'https://www.instagram.com/aram/',
        genres: ['Forest'],
        links: { youtube: 'https://www.youtube.com/@aram' },
      },
      'https://drive.google.com/drive/folders/1b6tTn0fgK6M9IFVWbdwkRMvvnMTKm-nU',
    );
    assert.equal(next.id, 'aram');
    assert.equal(next.bio, 'Forest bio');
    assert.equal(next.photo, '/artist-portraits/aram.png');
    assert.equal(next.instagram, 'https://www.instagram.com/aram/');
    assert.deepEqual(next.links, {
      youtube: 'https://www.youtube.com/@aram',
      pressKit: 'https://drive.google.com/drive/folders/1b6tTn0fgK6M9IFVWbdwkRMvvnMTKm-nU',
    });
  });

  it('does not overwrite a different existing kit', () => {
    const next = patchArtistPressKit(
      { id: 'fnx', name: 'FNX', bio: 'Live', links: { pressKit: 'https://drive.google.com/drive/folders/kept' } },
      'https://drive.google.com/drive/folders/harvested',
    );
    assert.equal((next.links as { pressKit: string }).pressKit, 'https://drive.google.com/drive/folders/kept');
    assert.equal(next.bio, 'Live');
  });

  it('lets an explicit edit replace a private link without touching either bio or other links', () => {
    const artist = {
      id: 'aram', name: 'Aram', bio: 'Forest bio', bioPt: 'Biografia',
      links: { pressKit: 'https://example.com/private', youtube: 'https://www.youtube.com/@aram' },
    };
    assert.deepEqual(patchArtistPressKit(artist, 'https://example.com/public', true), {
      ...artist, links: { ...artist.links, pressKit: 'https://example.com/public' },
    });
    assert.throws(() => patchArtistPressKit(artist, 'http://example.com/public', true));
  });
});
