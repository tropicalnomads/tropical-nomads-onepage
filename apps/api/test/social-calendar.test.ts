import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { SocialPost } from 'tropical-nomads-shared';
import {
  buildSocialCalendarIcs,
  ensureSocialCalendarToken,
  readSocialCalendarIcs,
  rotateSocialCalendarToken,
  socialCalendarFeedPath,
} from '../src/social-calendar.ts';

const admin = { role: 'admin' as const, actorId: 'admin-1' };
const designer = { role: 'designer' as const, actorId: 'designer-1' };

const post = {
  id: 'post-1', version: 3, partyId: 'geral', brand: '@tropicalnomads.events',
  accounts: ['@tropicalnomads.events'], collabAccounts: [],
  type: 'custom', kind: 'feed', medium: 'static', name: 'Merry Christmas Post',
  scheduledOn: '2026-12-25', hour: '18:00', timezone: 'Europe/Dublin',
  caption: 'Secret caption', status: 'approved', designer: 'Júlio',
  artDueOn: '2026-12-25', reviewDueOn: '2026-12-25', imported: false,
  channels: ['instagram'], createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-20T00:00:00Z',
} satisfies SocialPost;

function root(): string {
  const directory = mkdtempSync(join(tmpdir(), 'tn-calendar-'));
  writeFileSync(join(directory, 'social-posts.json'), `${JSON.stringify({ schemaVersion: 1, records: [post] }, null, 2)}\n`);
  writeFileSync(join(directory, 'productions.json'), `${JSON.stringify({ schemaVersion: 1, records: [] }, null, 2)}\n`);
  return directory;
}

describe('social calendar feed', () => {
  it('builds a timezone event with a stable uid and no caption', () => {
    const ics = buildSocialCalendarIcs([post], {}, 'https://admin.tropical-nomads.com', '2026-12-24');
    assert.match(ics, /UID:post-1@tropical-nomads/);
    assert.match(ics, /DTSTART;TZID=Europe\/Dublin:20261225T180000/);
    assert.match(ics, /SUMMARY:Merry Christmas Post · Post · General/);
    assert.match(ics, /SEQUENCE:3/);
    assert.equal(ics.includes('Secret caption'), false);
    const moved = buildSocialCalendarIcs([{ ...post, scheduledOn: '2026-12-26', version: 4 }], {}, 'https://admin.tropical-nomads.com', '2026-12-24');
    assert.match(moved, /UID:post-1@tropical-nomads/);
    assert.match(moved, /DTSTART;TZID=Europe\/Dublin:20261226T180000/);
    assert.match(moved, /SEQUENCE:4/);
  });

  it('creates a token, serves the feed, and rejects a wrong token', async () => {
    const directory = root();
    await assert.rejects(() => ensureSocialCalendarToken(designer, directory), /social is not allowed/);
    const token = await ensureSocialCalendarToken(admin, directory);
    assert.equal(socialCalendarFeedPath(token).endsWith('.ics'), true);
    const ics = await readSocialCalendarIcs(token, directory, '2026-12-24');
    assert.match(ics ?? '', /Merry Christmas Post/);
    assert.equal(await readSocialCalendarIcs('0'.repeat(48), directory, '2026-12-24'), undefined);
    assert.equal(await readSocialCalendarIcs('missing', directory, '2026-12-24'), undefined);
    const rotated = await rotateSocialCalendarToken(admin, directory);
    assert.notEqual(rotated, token);
    assert.equal(await readSocialCalendarIcs(token, directory, '2026-12-24'), undefined);
    assert.match(await readSocialCalendarIcs(rotated, directory, '2026-12-24') ?? '', /BEGIN:VCALENDAR/);
  });
});
