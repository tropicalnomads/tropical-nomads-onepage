import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  decideAccess,
  detectSocialArtwork,
  canMoveSocialPost,
  generateCampaignShell,
  generalSocialPartyId,
  weeklySocialTbtId,
  generateSocialPlan,
  mergeRegeneratedPlan,
  normalizeAccountEmail,
  parseProfiles,
  parseSocialAsset,
  parseSocialAssignment,
  parseSocialExtra,
  parseSocialInvite,
  liveUrlFromChannelPosts,
  parseSocialPost,
  socialArtFormats,
  socialArtFormatAllows,
  socialAssetLimit,
  socialMediumForKind,
  socialPostKinds,
  socialChannelPostsSettled,
  socialChannelPostStatuses,
  socialChannels,
  socialReviewFeedbackLimit,
  postponeSocialPosts,
  cancelSocialPosts,
  syncArtistPosts,
  buildCaption,
  canonicalPressKitName,
  isLegacyGeneratedCaption,
  type Production,
  type Role,
  type SocialArtFormat,
  type SocialAsset,
  type SocialAssignment,
  type SocialChannel,
  type SocialChannelPostStatus,
  matchSocialDesignerKey,
  pendingSocialDesignerId,
  socialDesignerRoster,
  type SocialDesigner,
  type SocialExtra,
  type SocialInvite,
  type SocialPost,
} from 'tropical-nomads-shared';
import { activeDesigner, loadAccounts, loadActiveDesigner, loadProfile, updateAccounts, type AccountFile } from './accounts.ts';
import { usingDatabase } from './database.ts';
import { operationalDirectory } from './operational.ts';
import { assetsBucketName, deleteSocialObject, putSocialObject, readSocialObject } from './object-store.ts';
import { loadAdminParties } from './parties.ts';
import { commitProductionCommand, findProduction, listProductions, readProduction } from './production.ts';
import {
  commitStoredSocialUpload,
  deleteStoredSocialPosts,
  readStoredActiveDesignerProfiles,
  readStoredSocial,
  readStoredSocialAsset,
  readStoredSocialAssetsForPost,
  readStoredSocialAssignmentsForUser,
  readStoredSocialExtrasForParty,
  readStoredSocialPost,
  readStoredSocialPostsForParties,
  replaceStoredSocial,
  updateStoredSocialPostIfVersion,
  upsertStoredSocialPosts,
} from './sql-store.ts';
import { parseOverviewInstagram } from './social-import.ts';
import { readPartyCatalog } from './catalog.ts';
import { readCatalog } from './published.ts';

export interface SocialCaller {
  role: Role;
  actorId: string;
}

const denied = 'social is not allowed';
const rejected = 'social was not saved';
const changed = 'social was changed';

function newId(prefix: string): string {
  return `${prefix}-${randomBytes(6).toString('hex')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rootOf(root?: string): string {
  return root ?? operationalDirectory();
}

function readJson<T>(root: string, file: string, parse: (value: unknown) => T | undefined): T[] {
  const path = join(root, file);
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (!isRecord(parsed) || !Array.isArray(parsed.records)) {
      throw new Error(rejected);
    }
    return parsed.records.flatMap((record) => {
      const value = parse(record);
      return value ? [value] : [];
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

function writeJson(root: string, file: string, records: readonly unknown[]): void {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify({ schemaVersion: 1, records }, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

function parsePost(value: unknown): SocialPost | undefined {
  const parsed = parseSocialPost(value);
  return parsed.ok ? parsed.value : undefined;
}
function parseInvite(value: unknown): SocialInvite | undefined {
  const parsed = parseSocialInvite(value);
  return parsed.ok ? parsed.value : undefined;
}
function parseAssignment(value: unknown): SocialAssignment | undefined {
  const parsed = parseSocialAssignment(value);
  return parsed.ok ? parsed.value : undefined;
}
function parseAsset(value: unknown): SocialAsset | undefined {
  const parsed = parseSocialAsset(value);
  return parsed.ok ? parsed.value : undefined;
}
function parseExtra(value: unknown): SocialExtra | undefined {
  const parsed = parseSocialExtra(value);
  return parsed.ok ? parsed.value : undefined;
}

export async function listAllSocialPosts(root?: string): Promise<SocialPost[]> {
  return (await readPosts(root)).map(displayPost);
}

async function readPosts(root?: string): Promise<SocialPost[]> {
  if (usingDatabase(root)) {
    return (await readStoredSocial('posts')).flatMap((item) => parsePost(item) ?? []);
  }
  return readJson(rootOf(root), 'social-posts.json', parsePost);
}
async function readEventPosts(partyIds: readonly string[], productionId?: string, root?: string): Promise<SocialPost[]> {
  if (usingDatabase(root)) {
    return (await readStoredSocialPostsForParties(partyIds, productionId)).flatMap((item) => parsePost(item) ?? []);
  }
  const allowed = new Set(partyIds);
  return (await readPosts(root)).filter((post) => allowed.has(post.partyId) || (productionId && post.productionId === productionId));
}

async function writeStoredPostDiff(current: readonly SocialPost[], next: readonly SocialPost[]): Promise<void> {
  const currentById = new Map(current.map((post) => [post.id, post]));
  const nextIds = new Set(next.map((post) => post.id));
  await deleteStoredSocialPosts(current.filter((post) => !nextIds.has(post.id)).map((post) => post.id));
  await upsertStoredSocialPosts(next.filter((post) => JSON.stringify(currentById.get(post.id)) !== JSON.stringify(post)));
}

async function writePosts(root: string | undefined, records: readonly SocialPost[]): Promise<void> {
  const unique = [...new Map(records.map((post) => [post.id, post])).values()];
  if (usingDatabase(root)) {
    await writeStoredPostDiff(await readPosts(root), unique);
    return;
  }
  writeJson(rootOf(root), 'social-posts.json', unique);
}

async function writePartyPosts(root: string | undefined, partyId: string, posts: readonly SocialPost[]): Promise<void> {
  if (usingDatabase(root)) {
    const unique = [...new Map(posts.map((post) => [post.id, post])).values()];
    await writeStoredPostDiff(await readEventPosts([partyId], undefined, root), unique);
    return;
  }
  const latest = await readPosts(root);
  await writePosts(root, [...latest.filter((post) => post.partyId !== partyId), ...posts]);
}
async function readInvites(root?: string): Promise<SocialInvite[]> {
  if (usingDatabase(root)) return (await readStoredSocial('invites')).flatMap((item) => parseInvite(item) ?? []);
  return readJson(rootOf(root), 'social-invites.json', parseInvite);
}
async function writeInvites(root: string | undefined, records: readonly SocialInvite[]): Promise<void> {
  if (usingDatabase(root)) {
    await replaceStoredSocial('invites', records);
    return;
  }
  writeJson(rootOf(root), 'social-invites.json', records);
}
async function readAssignments(root?: string): Promise<SocialAssignment[]> {
  if (usingDatabase(root)) return (await readStoredSocial('assignments')).flatMap((item) => parseAssignment(item) ?? []);
  return readJson(rootOf(root), 'social-assignments.json', parseAssignment);
}
async function writeAssignments(root: string | undefined, records: readonly SocialAssignment[]): Promise<void> {
  if (usingDatabase(root)) {
    await replaceStoredSocial('assignments', records);
    return;
  }
  writeJson(rootOf(root), 'social-assignments.json', records);
}
async function readAssets(root?: string): Promise<SocialAsset[]> {
  if (usingDatabase(root)) return (await readStoredSocial('assets')).flatMap((item) => parseAsset(item) ?? []);
  return readJson(rootOf(root), 'social-assets.json', parseAsset);
}
async function writeAssets(root: string | undefined, records: readonly SocialAsset[]): Promise<void> {
  if (usingDatabase(root)) {
    await replaceStoredSocial('assets', records);
    return;
  }
  writeJson(rootOf(root), 'social-assets.json', records);
}
async function readExtras(root?: string): Promise<SocialExtra[]> {
  if (usingDatabase(root)) return (await readStoredSocial('extras')).flatMap((item) => parseExtra(item) ?? []);
  return readJson(rootOf(root), 'social-extras.json', parseExtra);
}
async function writeExtras(root: string | undefined, records: readonly SocialExtra[]): Promise<void> {
  if (usingDatabase(root)) {
    await replaceStoredSocial('extras', records);
    return;
  }
  writeJson(rootOf(root), 'social-extras.json', records);
}

function assignmentScope(assignments: readonly SocialAssignment[], userId: string) {
  return {
    partyIds: assignments.filter((item) => item.userId === userId && !item.revoked).map((item) => item.partyId),
    revoked: false,
  };
}

function assertAdmin(caller: SocialCaller): void {
  const decision = decideAccess({ action: 'manage-social', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
}

async function readUserAssignments(actorId: string, root?: string): Promise<SocialAssignment[]> {
  if (usingDatabase(root)) {
    return (await readStoredSocialAssignmentsForUser(actorId)).flatMap((record) => parseAssignment(record) ?? []);
  }
  return readAssignments(root);
}

async function assertPartyAccess(action: 'read-social' | 'upload-social-art', caller: SocialCaller, partyId: string, root?: string): Promise<void> {
  const assignment = caller.role === 'designer' ? assignmentScope(await readUserAssignments(caller.actorId, root), caller.actorId) : undefined;
  const decision = decideAccess({
    action,
    role: caller.role,
    actorId: caller.actorId,
    partyId,
    assignment,
  });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
}

function displayPost(post: SocialPost): SocialPost {
  if (!post.designer || post.designerUserId || post.designerOverride || post.imported || post.posted || post.status === 'posted') return post;
  return { ...post, designer: '' };
}

export async function listSocialDesigners(caller: SocialCaller, root?: string): Promise<SocialDesigner[]> {
  assertAdmin(caller);
  const profiles = await loadRosterProfiles(root);
  return socialDesignerRoster.map((person) => {
    const matches = profiles.filter((profile) => activeDesigner(profile) && matchSocialDesignerKey(profile) === person.key);
    const preferred = matches.find((profile) => profile.username.trim().toLowerCase() === person.usernames[0]) ?? matches[0];
    const designer = preferred ? activeDesigner(preferred) : undefined;
    return designer ?? { id: pendingSocialDesignerId(person.key), name: person.name, disabled: true };
  });
}

async function loadRosterProfiles(root?: string) {
  if (!usingDatabase(root)) return (await loadAccounts(root)).profiles;
  const parsed = parseProfiles(await readStoredActiveDesignerProfiles());
  if (!parsed.ok) throw new Error('account file is not a file');
  return parsed.value;
}

export async function listSocialPosts(caller: SocialCaller, root?: string, partyIds?: readonly string[], productionId?: string): Promise<SocialPost[]> {
  if (caller.role === 'admin') {
    assertAdmin(caller);
    const posts = partyIds === undefined ? await readPosts(root) : await readEventPosts(partyIds, productionId, root);
    return posts.map(displayPost);
  }
  if (caller.role !== 'designer') {
    throw new Error(denied);
  }
  const allowed = new Set(await designerPartyIds(caller.actorId, root));
  const requested = partyIds === undefined ? undefined : new Set(partyIds);
  const posts = await readEventPosts([...allowed], undefined, root);
  return posts.filter((post) => allowed.has(post.partyId) &&
    (requested === undefined || requested.has(post.partyId) || (productionId && post.productionId === productionId))).map(displayPost);
}

export async function readSocialPost(caller: SocialCaller, id: string, root?: string): Promise<{ post: SocialPost; assets: SocialAsset[] }> {
  const stored = usingDatabase(root) ? await readStoredSocialPost(id) : undefined;
  const post = usingDatabase(root) ? parsePost(stored) : (await readPosts(root)).find((item) => item.id === id);
  if (!post) {
    throw new Error(rejected);
  }
  await assertPartyAccess('read-social', caller, post.partyId, root);
  const assets = usingDatabase(root)
    ? (await readStoredSocialAssetsForPost(id)).flatMap((item) => parseAsset(item) ?? [])
    : (await readAssets(root)).filter((asset) => asset.postId === id);
  return { post: displayPost(post), assets };
}

export async function listSocialExtras(caller: SocialCaller, partyId: string, root?: string): Promise<SocialExtra[]> {
  await assertPartyAccess('read-social', caller, partyId, root);
  if (usingDatabase(root)) {
    return (await readStoredSocialExtrasForParty(partyId)).flatMap((item) => parseExtra(item) ?? []);
  }
  return (await readExtras(root)).filter((extra) => extra.partyId === partyId);
}

export async function saveSocialExtra(caller: SocialCaller, extra: unknown, root?: string): Promise<SocialExtra> {
  assertAdmin(caller);
  const parsed = parseSocialExtra(isRecord(extra) && typeof extra.id !== 'string' ? { ...extra, id: newId('extra') } : extra);
  if (!parsed.ok) {
    throw new Error(rejected);
  }
  const extras = await readExtras(root);
  const next = [...extras.filter((item) => item.id !== parsed.value.id), parsed.value];
  await writeExtras(root, next);
  return parsed.value;
}

async function eventFromProduction(production: Production, root?: string) {
  const defaultDesigner = await loadActiveDesigner(production.socialDefaultDesigner, root);
  return {
    id: production.partyId ?? production.id,
    title: production.title,
    dateStart: production.dateStart,
    city: production.city,
    brand: production.brand,
    productionId: production.id,
    ...(defaultDesigner ? { defaultDesigner } : {}),
  };
}

async function readSocialProduction(caller: SocialCaller, productionId: string, root?: string): Promise<Production> {
  assertAdmin(caller);
  const production = await findProduction(caller, productionId, root);
  if (!production) throw new Error(rejected);
  return production;
}

export async function generateSocialForProduction(
  caller: SocialCaller,
  productionId: string,
  today: string,
  shellOnly: boolean,
  root?: string,
): Promise<SocialPost[]> {
  const production = await readSocialProduction(caller, productionId, root);
  const extras = await listSocialExtras(caller, production.partyId ?? production.id, root);
  const artists = production.stages.flatMap((stage) =>
    stage.slots
      .filter((slot) => slot.artistName.trim() !== '' && slot.artistName !== 'End')
      .map((slot) => ({ name: slot.artistName, ...(slot.artistId ? { id: slot.artistId } : {}) })),
  );
  const input = { event: await eventFromProduction(production, root), artists, extras, today, now: new Date().toISOString() };
  const generated = shellOnly ? generateCampaignShell(input) : generateSocialPlan(input);
  const partyId = production.partyId ?? production.id;
  const current = await readEventPosts([partyId], undefined, root);
  const refreshed = await fillCaptions(current, production, extras, root);
  if (refreshed.some((post, index) => post.caption !== current[index]?.caption)) {
    await writePartyPosts(root, partyId, refreshed);
  }
  const merged = (await fillCaptions(mergeRegeneratedPlan(refreshed, generated), production, extras, root)).filter(
    (post) => post.type !== 'tbt' || post.imported,
  );
  await writePartyPosts(root, partyId, merged);
  await syncSocialTasks(caller, production, merged, root);
  return merged;
}

interface CaptionCatalogArtist {
  name: string;
  bio?: string;
  bioPt?: string;
  country?: string;
  isoCountry?: string;
  countryFlag?: string;
  genres?: string[];
  instagram?: string;
  soundcloud?: string;
  releases?: { label: string; href: string }[];
  sets?: { label: string; href: string }[];
  links?: { pressKit?: string };
}

function captionCatalog(): CaptionCatalogArtist[] {
  try {
    const stored = readCatalog('artists');
    if (!isRecord(stored) || !Array.isArray(stored.artists)) {
      return [];
    }
    return stored.artists.flatMap((item) => {
      if (!isRecord(item) || typeof item.name !== 'string' || item.name.trim() === '') {
        return [];
      }
      return [{
        name: item.name,
        ...(typeof item.bio === 'string' ? { bio: item.bio } : {}),
        ...(typeof item.bioPt === 'string' ? { bioPt: item.bioPt } : {}),
        ...(typeof item.country === 'string' ? { country: item.country } : {}),
        ...(typeof item.isoCountry === 'string' ? { isoCountry: item.isoCountry } : {}),
        ...(typeof item.countryFlag === 'string' ? { countryFlag: item.countryFlag } : {}),
        ...(Array.isArray(item.genres) ? { genres: item.genres.filter((genre): genre is string => typeof genre === 'string') } : {}),
        ...(typeof item.instagram === 'string' ? { instagram: item.instagram } : {}),
        ...(typeof item.soundcloud === 'string' ? { soundcloud: item.soundcloud } : {}),
        ...(isRecord(item.links) && typeof item.links.pressKit === 'string' ? { links: { pressKit: item.links.pressKit } } : {}),
      }];
    });
  } catch {
    return [];
  }
}

function findCaptionArtist(artists: readonly CaptionCatalogArtist[], name: string | undefined): CaptionCatalogArtist | undefined {
  if (!name || name.trim() === '') {
    return undefined;
  }
  const folded = name.trim().toLowerCase();
  return artists.find((item) => item.name === name)
    ?? artists.find((item) => canonicalPressKitName(item.name) === canonicalPressKitName(name))
    ?? artists.find((item) => folded.startsWith(`${item.name.trim().toLowerCase()} `) || item.name.trim().toLowerCase().startsWith(`${folded} `));
}

function nightMinutes(value: string | undefined): number {
  const match = /(\d{2}):(\d{2})/.exec(value ?? '');
  if (!match) {
    return Number.MAX_SAFE_INTEGER;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return ((hour < 12 ? hour + 24 : hour) * 60) + minute;
}

async function captionVenue(production: Production, root?: string): Promise<string> {
  if (production.venueName.trim() !== '') {
    return production.venueName.trim();
  }
  try {
    const party = (await loadAdminParties(root)).find((item) => item.id === (production.partyId ?? production.id));
    const venue = party?.event.venue;
    if (typeof venue === 'object' && venue !== null && 'name' in venue && typeof venue.name === 'string' && venue.name.trim() !== '') {
      return venue.name.trim();
    }
  } catch {
    // Fall through to the published catalog when the admin party list is unavailable.
  }
  try {
    const party = readPartyCatalog().events.find((event) => event.id === (production.partyId ?? production.id));
    const venue = party?.venue;
    return typeof venue === 'object' && venue !== null && 'name' in venue && typeof venue.name === 'string' ? venue.name.trim() : '';
  } catch {
    return '';
  }
}

async function fillCaptions(posts: SocialPost[], production: Production, extras: readonly SocialExtra[], root?: string): Promise<SocialPost[]> {
  const artists = captionCatalog();
  const venueName = await captionVenue(production, root);
  const lineup = production.stages.flatMap((stage) =>
    stage.slots
      .filter((slot) => slot.artistName.trim() !== '' && slot.artistName !== 'End')
      .map((slot) => {
        const profile = findCaptionArtist(artists, slot.artistName.split(/\s+b2b\s+/i)[0]);
        return {
          name: slot.artistName,
          startsAt: slot.startsAt,
          stage: stage.name,
          ...(slot.genre ? { genre: slot.genre } : {}),
          ...(slot.country || profile?.country ? { country: slot.country || profile?.country } : {}),
          ...(profile?.isoCountry ? { isoCountry: profile.isoCountry } : {}),
          ...(profile?.countryFlag ? { countryFlag: profile.countryFlag } : {}),
          ...(profile?.instagram ? { instagram: profile.instagram } : {}),
        };
      }),
  ).sort((left, right) => nightMinutes(left.startsAt) - nightMinutes(right.startsAt) || left.name.localeCompare(right.name));
  const stages = production.stages.map((stage) => stage.name).filter((name) => name.trim() !== '');
  return posts.map((post) => {
    if (post.imported || post.status === 'posted' || post.status === 'skipped' || !isLegacyGeneratedCaption(post.caption)) {
      return post;
    }
    const artist = findCaptionArtist(artists, post.artistName ?? (post.type === 'artist' ? post.name : undefined));
    const extra = extras.find((item) => item.id === post.extraId);
    const built = buildCaption({
      ...(artist ? { artist } : {}),
      party: {
        title: production.title,
        dateStart: production.dateStart,
        venueName,
        city: production.city,
        brand: production.brand,
      },
      hour: post.hour,
      extraName: extra?.name ?? post.name,
      type: post.type,
      extras,
      lineup,
      stages,
      ...(extra ? { extraKind: extra.kind } : {}),
    });
    return { ...post, caption: built.caption, ...(built.track && !post.track ? { track: built.track } : {}) };
  });
}

async function syncSocialTasks(caller: SocialCaller, production: Production, posts: readonly SocialPost[], root?: string): Promise<void> {
  const wallet = production.wallets[0]?.id;
  if (!wallet) {
    return;
  }
  let current = production;
  for (const post of posts) {
    if (post.status === 'skipped' || post.imported) {
      continue;
    }
    const titles = [
      { title: `Make art: ${post.name}`, dueOn: post.artDueOn },
      { title: `Review art: ${post.name}`, dueOn: post.reviewDueOn },
      { title: `Post: ${post.name}`, dueOn: post.scheduledOn },
    ];
    if (post.type === 'raffle') {
      titles.push({ title: `Raffle result: ${post.name}`, dueOn: post.scheduledOn });
    }
    for (const task of titles) {
      if (current.tasks.some((item) => item.title === task.title)) {
        continue;
      }
      current = await commitProductionCommand(caller, current.id, current.version, {
        type: 'add-task',
        title: task.title,
        notes: post.id,
        ownerWalletId: wallet,
        status: post.status === 'posted' && task.title.startsWith('Post:') ? 'done' : 'open',
        dueOn: task.dueOn,
      }, root);
    }
  }
}

async function resolveSocialParty(caller: SocialCaller, partyId: string, root?: string): Promise<{ partyId: string; productionId?: string }> {
  if (partyId === generalSocialPartyId) return { partyId };
  const production = (await listProductions(caller, root)).find((item) => item.id === partyId || item.partyId === partyId);
  if (production) return { partyId: production.partyId ?? production.id, productionId: production.id };
  const party = (await loadAdminParties(root)).find((item) => item.id === partyId || item.event.id === partyId);
  if (party) return { partyId: party.id };
  throw new Error(rejected);
}

async function selectedDesigner(input: unknown, root?: string): Promise<SocialDesigner | undefined> {
  if (typeof input !== 'string') throw new Error(rejected);
  const id = input.trim();
  if (!id) return undefined;
  const designer = await loadActiveDesigner(id, root);
  if (!designer) throw new Error(rejected);
  return designer;
}

export async function saveSocialPost(
  caller: SocialCaller,
  expectedVersion: number,
  patch: unknown,
  root?: string,
): Promise<SocialPost> {
  if (isRecord(patch) && ('reviewFeedback' in patch || 'reviewNote' in patch)) throw new Error(denied);
  return saveSocialPostPatch(caller, expectedVersion, patch, root);
}

export async function deleteSocialPost(caller: SocialCaller, id: string, version: number, root?: string): Promise<void> {
  assertAdmin(caller);
  const posts = await readPosts(root);
  const post = posts.find((item) => item.id === id);
  if (!post) throw new Error(rejected);
  if (post.version !== version) throw new Error(changed);
  const assets = await readAssets(root);
  const removed = assets.filter((asset) => asset.postId === id);
  const directory = rootOf(root);
  for (const asset of removed) {
    const local = assetPath(directory, asset.key);
    if (existsSync(local)) unlinkSync(local);
  }
  await writeAssets(root, assets.filter((asset) => asset.postId !== id));
  if (usingDatabase(root)) await deleteStoredSocialPosts([id]);
  else await writePosts(root, posts.filter((item) => item.id !== id));
}

export async function moveSocialPost(caller: SocialCaller, id: string, version: number, scheduledOn: string, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  const date = new Date(`${scheduledOn}T00:00:00Z`);
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(scheduledOn) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== scheduledOn) {
    throw new Error(rejected);
  }
  const { post } = await readSocialPost(caller, id, root);
  if (post.version !== version) throw new Error(changed);
  if (!canMoveSocialPost(post)) throw new Error(rejected);
  if (post.scheduledOn === scheduledOn) return post;
  return saveSocialPostPatch(caller, version, { id, scheduledOn }, root);
}

async function saveSocialPostPatch(
  caller: SocialCaller,
  expectedVersion: number,
  patch: unknown,
  root?: string,
): Promise<SocialPost> {
  if (!isRecord(patch) || typeof patch.id !== 'string') {
    throw new Error(rejected);
  }
  const posts = await readPosts(root);
  const current = posts.find((item) => item.id === patch.id);
  if (!current) {
    throw new Error(rejected);
  }
  if (caller.role === 'admin') {
    assertAdmin(caller);
  } else {
    await assertPartyAccess('upload-social-art', caller, current.partyId, root);
    const allowed = ['caption', 'captionAlt', 'track'];
    if (Object.keys(patch).some((key) => key !== 'id' && !allowed.includes(key))) {
      throw new Error(denied);
    }
  }
  if (current.version !== expectedVersion) {
    throw new Error(changed);
  }
  if ('designerOverride' in patch) throw new Error(rejected);
  if ('designer' in patch && caller.role !== 'admin') throw new Error(denied);
  if ('publicationScheduled' in patch && (
    typeof patch.publicationScheduled !== 'boolean' || current.status === 'posted' || current.status === 'skipped'
  )) throw new Error(rejected);
  const assigning = 'designerUserId' in patch;
  const designer = assigning ? await selectedDesigner(patch.designerUserId, root) : undefined;
  const designerChanged = assigning && current.designerUserId !== designer?.id;
  const designerLabel = typeof patch.designer === 'string' ? patch.designer.trim() : undefined;
  const nextDesigner = designer?.name
    ?? (assigning && !designer ? (designerLabel ?? '') : (designerLabel ?? current.designer));
  const kind = socialPostKinds.find((value) => value === patch.kind);
  const party = caller.role === 'admin' && typeof patch.partyId === 'string' && patch.partyId.trim() !== '' && patch.partyId.trim() !== current.partyId
    ? await resolveSocialParty(caller, patch.partyId.trim(), root)
    : undefined;
  const next = parseSocialPost({
    ...current,
    ...patch,
    ...(kind ? { kind, medium: socialMediumForKind(kind) } : {}),
    designerUserId: assigning ? designer?.id : current.designerUserId,
    designer: nextDesigner,
    designerOverride: current.designerOverride || designerChanged || (designerLabel !== undefined && designerLabel !== current.designer),
    id: current.id,
    partyId: party?.partyId ?? current.partyId,
    ...(party ? (party.productionId ? { productionId: party.productionId } : { productionId: undefined }) : {}),
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    status: patch.status === 'posted' && caller.role !== 'admin' ? current.status : (patch.status ?? current.status),
  });
  if (!next.ok) {
    throw new Error(rejected);
  }
  if (usingDatabase(root)) {
    const saved = await updateStoredSocialPostIfVersion(next.value, expectedVersion);
    if (!saved) {
      throw new Error(changed);
    }
  } else {
    await writePosts(root, posts.map((item) => (item.id === current.id ? next.value : item)));
  }
  return displayPost(next.value);
}

export async function addManualSocialPost(caller: SocialCaller, input: unknown, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  if (!isRecord(input) || 'reviewFeedback' in input || 'reviewNote' in input) {
    throw new Error(rejected);
  }
  const designer = 'designerUserId' in input ? await selectedDesigner(input.designerUserId, root) : undefined;
  const parsed = manualSocialPost(input, designer);
  if (parsed.type === 'tbt' && parsed.partyId === generalSocialPartyId) {
    const date = new Date(`${parsed.scheduledOn}T00:00:00Z`);
    if (date.getUTCDay() !== 4 || date.toISOString().slice(0, 10) !== parsed.scheduledOn) throw new Error(rejected);
    const posts = await readPosts(root);
    const id = weeklySocialTbtId(parsed.scheduledOn);
    const existing = posts.find((post) => post.id === id ||
      (post.partyId === generalSocialPartyId && post.type === 'tbt' && post.scheduledOn === parsed.scheduledOn));
    if (existing) return existing;
    const saved = { ...parsed, id };
    if (usingDatabase(root)) await upsertStoredSocialPosts([saved], true);
    else await writePosts(root, [...posts, saved]);
    return saved;
  }
  const production = parsed.partyId === generalSocialPartyId ? undefined
    : (await listProductions(caller, root)).find((item) => (item.partyId ?? item.id) === parsed.partyId);
  const extras = production ? await listSocialExtras(caller, parsed.partyId, root) : [];
  const saved = production ? (await fillCaptions([parsed], production, extras, root))[0] ?? parsed : parsed;
  if (usingDatabase(root)) await upsertStoredSocialPosts([saved]);
  else await writePosts(root, [...await readPosts(root), saved]);
  return saved;
}

function manualSocialPost(input: Record<string, unknown>, designer?: SocialDesigner): SocialPost {
  const now = new Date().toISOString();
  const parsed = parseSocialPost({
    version: 1,
    brand: '@tropicalnomads.events',
    accounts: ['@tropicalnomads.events'],
    collabAccounts: [],
    kind: 'feed',
    hour: '18:00',
    timezone: 'Europe/Dublin',
    caption: '',
    status: 'planned',
    imported: false,
    channels: ['instagram', 'facebook'],
    createdAt: now,
    updatedAt: now,
    artDueOn: input.scheduledOn,
    reviewDueOn: input.scheduledOn,
    ...input,
    medium: socialMediumForKind(socialPostKinds.find((value) => value === input.kind) ?? 'feed'),
    designer: designer?.name ?? '',
    designerUserId: designer?.id,
    designerOverride: Boolean(designer),
    id: typeof input.id === 'string' ? input.id : newId('social'),
    type: input.type ?? 'custom',
    name: input.name ?? 'Manual post',
  });
  if (!parsed.ok) {
    throw new Error(rejected);
  }
  return parsed.value;
}

function assetPath(root: string, key: string): string {
  return join(root, 'social-files', key.replace(/[\\/]/g, '_'));
}

export function parseArtFormat(value: unknown): SocialArtFormat {
  if (value === undefined || value === '') return 'post';
  if (typeof value === 'string' && (socialArtFormats as readonly string[]).includes(value)) {
    return value as SocialArtFormat;
  }
  throw new Error(rejected);
}

function latestAsset(assets: readonly SocialAsset[], postId: string, format: SocialArtFormat): SocialAsset | undefined {
  return assets
    .filter((item) => item.postId === postId && item.format === format)
    .sort((left, right) => right.version - left.version)[0];
}

export async function uploadSocialArt(
  caller: SocialCaller,
  postId: string,
  bytes: Uint8Array,
  root?: string,
  format: SocialArtFormat = 'post',
): Promise<SocialAsset> {
  const database = usingDatabase(root);
  const post = database ? parsePost(await readStoredSocialPost(postId)) : readJson(rootOf(root), 'social-posts.json', parsePost).find((item) => item.id === postId);
  if (!post) {
    throw new Error(rejected);
  }
  await assertPartyAccess('upload-social-art', caller, post.partyId, root);
  const contentType = bytes.length <= socialAssetLimit ? detectSocialArtwork(bytes) : undefined;
  if (!contentType || contentType === 'image/heic' || !socialArtFormatAllows(format, contentType)) {
    throw new Error(rejected);
  }
  const assets = database
    ? (await readStoredSocialAssetsForPost(postId)).flatMap((record) => parseAsset(record) ?? [])
    : readJson(rootOf(root), 'social-assets.json', parseAsset);
  const version = (latestAsset(assets, postId, format)?.version ?? 0) + 1;
  const id = newId('asset');
  const key = `social/${postId}/${id}`;
  const asset: SocialAsset = {
    id,
    postId,
    version,
    format,
    contentType,
    key,
    uploadedBy: caller.actorId,
    uploadedAt: new Date().toISOString(),
  };
  const nextPost = parseSocialPost({
    ...post,
    status: post.status === 'posted' ? post.status : 'art_uploaded',
    version: post.version + 1,
    uploaded: { actorId: caller.actorId, at: asset.uploadedAt },
    updatedAt: asset.uploadedAt,
  });
  if (!nextPost.ok) throw new Error(rejected);

  // The ECS runtime user cannot write under /app. When a bucket is configured,
  // persist directly there instead of requiring a local copy first.
  const bucket = assetsBucketName();
  const directory = bucket ? undefined : rootOf(root);
  if (directory) {
    mkdirSync(join(directory, 'social-files'), { recursive: true });
    writeFileSync(assetPath(directory, key), bytes);
  } else {
    await putSocialObject(key, bytes, contentType);
  }
  if (database) {
    if (!await commitStoredSocialUpload(nextPost.value, post.version, asset)) {
      if (directory) unlinkSync(assetPath(directory, key));
      else await deleteSocialObject(key).catch(() => undefined);
      throw new Error(changed);
    }
  } else {
    const rootDirectory = rootOf(root);
    const posts = readJson(rootDirectory, 'social-posts.json', parsePost);
    if (posts.find((item) => item.id === postId)?.version !== post.version) {
      if (directory) unlinkSync(assetPath(directory, key));
      else await deleteSocialObject(key).catch(() => undefined);
      throw new Error(changed);
    }
    const currentAssets = readJson(rootDirectory, 'social-assets.json', parseAsset);
    writeJson(rootDirectory, 'social-assets.json', [...currentAssets, asset]);
    try {
      writeJson(rootDirectory, 'social-posts.json', posts.map((item) => item.id === postId ? nextPost.value : item));
    } catch (error) {
      writeJson(rootDirectory, 'social-assets.json', currentAssets);
      throw error;
    }
  }
  return asset;
}

export async function readSocialArt(caller: SocialCaller, assetId: string, root?: string): Promise<{ contentType: string; bytes: Uint8Array }> {
  const database = usingDatabase(root);
  const asset = database ? parseAsset(await readStoredSocialAsset(assetId)) : (await readAssets(root)).find((item) => item.id === assetId);
  if (!asset) {
    throw new Error(rejected);
  }
  const post = database ? parsePost(await readStoredSocialPost(asset.postId)) : (await readPosts(root)).find((item) => item.id === asset.postId);
  if (!post) {
    throw new Error(rejected);
  }
  await assertPartyAccess('read-social', caller, post.partyId, root);
  const local = assetPath(rootOf(root), asset.key);
  if (existsSync(local)) {
    return { contentType: asset.contentType, bytes: new Uint8Array(readFileSync(local)) };
  }
  const remote = await readSocialObject(asset.key);
  if (!remote) {
    throw new Error(rejected);
  }
  return remote;
}

export async function approveSocialArt(
  caller: SocialCaller,
  postId: string,
  assetId: string,
  expectedVersion: number,
  root?: string,
  reviewed?: { storyId: string; motionId: string },
): Promise<SocialPost> {
  assertAdmin(caller);
  const { post, assets } = await readSocialPost(caller, postId, root);
  if (post.status === 'posted') throw new Error(rejected);
  const chosen = assets.find((item) => item.id === assetId && item.postId === postId);
  if (!chosen) {
    throw new Error(rejected);
  }
  const postArt = chosen.format === 'post' ? chosen : latestAsset(assets, postId, 'post');
  const storyArt = chosen.format === 'story' ? chosen : latestAsset(assets, postId, 'story');
  const motionArt = chosen.format === 'motion' ? chosen : latestAsset(assets, postId, 'motion');
  if (!postArt || !storyArt) {
    throw new Error(rejected);
  }
  if (reviewed && (assetId !== postArt.id || latestAsset(assets, postId, 'post')?.id !== postArt.id
    || storyArt.id !== reviewed.storyId || (motionArt?.id ?? '') !== reviewed.motionId)) {
    throw new Error(changed);
  }
  return saveSocialPost(caller, expectedVersion, {
    id: postId,
    status: 'approved',
    approvedAssetId: postArt.id,
    approvedStoryAssetId: storyArt.id,
    approvedMotionAssetId: motionArt?.id,
    approved: { actorId: caller.actorId, at: new Date().toISOString() },
  }, root);
}

export async function requestSocialChanges(caller: SocialCaller, postId: string, note: string, expectedVersion: number, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  const { post } = await readSocialPost(caller, postId, root);
  const text = feedbackText(note);
  if (post.status === 'posted') throw new Error(rejected);
  const profile = await loadProfile(caller.actorId, root);
  const authorName = profile?.displayName?.trim() || (profile ? `${profile.givenName} ${profile.familyName}`.trim() || profile.username : '');
  const entry = { id: newId('feedback'), authorId: caller.actorId, authorName, text, createdAt: new Date().toISOString() };
  return saveSocialPostPatch(caller, expectedVersion, {
    id: postId, status: 'changes_requested', reviewFeedback: [...(post.reviewFeedback ?? []), entry],
  }, root);
}

function feedbackText(note: string): string {
  const text = note.trim();
  if (!text || text.length > socialReviewFeedbackLimit) throw new Error(rejected);
  return text;
}

export async function changeSocialReviewFeedback(
  caller: SocialCaller,
  postId: string,
  expectedVersion: number,
  feedbackId: string,
  change: { type: 'edit'; text: string } | { type: 'delete' },
  root?: string,
): Promise<SocialPost> {
  assertAdmin(caller);
  const { post } = await readSocialPost(caller, postId, root);
  const feedback = post.reviewFeedback ?? [];
  const entry = feedback.find((item) => item.id === feedbackId);
  if (!entry || entry.authorId !== caller.actorId) throw new Error(denied);
  const next = change.type === 'delete'
    ? feedback.filter((item) => item.id !== feedbackId)
    : feedback.map((item) => item.id === feedbackId ? { ...item, text: feedbackText(change.text), editedAt: new Date().toISOString() } : item);
  return saveSocialPostPatch(caller, expectedVersion, { id: postId, reviewFeedback: next }, root);
}

function httpsLiveUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') {
      throw new Error(rejected);
    }
    return url.toString();
  } catch {
    throw new Error(rejected);
  }
}

function isSocialChannel(value: string): value is SocialChannel {
  return (socialChannels as readonly string[]).includes(value);
}

function isChannelPostStatus(value: string): value is SocialChannelPostStatus {
  return (socialChannelPostStatuses as readonly string[]).includes(value);
}

async function syncPostedSocial(caller: SocialCaller, saved: SocialPost, complete: boolean, root?: string): Promise<SocialPost> {
  if (!saved.productionId) {
    return saved;
  }
  const production = await readProduction(caller, saved.productionId, root);
  const task = production.tasks.find((item) => item.title === `Post: ${saved.name}` && item.notes === saved.id)
    ?? production.tasks.find((item) => item.title === `Post: ${saved.name}`);
  let next = production;
  if (task && (task.status === 'done') !== complete) {
    next = await commitProductionCommand(caller, production.id, production.version, {
      type: 'set-task',
      taskId: task.id,
      title: task.title,
      notes: task.notes,
      ownerWalletId: task.ownerWalletId,
      status: complete ? 'done' : 'open',
      dueOn: task.dueOn ?? '',
    }, root);
  }
  if (saved.artistName) {
    const posted = complete || (await readPosts(root)).some((post) => post.id !== saved.id
      && post.productionId === saved.productionId && post.artistName === saved.artistName && post.status === 'posted');
    for (const stage of next.stages) {
      const slot = stage.slots.find((item) => item.artistName === saved.artistName);
      if (slot && Boolean(slot.posted) !== posted) {
        next = await commitProductionCommand(caller, next.id, next.version, {
          type: 'save-slot',
          stageId: stage.id,
          slotId: slot.id,
          startsAt: slot.startsAt,
          artistName: slot.artistName,
          artistId: slot.artistId ?? '',
          country: slot.country,
          logistics: slot.logistics,
          kit: slot.kit,
          posted,
        }, root);
      }
    }
  }
  return saved;
}

export async function markSocialChannel(
  caller: SocialCaller,
  postId: string,
  expectedVersion: number,
  channel: string,
  status: string,
  liveUrl: string,
  root?: string,
): Promise<SocialPost> {
  const decision = decideAccess({ action: 'mark-social-posted', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
  if (!isSocialChannel(channel) || (status !== 'pending' && !isChannelPostStatus(status))) {
    throw new Error(rejected);
  }
  const { post } = await readSocialPost(caller, postId, root);
  const channelPosts = { ...post.channelPosts };
  if (status === 'scheduled' && (post.status === 'posted' || post.status === 'skipped' || channelPosts[channel])) {
    throw new Error(rejected);
  }
  if (status === 'pending') {
    if (!channelPosts[channel]) throw new Error(rejected);
    delete channelPosts[channel];
  } else {
    channelPosts[channel] = status === 'posted' ? { status, url: httpsLiveUrl(liveUrl) } : { status };
  }
  const settled = socialChannelPostsSettled(channelPosts);
  const reopened = post.status === 'posted' && socialChannelPostsSettled(post.channelPosts) && !settled;
  const legacyUrl = post.liveUrl !== liveUrlFromChannelPosts(post.channelPosts) ? post.liveUrl : undefined;
  const saved = await saveSocialPost(
    caller,
    expectedVersion,
    {
      id: postId,
      channelPosts,
      channels: socialChannels.filter((item) => channelPosts[item]?.status === 'posted' || channelPosts[item]?.status === 'scheduled' || item === 'instagram' || item === 'facebook'),
      ...(status === 'scheduled' && post.publicationScheduled ? { publicationScheduled: false } : {}),
      liveUrl: legacyUrl ?? (settled ? liveUrlFromChannelPosts(channelPosts) : undefined),
      ...(settled ? {
        status: 'posted',
        prePublishStatus: post.status === 'posted' ? post.prePublishStatus : post.status,
        posted: post.posted ?? { actorId: caller.actorId, at: new Date().toISOString() },
      } : reopened ? {
        status: post.prePublishStatus ?? (post.approvedAssetId || post.approved ? 'approved' : post.uploaded ? 'art_uploaded' : post.caption ? 'briefed' : 'planned'),
        prePublishStatus: undefined,
        posted: undefined,
      } : {}),
    },
    root,
  );
  return settled || reopened ? syncPostedSocial(caller, saved, settled, root) : saved;
}

export async function markSocialPosted(caller: SocialCaller, postId: string, expectedVersion: number, liveUrl: string, root?: string): Promise<SocialPost> {
  const decision = decideAccess({ action: 'mark-social-posted', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
  const current = await readSocialPost(caller, postId, root);
  if (!socialChannelPostsSettled(current.post.channelPosts)) {
    throw new Error(rejected);
  }
  const saved = current.post.status === 'posted'
    ? current.post
    : await saveSocialPost(
      caller,
      expectedVersion,
      { id: postId, status: 'posted', prePublishStatus: current.post.status, liveUrl: liveUrl || liveUrlFromChannelPosts(current.post.channelPosts) || '', posted: { actorId: caller.actorId, at: new Date().toISOString() } },
      root,
    );
  return syncPostedSocial(caller, saved, true, root);
}

export async function restoreSocialAsset(caller: SocialCaller, postId: string, assetId: string, expectedVersion: number, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  const asset = (await readAssets(root)).find((item) => item.id === assetId && item.postId === postId);
  if (!asset) {
    throw new Error(rejected);
  }
  switch (asset.format) {
    case 'post':
      return saveSocialPost(caller, expectedVersion, { id: postId, approvedAssetId: assetId, status: 'approved' }, root);
    case 'story':
      return saveSocialPost(caller, expectedVersion, { id: postId, approvedStoryAssetId: assetId, status: 'approved' }, root);
    case 'motion':
      return saveSocialPost(caller, expectedVersion, { id: postId, approvedMotionAssetId: assetId, status: 'approved' }, root);
    default: {
      const unexpected: never = asset.format;
      throw new Error(unexpected);
    }
  }
}

function applyDesignerRole(file: AccountFile, email: string, userId: string | undefined, now: string, confirmDoor: boolean): AccountFile {
  const profiles = file.profiles.map((profile) => {
    const match = (userId && profile.sub === userId) || normalizeAccountEmail(profile.email) === normalizeAccountEmail(email);
    if (!match || profile.status !== 'active') {
      return profile;
    }
    switch (profile.role) {
      case 'admin':
        return profile;
      case 'user':
        return { ...profile, role: 'designer' as const, updatedAt: now };
      case 'designer':
        return profile;
      case 'door':
        if (!confirmDoor) {
          throw new Error('door access stays until admin confirms');
        }
        return { ...profile, role: 'designer' as const, updatedAt: now };
      default: {
        const unexpected: never = profile.role;
        throw new Error(unexpected);
      }
    }
  });
  return { ...file, profiles };
}

export async function inviteDesigner(
  caller: SocialCaller,
  input: { email?: string; userId?: string; partyIds: string[]; confirmDoor?: boolean },
  root?: string,
): Promise<{ invite: SocialInvite; registerPath?: string }> {
  const decision = decideAccess({ action: 'invite-designer', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
  const accounts = await loadAccounts(root);
  const email = input.email ? normalizeAccountEmail(input.email) : accounts.profiles.find((profile) => profile.sub === input.userId)?.email;
  if (!email) {
    throw new Error(rejected);
  }
  const now = new Date().toISOString();
  const token = randomBytes(16).toString('hex');
  const invite: SocialInvite = {
    id: newId('sinv'),
    email,
    partyIds: input.partyIds,
    token,
    revoked: false,
    createdAt: now,
    ...(input.userId ? { userId: input.userId } : {}),
  };
  const profile = accounts.profiles.find((item) => normalizeAccountEmail(item.email) === email);
  if (profile) {
    await updateAccounts((current) => applyDesignerRole(current, email, profile.sub, now, input.confirmDoor === true), root);
    const assignments = await readAssignments(root);
    const next = [
      ...assignments,
      ...input.partyIds.map((partyId) => ({ id: newId('sasg'), userId: profile.sub, partyId, revoked: false })),
    ];
    await writeAssignments(root, next);
    invite.userId = profile.sub;
  }
  await writeInvites(root, [...(await readInvites(root)), invite]);
  return profile ? { invite } : { invite, registerPath: `/account/register?invite=${token}` };
}

export async function acceptDesignerInvite(token: string, userId: string, root?: string, confirmDoor = false): Promise<SocialInvite> {
  const invites = await readInvites(root);
  const invite = invites.find((item) => item.token === token && !item.revoked);
  if (!invite) {
    throw new Error(rejected);
  }
  const accounts = await loadAccounts(root);
  const profile = accounts.profiles.find((item) => item.sub === userId);
  if (!profile) {
    throw new Error(rejected);
  }
  const now = new Date().toISOString();
  await updateAccounts((current) => applyDesignerRole(current, invite.email, userId, now, confirmDoor), root);
  const assignments = await readAssignments(root);
  await writeAssignments(root, [
    ...assignments,
    ...invite.partyIds.map((partyId) => ({ id: newId('sasg'), userId, partyId, revoked: false })),
  ]);
  const nextInvite = { ...invite, userId };
  await writeInvites(root, invites.map((item) => (item.id === invite.id ? nextInvite : item)));
  return nextInvite;
}

export async function revokeDesigner(caller: SocialCaller, inviteId: string, root?: string): Promise<SocialInvite> {
  const decision = decideAccess({ action: 'revoke-designer', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
  const invites = await readInvites(root);
  const invite = invites.find((item) => item.id === inviteId);
  if (!invite) {
    throw new Error(rejected);
  }
  const next = { ...invite, revoked: true };
  await writeInvites(root, invites.map((item) => (item.id === inviteId ? next : item)));
  if (invite.userId) {
    const assignments = await readAssignments(root);
    await writeAssignments(
      root,
      assignments.map((item) => (item.userId === invite.userId && invite.partyIds.includes(item.partyId) ? { ...item, revoked: true } : item)),
    );
  }
  return next;
}

export async function listDesignerInvites(caller: SocialCaller, partyId: string, root?: string): Promise<SocialInvite[]> {
  assertAdmin(caller);
  return (await readInvites(root)).filter((invite) => invite.partyIds.includes(partyId));
}

export async function syncLineupSocial(caller: SocialCaller, productionId: string, today: string, root?: string): Promise<SocialPost[]> {
  const production = await readSocialProduction(caller, productionId, root);
  const partyId = production.partyId ?? production.id;
  const artists = production.stages.flatMap((stage) =>
    stage.slots.filter((slot) => slot.artistName.trim() !== '' && slot.artistName !== 'End').map((slot) => ({ name: slot.artistName, ...(slot.artistId ? { id: slot.artistId } : {}) })),
  );
  const current = await readEventPosts([partyId], undefined, root);
  const extras = await listSocialExtras(caller, partyId, root);
  const synced = await fillCaptions(syncArtistPosts(current, { event: await eventFromProduction(production, root), artists, today }), production, extras, root);
  await writePartyPosts(root, partyId, synced);
  await syncSocialTasks(caller, production, synced, root);
  return synced;
}

export async function postponeSocialForParty(partyId: string, oldDate: string, newDate: string, root?: string): Promise<void> {
  if (usingDatabase(root)) {
    const current = await readEventPosts([partyId], undefined, root);
    await writeStoredPostDiff(current, current.map((post) => postponeSocialPosts([post], oldDate, newDate)[0] ?? post));
    return;
  }
  const posts = await readPosts(root);
  await writePosts(
    root,
    posts.map((post) => (post.partyId === partyId ? postponeSocialPosts([post], oldDate, newDate)[0] ?? post : post)),
  );
}

export async function cancelSocialForParty(partyId: string, root?: string): Promise<void> {
  if (usingDatabase(root)) {
    const current = await readEventPosts([partyId], undefined, root);
    await writeStoredPostDiff(current, cancelSocialPosts(current));
    return;
  }
  const posts = await readPosts(root);
  const kept = posts.filter((post) => post.partyId !== partyId).concat(cancelSocialPosts(posts.filter((post) => post.partyId === partyId)));
  await writePosts(root, kept);
}

export async function importOverviewHistory(caller: SocialCaller, csv: string, productions: readonly Production[], root?: string): Promise<{ imported: number }> {
  assertAdmin(caller);
  const incoming = parseOverviewInstagram(csv, productions);
  const existing = await readPosts(root);
  const byId = new Map(incoming.map((post) => [post.id, post]));
  const rematched = existing.map((post) => {
    if (!post.imported) {
      return post;
    }
    const fresh = byId.get(post.id);
    if (!fresh) {
      return post;
    }
    const next = { ...post, partyId: fresh.partyId };
    if (fresh.productionId) {
      next.productionId = fresh.productionId;
    } else {
      delete next.productionId;
    }
    return next;
  });
  const known = new Set(existing.filter((post) => post.imported).map((post) => post.id));
  const added = incoming.filter((post) => !known.has(post.id));
  await writePosts(root, [...rematched, ...added]);
  return { imported: added.length };
}

export async function designerPartyIds(userId: string, root?: string): Promise<string[]> {
  return assignmentScope(await readUserAssignments(userId, root), userId).partyIds;
}

export async function afterProductionSocialSync(
  caller: SocialCaller,
  production: Production,
  previousDate: string | undefined,
  root?: string,
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const partyId = production.partyId ?? production.id;
  if (production.status === 'cancelled') {
    await cancelSocialForParty(partyId, root);
    return;
  }
  const posts = await readEventPosts([partyId], production.id, root);
  if (posts.length === 0) {
    await generateSocialForProduction(caller, production.id, today, true, root);
  } else {
    if (previousDate && previousDate !== production.dateStart) {
      await postponeSocialForParty(partyId, previousDate, production.dateStart, root);
    }
    await syncLineupSocial(caller, production.id, today, root);
  }
}
