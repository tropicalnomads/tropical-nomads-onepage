import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { updateAccounts } from '../src/accounts.ts';
import { commitCreateProduction, commitProductionCommand, readProduction } from '../src/production.ts';
import {
  acceptDesignerInvite,
  addManualSocialPost,
  approveSocialArt,
  changeSocialReviewFeedback,
  generateSocialForProduction,
  importOverviewHistory,
  inviteDesigner,
  listSocialDesigners,
  listSocialPosts,
  markSocialChannel,
  markSocialPosted,
  deleteSocialPost,
  moveSocialPost,
  readSocialArt,
  readSocialPost,
  requestSocialChanges,
  saveSocialPost,
  uploadSocialArt,
} from '../src/social.ts';
import { parseOverviewInstagram } from '../src/social-import.ts';

const admin = { role: 'admin' as const, actorId: 'admin-1' };
const designer = { role: 'designer' as const, actorId: 'designer-1' };
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 16]), Buffer.from('ftypmp42'), Buffer.alloc(4)]);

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
          username: 'juliolpiva',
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
          username: 'shivaionmusic',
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
  it('moves an open post without changing time, deadlines, or channel tracking', async () => {
    const directory = root();
    const post = await addManualSocialPost(admin, { partyId: 'geral', name: 'Move me', scheduledOn: '2027-01-07', hour: '09:30' }, directory);
    const scheduled = await markSocialChannel(admin, post.id, post.version, 'instagram', 'scheduled', '', directory);
    await assert.rejects(() => moveSocialPost(designer, post.id, scheduled.version, '2027-02-13', directory), /not allowed/);
    await assert.rejects(() => moveSocialPost(admin, post.id, scheduled.version, '2027-02-29', directory), /not saved/);
    await assert.rejects(() => moveSocialPost(admin, post.id, post.version, '2027-02-13', directory), /changed/);
    const moved = await moveSocialPost(admin, post.id, scheduled.version, '2027-02-13', directory);
    assert.equal((await readSocialPost(admin, post.id, directory)).post.scheduledOn, '2027-02-13');
    assert.equal(moved.hour, post.hour);
    assert.equal(moved.timezone, post.timezone);
    assert.equal(moved.artDueOn, post.artDueOn);
    assert.equal(moved.reviewDueOn, post.reviewDueOn);
    assert.deepEqual(moved.channelPosts, scheduled.channelPosts);
    const live = await markSocialChannel(admin, post.id, moved.version, 'instagram', 'posted', 'https://instagram.com/p/example', directory);
    await assert.rejects(() => moveSocialPost(admin, post.id, live.version, '2027-02-14', directory), /not saved/);
  });

  it('creates, saves and reads carousel posts and recognizes carousel imports', async () => {
    const directory = root();
    const post = await addManualSocialPost(admin, { partyId: 'geral', name: 'Festival highlights', scheduledOn: '2027-01-07', kind: 'carousel' }, directory);
    assert.equal(post.kind, 'carousel');
    const feed = await saveSocialPost(admin, post.version, { id: post.id, kind: 'feed' }, directory);
    await saveSocialPost(admin, feed.version, { id: post.id, kind: 'carousel' }, directory);
    assert.equal((await readSocialPost(admin, post.id, directory)).post.kind, 'carousel');
    const imported = parseOverviewInstagram('1,07/01/2027,,Carrossel,,,,,Geral,Festival highlights', []);
    assert.equal(imported[0]?.kind, 'carousel');
  });

  it('creates a weekly TBT draft only on submit, without a party campaign or duplicate', async () => {
    const directory = root();
    const input = { partyId: 'geral', type: 'tbt', name: 'Throwback Thursday', scheduledOn: '2027-01-07' };
    assert.deepEqual(await listSocialPosts(admin, directory), []);
    await assert.rejects(() => addManualSocialPost(designer, input, directory), /not allowed/);
    await assert.rejects(() => addManualSocialPost(admin, { ...input, scheduledOn: '2027-01-08' }, directory), /not saved/);
    const saved = await addManualSocialPost(admin, input, directory);
    const retry = await addManualSocialPost(admin, { ...input, name: 'Duplicate' }, directory);
    assert.equal(retry.id, saved.id);
    assert.equal(retry.name, input.name);
    assert.equal(saved.productionId, undefined);
    assert.equal(saved.status, 'planned');
    assert.deepEqual(saved.accounts, ['@tropicalnomads.events']);
    assert.equal((await listSocialPosts(admin, directory)).length, 1);
    assert.deepEqual(await listSocialPosts(admin, directory, ['specific-party']), []);
  });

  it('creates, edits, and reloads a Bookings draft without marking any channel', async () => {
    const directory = root();
    const original = await addManualSocialPost(admin, { partyId: 'geral', name: 'Old draft', scheduledOn: '2027-01-07' }, directory);
    const post = await addManualSocialPost(admin, { partyId: 'geral', type: 'bookings', name: 'Bookings draft', scheduledOn: '2027-01-07' }, directory);
    assert.equal(post.type, 'bookings');
    const changed = await saveSocialPost(admin, post.version, { id: post.id, type: 'custom' }, directory);
    await saveSocialPost(admin, changed.version, { id: post.id, type: 'bookings', caption: 'Booking inquiries' }, directory);
    const saved = (await readSocialPost(admin, post.id, directory)).post;
    assert.equal(saved.type, 'bookings');
    assert.equal(saved.caption, 'Booking inquiries');
    assert.equal(saved.channelPosts, undefined);
    assert.notEqual(saved.status, 'posted');
    assert.equal((await readSocialPost(admin, original.id, directory)).post.type, 'custom');
  });

  it('writes to the private bucket without a local media directory and leaves the draft unchanged after failed storage', async (context) => {
    const directory = root();
    const post = await addManualSocialPost(admin, { partyId: 'geral', name: 'Bucket draft', scheduledOn: '2027-01-07' }, directory);
    writeFileSync(join(directory, 'social-files'), 'local media storage is unavailable');
    const previousBucket = process.env.ASSETS_BUCKET;
    process.env.ASSETS_BUCKET = 'tropical-nomads-assets-000000000000';
    context.after(() => {
      if (previousBucket === undefined) delete process.env.ASSETS_BUCKET;
      else process.env.ASSETS_BUCKET = previousBucket;
    });
    const put = context.mock.method(S3Client.prototype, 'send', async () => { throw new Error('test storage failure'); });
    await assert.rejects(() => uploadSocialArt(admin, post.id, jpeg, directory), /test storage failure/);
    assert.deepEqual(await readSocialPost(admin, post.id, directory), { post, assets: [] });
    put.mock.mockImplementation(async (command: unknown) => {
      if (command instanceof PutObjectCommand) {
        assert.deepEqual(command.input.Body, jpeg);
        assert.equal(command.input.ContentType, 'image/jpeg');
        assert.match(command.input.Key ?? '', /^social\//);
        return {};
      }
      assert.ok(command instanceof GetObjectCommand);
      return { ContentType: 'image/jpeg', Body: { transformToByteArray: async () => jpeg } };
    });
    const asset = await uploadSocialArt(admin, post.id, jpeg, directory);
    const saved = await readSocialPost(admin, post.id, directory);
    assert.deepEqual(saved.assets, [asset]);
    assert.equal(saved.post.version, post.version + 1);
    assert.equal(saved.post.status, 'art_uploaded');
    assert.deepEqual(await readSocialArt(admin, asset.id, directory), { contentType: 'image/jpeg', bytes: jpeg });
    await assert.rejects(() => readSocialArt(designer, asset.id, directory), /not allowed/);
  });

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
    const updated = await saveSocialPost(admin, post.version, { id: post.id, channels: ['whatsapp', 'youtube', 'tiktok'], captionAlt: 'Segunda legenda' }, directory);
    assert.deepEqual(updated.channels, ['instagram', 'facebook', 'whatsapp', 'youtube', 'tiktok']);
    assert.equal(updated.captionAlt, 'Segunda legenda');
    const asset = await uploadSocialArt(designer, post.id, jpeg, directory);
    const postOnly = await readSocialPost(admin, post.id, directory);
    await assert.rejects(() => approveSocialArt(admin, post.id, asset.id, postOnly.post.version, directory), /not saved/);
    const story = await uploadSocialArt(designer, post.id, jpeg, directory, 'story');
    assert.equal(asset.format, 'post');
    assert.equal(story.format, 'story');
    assert.equal(story.version, 1);
    const uploaded = await readSocialPost(admin, post.id, directory);
    const feedbackRequested = await requestSocialChanges(admin, post.id, 'Please check the flyer title.', uploaded.post.version, directory);
    const designerBrief = await readSocialPost(designer, post.id, directory);
    assert.equal(designerBrief.post.reviewFeedback?.[0]?.authorName, 'Ada Admin');
    assert.equal(designerBrief.post.reviewFeedback?.[0]?.text, 'Please check the flyer title.');
    const approved = await approveSocialArt(admin, post.id, asset.id, feedbackRequested.version, directory);
    assert.equal(approved.approvedAssetId, asset.id);
    assert.equal(approved.approvedStoryAssetId, story.id);
    await assert.rejects(() => markSocialChannel(designer, post.id, approved.version, 'instagram', 'posted', 'https://instagram.com/p/x', directory), /not allowed/);
    await assert.rejects(() => markSocialPosted(admin, post.id, approved.version, 'https://instagram.com/p/x', directory), /not saved/);
    const postingTask = async () => (await readProduction(admin, dublin.id, directory)).tasks.find((task) => task.title === `Post: ${post.name}`);
    await assert.rejects(() => markSocialChannel(designer, post.id, approved.version, 'instagram', 'scheduled', '', directory), /not allowed/);
    let current = await markSocialChannel(admin, post.id, approved.version, 'instagram', 'scheduled', '', directory);
    assert.deepEqual((await readSocialPost(admin, post.id, directory)).post.channelPosts, { instagram: { status: 'scheduled' } });
    assert.equal(current.status, 'approved');
    assert.equal(current.liveUrl, undefined);
    assert.equal((await postingTask())?.status, 'open');
    await assert.rejects(() => markSocialChannel(admin, post.id, approved.version, 'instagram', 'pending', '', directory), /changed/);
    current = await markSocialChannel(admin, post.id, current.version, 'youtube', 'scheduled', '', directory);
    current = await markSocialChannel(admin, post.id, current.version, 'youtube', 'pending', '', directory);
    assert.deepEqual(current.channelPosts, { instagram: { status: 'scheduled' } });
    await assert.rejects(() => markSocialChannel(admin, post.id, current.version, 'instagram', 'posted', '', directory), /not saved/);
    current = await markSocialChannel(admin, post.id, current.version, 'tiktok', 'scheduled', '', directory);
    for (const channel of ['instagram', 'facebook', 'whatsapp', 'youtube', 'tiktok'] as const) {
      if (channel === 'tiktok') {
        assert.equal(current.channelPosts?.tiktok?.status, 'scheduled');
        assert.equal(current.status, 'approved');
        assert.equal((await postingTask())?.status, 'open');
        await assert.rejects(() => markSocialPosted(admin, post.id, current.version, '', directory), /not saved/);
      }
      current = await markSocialChannel(
        admin,
        post.id,
        current.version,
        channel,
        channel === 'instagram' ? 'posted' : 'skipped',
        channel === 'instagram' ? 'https://instagram.com/p/x' : '',
        directory,
      );
      if (channel !== 'tiktok') {
        assert.notEqual(current.status, 'posted');
      }
      if (channel === 'instagram') {
        await assert.rejects(() => markSocialChannel(admin, post.id, current.version, channel, 'scheduled', '', directory), /not saved/);
      }
    }
    assert.equal(current.status, 'posted');
    assert.equal(current.liveUrl, 'https://instagram.com/p/x');
    assert.equal(current.channelPosts?.instagram?.status, 'posted');
    assert.equal(current.channelPosts?.tiktok?.status, 'skipped');
    await assert.rejects(() => requestSocialChanges(admin, post.id, 'Update the date', current.version, directory), /not saved/);
    await assert.rejects(() => approveSocialArt(admin, post.id, asset.id, current.version, directory), /not saved/);
    assert.equal((await postingTask())?.status, 'done');
    await assert.rejects(() => markSocialChannel(admin, post.id, current.version, 'instagram', 'scheduled', '', directory), /not saved/);
    await assert.rejects(() => markSocialChannel(designer, post.id, current.version, 'tiktok', 'pending', '', directory), /not allowed/);
    await assert.rejects(() => markSocialChannel(admin, post.id, approved.version, 'tiktok', 'pending', '', directory), /changed/);

    current = await markSocialChannel(admin, post.id, current.version, 'tiktok', 'pending', '', directory);
    assert.equal(current.status, 'approved');
    assert.equal(current.posted, undefined);
    assert.equal(current.channelPosts?.tiktok, undefined);
    assert.equal(current.channelPosts?.instagram?.url, 'https://instagram.com/p/x');
    assert.equal((await postingTask())?.status, 'open');

    current = await markSocialChannel(admin, post.id, current.version, 'tiktok', 'skipped', '', directory);
    assert.equal(current.status, 'posted');
    assert.equal((await postingTask())?.status, 'done');
    current = await markSocialChannel(admin, post.id, current.version, 'instagram', 'pending', '', directory);
    assert.equal(current.status, 'approved');
    assert.equal(current.channelPosts?.instagram, undefined);
    assert.equal(current.channelPosts?.tiktok?.status, 'skipped');
    assert.equal(current.liveUrl, undefined);
    assert.equal((await postingTask())?.status, 'open');
  });

  it('restores the previous review status and clears the lineup flag when publishing is reopened', async () => {
    const directory = root();
    const production = await commitCreateProduction(admin, { title: 'Dublin', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const staged = await commitProductionCommand(admin, production.id, production.version, { type: 'add-stage', name: 'Main' }, directory);
    const stage = staged.stages.find((item) => item.name === 'Main');
    assert.ok(stage);
    await commitProductionCommand(admin, staged.id, staged.version, {
      type: 'add-slot', stageId: stage.id, startsAt: '20:00', artistName: 'Test Artist', artistId: '', genre: 'Psytrance', country: 'IE',
    }, directory);
    const artist = await addManualSocialPost(admin, {
      partyId: production.partyId ?? production.id, productionId: production.id, name: 'Test Artist announcement',
      type: 'artist', artistName: 'Test Artist', scheduledOn: '2027-03-01',
    }, directory);
    let current = await saveSocialPost(admin, artist.version, { id: artist.id, status: 'changes_requested' }, directory);
    for (const channel of ['instagram', 'facebook', 'whatsapp', 'youtube', 'tiktok']) {
      current = await markSocialChannel(admin, artist.id, current.version, channel, 'skipped', '', directory);
    }
    const slot = async () => (await readProduction(admin, production.id, directory)).stages.find((item) => item.id === stage.id)?.slots[0];
    assert.equal(current.status, 'posted');
    assert.equal((await slot())?.posted, true);
    current = await markSocialChannel(admin, artist.id, current.version, 'instagram', 'pending', '', directory);
    assert.equal(current.status, 'changes_requested');
    assert.equal((await slot())?.posted, false);
    assert.equal((await slot())?.genre, 'Psytrance');
  });

  it('keeps post, story, and optional motion as separate artwork slots', async () => {
    const directory = root();
    const production = await commitCreateProduction(admin, { title: 'Dublin', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const posts = await generateSocialForProduction(admin, production.id, '2027-02-01', true, directory);
    const post = posts[0];
    assert.ok(post);
    await inviteDesigner(admin, { userId: designer.actorId, partyIds: [production.partyId ?? production.id] }, directory);
    await assert.rejects(() => uploadSocialArt(designer, post.id, mp4, directory, 'post'), /not saved/);
    await assert.rejects(() => uploadSocialArt(designer, post.id, jpeg, directory, 'motion'), /not saved/);
    const motion = await uploadSocialArt(designer, post.id, mp4, directory, 'motion');
    assert.equal(motion.format, 'motion');
    assert.equal(motion.contentType, 'video/mp4');
    const listed = await readSocialPost(admin, post.id, directory);
    assert.equal(listed.assets[0]?.format, 'motion');
  });

  it('saves actionable feedback and approves only the reviewed artwork versions', async () => {
    const directory = root();
    const post = await addManualSocialPost(admin, { partyId: 'review-event', name: 'Review flyer', scheduledOn: '2027-03-01' }, directory);
    const feed = await uploadSocialArt(admin, post.id, jpeg, directory);
    const firstStory = await uploadSocialArt(admin, post.id, jpeg, directory, 'story');
    let current = (await readSocialPost(admin, post.id, directory)).post;
    await assert.rejects(() => requestSocialChanges(admin, post.id, '  ', current.version, directory), /not saved/);
    await assert.rejects(() => requestSocialChanges(designer, post.id, 'Move the logo', current.version, directory), /not allowed/);
    current = await requestSocialChanges(admin, post.id, '  Move the logo on the story.  ', current.version, directory);
    assert.equal(current.status, 'changes_requested');
    const feedback = current.reviewFeedback?.[0];
    assert.ok(feedback);
    assert.equal(feedback.text, 'Move the logo on the story.');
    assert.equal(feedback.authorId, admin.actorId);
    assert.equal(feedback.authorName, 'Ada Admin');
    const otherAdmin = { role: 'admin' as const, actorId: 'admin-2' };
    for (const actor of [otherAdmin, designer]) {
      await assert.rejects(() => changeSocialReviewFeedback(actor, post.id, current.version, feedback.id, { type: 'edit', text: 'Not mine' }, directory), /not allowed/);
      await assert.rejects(() => changeSocialReviewFeedback(actor, post.id, current.version, feedback.id, { type: 'delete' }, directory), /not allowed/);
    }
    await assert.rejects(() => saveSocialPost(otherAdmin, current.version, { id: post.id, reviewFeedback: [] }, directory), /not allowed/);
    const originalVersion = current.version;
    current = await changeSocialReviewFeedback(admin, post.id, current.version, feedback.id, { type: 'edit', text: 'Move the logo down on the story.' }, directory);
    assert.equal(current.reviewFeedback?.[0]?.createdAt, feedback.createdAt);
    assert.ok(current.reviewFeedback?.[0]?.editedAt);
    assert.equal(current.status, 'changes_requested');
    await assert.rejects(() => changeSocialReviewFeedback(admin, post.id, originalVersion, feedback.id, { type: 'delete' }, directory), /changed/);
    current = await requestSocialChanges(admin, post.id, 'Keep the feed version as is.', current.version, directory);
    assert.equal(current.reviewFeedback?.length, 2);
    const secondStory = await uploadSocialArt(admin, post.id, jpeg, directory, 'story');
    const motion = await uploadSocialArt(admin, post.id, mp4, directory, 'motion');
    current = (await readSocialPost(admin, post.id, directory)).post;
    assert.equal(current.status, 'art_uploaded');
    assert.equal(current.reviewFeedback?.[0]?.text, 'Move the logo down on the story.');
    await assert.rejects(() => approveSocialArt(admin, post.id, feed.id, current.version, directory, { storyId: firstStory.id, motionId: motion.id }), /changed/);
    await assert.rejects(() => approveSocialArt(admin, post.id, feed.id, current.version, directory, { storyId: secondStory.id, motionId: '' }), /changed/);
    current = await approveSocialArt(admin, post.id, feed.id, current.version, directory, { storyId: secondStory.id, motionId: motion.id });
    assert.equal(current.status, 'approved');
    assert.equal(current.approvedAssetId, feed.id);
    assert.equal(current.approvedStoryAssetId, secondStory.id);
    assert.equal(current.approvedMotionAssetId, motion.id);
    assert.equal(current.reviewFeedback?.length, 2);
    current = await changeSocialReviewFeedback(admin, post.id, current.version, feedback.id, { type: 'delete' }, directory);
    assert.equal(current.status, 'approved');
    assert.deepEqual(current.reviewFeedback?.map((entry) => entry.text), ['Keep the feed version as is.']);
  });

  it('uses an active designer account as the event default, or leaves new posts unassigned', async () => {
    const directory = root();
    assert.deepEqual(await listSocialDesigners(admin, directory), [
      { id: 'pending:fln', name: 'FLN', disabled: true },
      { id: admin.actorId, name: 'Júlio' },
      { id: 'pending:shivaion', name: 'Shivaion', disabled: true },
      { id: 'pending:vinius', name: 'Vinius', disabled: true },
      { id: 'pending:blazing', name: "Blazin'g", disabled: true },
    ]);
    await assert.rejects(() => listSocialDesigners(designer, directory), /not allowed/);
    const production = await commitCreateProduction(admin, { title: 'Dublin', dateStart: '2027-03-12', city: 'Dublin', venueName: 'Soundhouse', currency: 'EUR', brand: 'tropical-groove' }, directory);
    const baseline = await generateSocialForProduction(admin, production.id, '2027-02-01', false, directory);
    assert.ok(baseline.every((post) => !post.designer && !post.designerUserId));
    assert.equal(baseline.some((post) => post.type === 'tbt'), false);
    const current = await readProduction(admin, production.id, directory);
    assert.ok(current);
    for (const id of ['Studio A', 'designer-1']) {
      await assert.rejects(() => commitProductionCommand(admin, production.id, current.version, { type: 'set-social-default-designer', designer: id }, directory), /not saved/);
    }
    await inviteDesigner(admin, { userId: designer.actorId, partyIds: ['another-party'] }, directory);
    const roster = await listSocialDesigners(admin, directory);
    assert.deepEqual(roster, [
      { id: 'pending:fln', name: 'FLN', disabled: true },
      { id: admin.actorId, name: 'Júlio' },
      { id: designer.actorId, name: 'Shivaion' },
      { id: 'pending:vinius', name: 'Vinius', disabled: true },
      { id: 'pending:blazing', name: "Blazin'g", disabled: true },
    ]);
    await commitProductionCommand(admin, production.id, current.version, { type: 'set-social-default-designer', designer: ' designer-1 ' }, directory);
    assert.deepEqual(await listSocialPosts(admin, directory), baseline);
    const leftoverPath = join(directory, 'social-posts.json');
    const leftoverFile = JSON.parse(readFileSync(leftoverPath, 'utf8')) as { schemaVersion: number; records: typeof baseline };
    const flyer = baseline[0];
    assert.ok(flyer);
    leftoverFile.records.push({ ...flyer, id: 'social-tbt-leftover', type: 'tbt', name: 'TBT 2027-02-11', designer: 'FLN' });
    writeFileSync(leftoverPath, `${JSON.stringify(leftoverFile, null, 2)}\n`);
    assert.equal((await readSocialPost(admin, 'social-tbt-leftover', directory)).post.designer, '');
    const regenerated = await generateSocialForProduction(admin, production.id, '2027-02-01', false, directory);
    assert.ok(regenerated.every((post) => post.designer === 'Shivaion' && post.designerUserId === designer.actorId));
    assert.equal(regenerated.some((post) => post.type === 'tbt'), false);
    assert.deepEqual(await listSocialPosts(designer, directory), []);
    const schedule = (posts: typeof regenerated) => posts.map(({ id, scheduledOn, hour }) => [id, scheduledOn, hour]);
    assert.deepEqual(schedule(regenerated), schedule(baseline));
    const [unchanged, cleared] = regenerated;
    assert.ok(unchanged && cleared);
    const same = await saveSocialPost(admin, unchanged.version, { id: unchanged.id, designerUserId: designer.actorId }, directory);
    assert.equal(same.designerOverride, undefined);
    const unassigned = await saveSocialPost(admin, cleared.version, { id: cleared.id, designerUserId: '' }, directory);
    assert.equal(unassigned.designerUserId, undefined);
    assert.equal(unassigned.designerOverride, true);
    const refreshed = (await generateSocialForProduction(admin, production.id, '2027-02-01', false, directory)).find((post) => post.id === cleared.id);
    assert.equal(refreshed?.designer, '');
    await assert.rejects(() => saveSocialPost(admin, unassigned.version, { id: cleared.id, designerUserId: designer.actorId }, directory), /was changed/);
    const saved = await readProduction(admin, production.id, directory);
    assert.ok(saved);
    await commitProductionCommand(admin, production.id, saved.version, { type: 'set-social-default-designer', designer: '' }, directory);
    assert.equal((await readProduction(admin, production.id, directory))?.socialDefaultDesigner, undefined);
  });

  it('validates brief assignments and includes posts matched through their production', async () => {
    const directory = root();
    const input = { partyId: 'old-event-id', productionId: 'production-1', scheduledOn: '2027-03-12', name: 'Manual' };
    const post = await addManualSocialPost(admin, input, directory);
    assert.equal(post.designer, '');
    assert.deepEqual(await listSocialPosts(admin, directory, ['new-event-id']), []);
    assert.deepEqual(await listSocialPosts(admin, directory, ['new-event-id'], 'production-1'), [post]);
    await assert.rejects(() => saveSocialPost(admin, post.version, { id: post.id, designerUserId: designer.actorId }, directory), /not saved/);
    const labelled = await saveSocialPost(admin, post.version, { id: post.id, designer: 'FLN' }, directory);
    assert.equal(labelled.designer, 'FLN');
    assert.equal(labelled.designerUserId, undefined);
    assert.equal(labelled.designerOverride, true);
    await inviteDesigner(admin, { userId: designer.actorId, partyIds: [post.partyId] }, directory);
    await assert.rejects(() => saveSocialPost(designer, labelled.version, { id: post.id, designerUserId: designer.actorId }, directory), /not allowed/);
    await assert.rejects(() => saveSocialPost(designer, labelled.version, { id: post.id, name: 'Nope' }, directory), /not allowed/);
    const assigned = await saveSocialPost(admin, labelled.version, { id: post.id, designerUserId: designer.actorId }, directory);
    assert.equal(assigned.designer, 'Shivaion');
    assert.equal(assigned.designerUserId, designer.actorId);
    assert.equal(assigned.designerOverride, true);
    await updateAccounts((accounts) => ({
      ...accounts,
      profiles: accounts.profiles.map((profile) => profile.sub === designer.actorId ? { ...profile, status: 'disabled' } : profile),
    }), directory);
    assert.deepEqual(await listSocialDesigners(admin, directory), [
      { id: 'pending:fln', name: 'FLN', disabled: true },
      { id: admin.actorId, name: 'Júlio' },
      { id: 'pending:shivaion', name: 'Shivaion', disabled: true },
      { id: 'pending:vinius', name: 'Vinius', disabled: true },
      { id: 'pending:blazing', name: "Blazin'g", disabled: true },
    ]);
    await assert.rejects(() => saveSocialPost(admin, assigned.version, { id: post.id, designerUserId: designer.actorId }, directory), /not saved/);
    await assert.rejects(() => saveSocialPost(admin, assigned.version, { id: post.id, designerUserId: 'pending:fln' }, directory), /not saved/);
    const adminAssigned = await saveSocialPost(admin, assigned.version, { id: post.id, designerUserId: admin.actorId }, directory);
    assert.equal(adminAssigned.designer, 'Júlio');
    assert.equal(adminAssigned.designerUserId, admin.actorId);
    const formatted = await saveSocialPost(admin, adminAssigned.version, { id: post.id, kind: 'reel' }, directory);
    assert.equal(formatted.kind, 'reel');
    assert.equal(formatted.medium, 'motion');
    await assert.rejects(() => saveSocialPost(designer, formatted.version, { id: post.id, kind: 'reel' }, directory), /not allowed/);
    const edited = await saveSocialPost(admin, formatted.version, {
      id: post.id, name: 'Natal flyer', type: 'flyer', artistName: '', scheduledOn: '2026-12-25',
      hour: '19:30', timezone: 'America/Sao_Paulo', artDueOn: '2026-12-20', reviewDueOn: '2026-12-24',
      brand: '@psy.groove', accounts: ['@psy.groove'], collabAccounts: ['@tropicalnomads.events'],
    }, directory);
    assert.equal(edited.name, 'Natal flyer');
    assert.equal(edited.type, 'flyer');
    assert.equal(edited.artistName, undefined);
    assert.equal(edited.scheduledOn, '2026-12-25');
    assert.equal(edited.hour, '19:30');
    assert.equal(edited.timezone, 'America/Sao_Paulo');
    assert.equal(edited.brand, '@psy.groove');
    assert.deepEqual(edited.accounts, ['@psy.groove']);
    assert.deepEqual(edited.collabAccounts, ['@tropicalnomads.events']);
    const moved = await saveSocialPost(admin, edited.version, { id: post.id, partyId: 'geral' }, directory);
    assert.equal(moved.partyId, 'geral');
    assert.equal(moved.productionId, undefined);
    await assert.rejects(() => saveSocialPost(designer, moved.version, { id: post.id, partyId: post.partyId }, directory), /not allowed/);
    await assert.rejects(() => saveSocialPost(admin, moved.version, { id: post.id, name: '' }, directory), /not saved/);
    await assert.rejects(() => deleteSocialPost(designer, moved.id, moved.version, directory), /not allowed/);
    await assert.rejects(() => deleteSocialPost(admin, moved.id, moved.version - 1, directory), /was changed/);
    await deleteSocialPost(admin, moved.id, moved.version, directory);
    await assert.rejects(() => readSocialPost(admin, moved.id, directory), /not saved/);
    assert.equal((await listSocialPosts(admin, directory)).some((item) => item.id === moved.id), false);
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
    assert.equal((await listSocialPosts(admin, directory))[0]?.designer, 'FLN');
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
