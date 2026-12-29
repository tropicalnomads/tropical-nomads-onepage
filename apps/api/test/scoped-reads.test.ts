import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import pg from 'pg';
import { loadPublishedEventIds } from '../src/accounts.ts';
import { databaseSettings, databaseTls } from '../src/database.ts';
import { commitCreateProduction, commitProductionCommand, readProduction } from '../src/production.ts';
import { addManualSocialPost, cancelSocialForParty, listSocialPosts, readSocialArt, readSocialPost, uploadSocialArt } from '../src/social.ts';
import { closeStoredDatabase, publishedPartyDocument, readStoredCatalog } from '../src/sql-store.ts';
import { loadPartyTitles, loadPublishedParties, loadTicketCatalog } from '../src/tickets.ts';
import { loadTestEnvironment } from './test-environment.ts';

loadTestEnvironment();
const settings = databaseSettings();
after(closeStoredDatabase);

test('reads catalog metadata, ordered published documents and headliners from PostgreSQL', async (t) => {
  if (!settings) return t.skip('requires seeded local PostgreSQL');
  const client = new pg.Client({ ...settings, ssl: databaseTls() });
  await client.connect();
  t.after(() => client.end());
  const envelope = await client.query("select document from catalog_envelope where name = 'events'");
  const { rows } = await client.query("select document, headliners from party where publication = 'published' order by source_order, id");
  assert.ok(envelope.rows[0]);
  assert.ok(rows.length > 0);
  assert.deepEqual(await readStoredCatalog('events'), {
    ...envelope.rows[0].document,
    count: rows.length,
    events: rows.map((row) => publishedPartyDocument(row.document, row.headliners)),
  });
  const labels = await client.query('select document from label order by source_order, id');
  const labelEnvelope = await client.query("select document from catalog_envelope where name = 'labels'");
  assert.deepEqual(await readStoredCatalog('labels'), {
    ...labelEnvelope.rows[0].document,
    count: labels.rowCount,
    labels: labels.rows.map((row) => row.document),
  });
  assert.deepEqual(await loadTicketCatalog(), {
    parties: await loadPublishedParties(),
    eventIds: await loadPublishedEventIds(),
    titles: [...await loadPartyTitles()],
  });
});

test('uses current designer assignments and keeps Social changes scoped to their production', async (t) => {
  if (!settings) return t.skip('requires seeded local PostgreSQL');
  const client = new pg.Client({ ...settings, ssl: databaseTls() });
  await client.connect();
  const directory = mkdtempSync(join(tmpdir(), 'tn-scoped-reads-'));
  const previousRoot = process.env.TROPICAL_NOMADS_OPERATIONAL_ROOT;
  process.env.TROPICAL_NOMADS_OPERATIONAL_ROOT = directory;
  const productions: string[] = [];
  const posts: string[] = [];
  const designer = { role: 'designer', actorId: randomUUID() } as const;
  const admin = { role: 'admin', actorId: randomUUID() } as const;
  t.after(async () => {
    try {
      await client.query('delete from social_assignment where user_id = $1', [designer.actorId]);
      await client.query('delete from social_asset where post_id = any($1::text[])', [posts]);
      await client.query('delete from social_post where id = any($1::text[])', [posts]);
      await client.query('delete from production where id = any($1::text[])', [productions]);
    } finally {
      await client.end();
      if (previousRoot === undefined) delete process.env.TROPICAL_NOMADS_OPERATIONAL_ROOT;
      else process.env.TROPICAL_NOMADS_OPERATIONAL_ROOT = previousRoot;
      rmSync(directory, { recursive: true, force: true });
    }
  });

  const header = { title: 'Scoped test', dateStart: '2027-05-01', city: 'Dublin', venueName: 'Studio', currency: 'EUR', brand: 'tropical-groove' } as const;
  const event = await commitCreateProduction(admin, header);
  productions.push(event.id);
  const otherEvent = await commitCreateProduction(admin, header);
  productions.push(otherEvent.id);
  const post = await addManualSocialPost(admin, { partyId: event.id, name: 'Assigned', scheduledOn: '2027-05-01' });
  posts.push(post.id);
  const other = await addManualSocialPost(admin, { partyId: otherEvent.id, name: 'Not assigned', scheduledOn: '2027-05-01' });
  posts.push(other.id);
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);
  const asset = await uploadSocialArt(admin, post.id, jpeg);

  assert.deepEqual(await listSocialPosts(designer), []);
  await assert.rejects(() => readSocialArt(designer, asset.id), /not allowed/);
  const assignment = { id: randomUUID(), userId: designer.actorId, partyId: event.id };
  await client.query('insert into social_assignment (id, user_id, party_id, document) values ($1, $2, $3, $4)', [
    assignment.id, assignment.userId, assignment.partyId, assignment,
  ]);
  assert.deepEqual((await listSocialPosts(designer)).map((item) => item.id), [post.id]);
  assert.deepEqual(await listSocialPosts(designer, undefined, [otherEvent.id], otherEvent.id), []);
  assert.deepEqual(await readSocialArt(designer, asset.id), { bytes: jpeg, contentType: 'image/jpeg' });
  assert.deepEqual((await readSocialPost(designer, post.id)).assets, [asset]);
  await client.query("update social_assignment set document = document || '{\"revoked\": true}'::jsonb where id = $1", [assignment.id]);
  await assert.rejects(() => readSocialPost(designer, post.id), /not allowed/);
  await assert.rejects(() => readSocialArt(designer, asset.id), /not allowed/);
  assert.deepEqual((await readSocialPost(admin, post.id)).assets, [asset]);

  const saved = await commitProductionCommand(admin, event.id, event.version, { type: 'header', title: 'Edited' });
  await assert.rejects(() => commitProductionCommand(admin, event.id, event.version, { type: 'header', title: 'Stale' }), /changed/);
  assert.deepEqual(await readProduction(admin, event.id), saved);
  await cancelSocialForParty(event.id);
  await assert.rejects(() => readSocialPost(admin, post.id), /not saved/);
  assert.deepEqual((await readSocialPost(admin, other.id)).post, other);
});
