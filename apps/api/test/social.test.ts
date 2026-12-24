import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { commitCreateProduction, commitProductionCommand, readProduction } from '../src/production.ts';
import {
  acceptDesignerInvite,
  approveSocialArt,
  generateSocialForProduction,
  importOverviewHistory,
  inviteDesigner,
  listSocialPosts,
  markSocialPosted,
  readSocialPost,
  saveSocialPost,
  uploadSocialArt,
} from '../src/social.ts';
import { parseOverviewInstagram } from '../src/social-import.ts';

const admin = { role: 'admin' as const, actorId: 'admin-1' };
const designer = { role: 'designer' as const, actorId: 'designer-1' };
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

function root(): string {
  const directory = mkdtempSync(join(tmpdir(), 'tn-social-'));
  writeFileSync(
    join(directory, 'profiles.json'),
    `${JSON.stringify({
      schemaVersion: 1,
      profiles: [
        {
          sub: 'admin-1',
          email: 'admin@example.com',
          emailVerified: true,
          username: 'admin',
          givenName: 'Ada',
          familyName: 'Admin',
          providers: [{ provider: 'cognito', subject: 'admin-1' }],
          createdAt: '2026-11-08T00:00:00Z',
          updatedAt: '2026-11-08T00:00:00Z',
          status: 'active',
          role: 'admin',
        },
        {
          sub: 'designer-1',
          email: 'designer@example.com',
          emailVerified: true,
          username: 'designer',
          givenName: 'Dee',
          familyName: 'Signer',
          providers: [{ provider: 'cognito', subject: 'designer-1' }],
          createdAt: '2026-11-08T00:00:00Z',
          updatedAt: '2026-11-08T00:00:00Z',
          status: 'active',
          role: 'user',
        },
      ],
      billingAddresses: [],
      paymentMethods: [],
    })}\n`,
  );
  return directory;
}

describe('social store', () => {
  it('invites a designer, hides another event, and keeps upload approve post versioned', async () => {
    const directory = root();
    const dublin = await commitCreateProduction(admin, { title: 'Dublin', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const other = await commitCreateProduction(admin, { title: 'Amsterdam', dateStart: '2027-04-12', city: 'Amsterdam', venueName: 'Club', currency: 'EUR', brand: 'tropical-nomads' }, directory);
    const dublinPosts = await generateSocialForProduction(admin, dublin.id, '2027-02-01', true, directory);
    await generateSocialForProduction(admin, other.id, '2027-02-01', true, directory);
    const invited = await inviteDesigner(admin, { userId: 'designer-1', partyIds: [dublin.partyId ?? dublin.id] }, directory);
    assert.equal(invited.invite.userId, 'designer-1');
    const visible = await listSocialPosts(designer, directory);
    assert.equal(visible.every((post) => post.partyId === (dublin.partyId ?? dublin.id)), true);
    const otherPost = (await listSocialPosts(admin, directory)).find((post) => post.partyId === (other.partyId ?? other.id));
    assert.ok(otherPost);
    await assert.rejects(() => readSocialPost(designer, otherPost.id, directory), /not allowed/);
    const post = dublinPosts[0];
    assert.ok(post);
    await assert.rejects(() => saveSocialPost(designer, post.version, { id: post.id, channels: ['instagram', 'facebook'] }, directory), /not allowed/);
    const updated = await saveSocialPost(admin, post.version, { id: post.id, channels: ['instagram', 'facebook', 'whatsapp'], captionAlt: 'Segunda legenda' }, directory);
    assert.deepEqual(updated.channels, ['instagram', 'facebook', 'whatsapp']);
    assert.equal(updated.captionAlt, 'Segunda legenda');
    const asset = await uploadSocialArt(designer, post.id, jpeg, directory);
    const uploaded = await readSocialPost(admin, post.id, directory);
    const approved = await approveSocialArt(admin, post.id, asset.id, uploaded.post.version, directory);
    await assert.rejects(() => markSocialPosted(designer, post.id, approved.version, 'https://instagram.com/p/x', directory), /not allowed/);
    const posted = await markSocialPosted(admin, post.id, approved.version, 'https://instagram.com/p/x', directory);
    assert.equal(posted.status, 'posted');
    assert.equal(posted.liveUrl, 'https://instagram.com/p/x');
  });

  it('uses the saved event designer without changing the schedule or special-post assignments', async () => {
    const directory = root();
    const production = await commitCreateProduction(admin, { title: 'Dublin', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const baseline = await generateSocialForProduction(admin, production.id, '2027-02-01', false, directory);
    assert.equal(baseline.find((post) => post.type === 'flyer')?.designer, 'FLN');
    const current = await readProduction(admin, production.id, directory);
    assert.ok(current);
    await commitProductionCommand(admin, production.id, current.version, { type: 'set-social-default-designer', designer: ' Studio A ' }, directory);
    assert.deepEqual(await listSocialPosts(admin, directory), baseline);
    const regenerated = await generateSocialForProduction(admin, production.id, '2027-02-01', false, directory);
    assert.equal(regenerated.find((post) => post.type === 'flyer')?.designer, 'Studio A');
    assert.equal(regenerated.find((post) => post.type === 'aftermovie')?.designer, 'Nóis');
    const schedule = (posts: typeof regenerated) => posts.map(({ id, scheduledOn, hour }) => [id, scheduledOn, hour]);
    assert.deepEqual(schedule(regenerated), schedule(baseline));
    const saved = await readProduction(admin, production.id, directory);
    assert.ok(saved);
    await commitProductionCommand(admin, production.id, saved.version, { type: 'set-social-default-designer', designer: '' }, directory);
    assert.equal((await readProduction(admin, production.id, directory))?.socialDefaultDesigner, undefined);
  });

  it('accepts a register token and imports history once', async () => {
    const directory = root();
    const invited = await inviteDesigner(admin, { email: 'new@example.com', partyIds: ['party-1'] }, directory);
    assert.match(invited.registerPath ?? '', /invite=/);
    writeFileSync(
      join(directory, 'profiles.json'),
      `${JSON.stringify({
        schemaVersion: 1,
        profiles: [
          {
            sub: 'new-1',
            email: 'new@example.com',
            emailVerified: true,
            username: 'newbie',
            givenName: 'New',
            familyName: 'Bee',
            providers: [{ provider: 'cognito', subject: 'new-1' }],
            createdAt: '2026-11-08T00:00:00Z',
            updatedAt: '2026-11-08T00:00:00Z',
            status: 'active',
            role: 'user',
          },
        ],
        billingAddresses: [],
        paymentMethods: [],
      })}\n`,
    );
    const accepted = await acceptDesignerInvite(invited.invite.token, 'new-1', directory);
    assert.equal(accepted.userId, 'new-1');
    const csv = ',Data,Dia,Tipo,Designer,Post Pronto?,Postado?,,Festa,Nome,Descrição,Track,Trafego,Curtidas\n,28/01/2026,Quarta,ESTATICO,FLN,SIM,SIM,Psy Groove,New Blood,Flyers Principal,caption,,€0,190\n';
    const first = await importOverviewHistory(admin, csv, [], directory);
    const second = await importOverviewHistory(admin, csv, [], directory);
    assert.equal(first.imported, 1);
    assert.equal(second.imported, 0);
  });

  it('does not attach a Dublin-named party to another Dublin show, and rematches imported history', async () => {
    const directory = root();
    const universo = await commitCreateProduction(admin, { title: 'Universo Paralello Teaser, World Tour 2027', dateStart: '2026-12-31', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const tech = await commitCreateProduction(admin, { title: 'Tropical Groove presents: Technology & Aram', dateStart: '2026-09-19', city: 'Dublin', venueName: 'The Racket Space', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const csv = ',Data,Dia,Tipo,Designer,Post Pronto?,Postado?,,Festa,Nome,Descrição,Track,Trafego,Curtidas\n,03/09/2026,Quinta,ESTATICO,FLN,SIM,SIM,Psy Groove,19/09 - Tech Dublin,Aram\n,19/09/2026,Sexta,ESTATICO,FLN,SIM,SIM,Psy Groove,19/09 - Tech Dublin,É HOJE\n';
    const unmatched = parseOverviewInstagram(csv, [universo]);
    assert.equal(unmatched[0]?.partyId, '19-09-tech-dublin');
    assert.equal(unmatched[0]?.productionId, undefined);
    const matched = parseOverviewInstagram(csv, [universo, tech]);
    assert.equal(matched[0]?.partyId, tech.partyId ?? tech.id);
    assert.equal(matched[1]?.partyId, tech.partyId ?? tech.id);
    await importOverviewHistory(admin, csv, [universo], directory);
    assert.equal((await listSocialPosts(admin, directory))[0]?.partyId, '19-09-tech-dublin');
    await importOverviewHistory(admin, csv, [universo, tech], directory);
    const rematched = await listSocialPosts(admin, directory);
    assert.equal(rematched.length, 2);
    assert.equal(rematched[0]?.partyId, tech.partyId ?? tech.id);
    assert.equal(rematched[0]?.productionId, tech.id);
  });
});
