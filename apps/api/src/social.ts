import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  decideAccess,
  generateCampaignShell,
  generateSocialPlan,
  mergeRegeneratedPlan,
  normalizeAccountEmail,
  parseSocialAsset,
  parseSocialAssignment,
  parseSocialExtra,
  parseSocialInvite,
  parseSocialPost,
  postponeSocialPosts,
  cancelSocialPosts,
  syncArtistPosts,
  buildCaption,
  canonicalPressKitName,
  type Production,
  type Role,
  type SocialAsset,
  type SocialAssignment,
  type SocialDesigner,
  type SocialExtra,
  type SocialInvite,
  type SocialPost,
} from 'tropical-nomads-shared';
import { activeDesigner, loadAccounts, loadActiveDesigner, updateAccounts, type AccountFile } from './accounts.ts';
import { usingDatabase } from './database.ts';
import { operationalDirectory } from './operational.ts';
import { commitProductionCommand, listProductions, readProduction } from './production.ts';
import {
  deleteStoredSocialPosts,
  readStoredSocial,
  readStoredSocialAssetsForPost,
  readStoredSocialExtrasForParty,
  readStoredSocialPost,
  readStoredSocialPostsForParties,
  replaceStoredSocial,
  updateStoredSocialPostIfVersion,
  upsertStoredSocialPosts,
} from './sql-store.ts';
import { parseOverviewInstagram } from './social-import.ts';
import { readArtistCatalog } from './catalog.ts';

export interface SocialCaller {
  role: Role;
  actorId: string;
}

const denied = 'social is not allowed';
const rejected = 'social was not saved';
const changed = 'social was changed';
const assetLimit = 40_000_000;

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
async function writePosts(root: string | undefined, records: readonly SocialPost[]): Promise<void> {
  if (usingDatabase(root)) {
    const current = await readPosts(root);
    const currentById = new Map(current.map((post) => [post.id, post]));
    const nextIds = new Set(records.map((post) => post.id));
    await deleteStoredSocialPosts(current.filter((post) => !nextIds.has(post.id)).map((post) => post.id));
    await upsertStoredSocialPosts(records.filter((post) => JSON.stringify(currentById.get(post.id)) !== JSON.stringify(post)));
    return;
  }
  writeJson(rootOf(root), 'social-posts.json', records);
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

async function assertRead(caller: SocialCaller, partyId: string, root?: string): Promise<void> {
  const assignments = await readAssignments(root);
  const decision = decideAccess({
    action: 'read-social',
    role: caller.role,
    actorId: caller.actorId,
    partyId,
    assignment: assignmentScope(assignments, caller.actorId),
  });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
}

async function assertUpload(caller: SocialCaller, partyId: string, root?: string): Promise<void> {
  const assignments = await readAssignments(root);
  const decision = decideAccess({
    action: 'upload-social-art',
    role: caller.role,
    actorId: caller.actorId,
    partyId,
    assignment: assignmentScope(assignments, caller.actorId),
  });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
}

function displayPost(post: SocialPost): SocialPost {
  if (!post.designer || post.designerUserId || post.imported || post.posted || post.status === 'posted') return post;
  return { ...post, designer: '' };
}

export async function listSocialDesigners(caller: SocialCaller, root?: string): Promise<SocialDesigner[]> {
  assertAdmin(caller);
  return (await loadAccounts(root)).profiles
    .flatMap((profile) => activeDesigner(profile) ?? [])
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export async function listSocialPosts(caller: SocialCaller, root?: string, partyIds?: readonly string[], productionId?: string): Promise<SocialPost[]> {
  const posts = partyIds === undefined ? await readPosts(root) : await readEventPosts(partyIds, productionId, root);
  if (caller.role === 'admin') {
    assertAdmin(caller);
    return posts.map(displayPost);
  }
  const assignments = await readAssignments(root);
  const allowed = new Set(assignmentScope(assignments, caller.actorId).partyIds);
  const visible = posts.filter((post) => allowed.has(post.partyId));
  if (caller.role !== 'designer') {
    throw new Error(denied);
  }
  return visible.map(displayPost);
}

export async function readSocialPost(caller: SocialCaller, id: string, root?: string): Promise<{ post: SocialPost; assets: SocialAsset[] }> {
  const stored = usingDatabase(root) ? await readStoredSocialPost(id) : undefined;
  const post = usingDatabase(root) ? parsePost(stored) : (await readPosts(root)).find((item) => item.id === id);
  if (!post) {
    throw new Error(rejected);
  }
  await assertRead(caller, post.partyId, root);
  const assets = usingDatabase(root)
    ? (await readStoredSocialAssetsForPost(id)).flatMap((item) => parseAsset(item) ?? [])
    : (await readAssets(root)).filter((asset) => asset.postId === id);
  return { post: displayPost(post), assets };
}

export async function listSocialExtras(caller: SocialCaller, partyId: string, root?: string): Promise<SocialExtra[]> {
  await assertRead(caller, partyId, root);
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

export async function generateSocialForProduction(
  caller: SocialCaller,
  productionId: string,
  today: string,
  shellOnly: boolean,
  root?: string,
): Promise<SocialPost[]> {
  assertAdmin(caller);
  const productions = await listProductions(caller, root);
  const production = productions.find((item) => item.id === productionId);
  if (!production) {
    throw new Error(rejected);
  }
  const extras = await listSocialExtras(caller, production.partyId ?? production.id, root);
  const artists = production.stages.flatMap((stage) =>
    stage.slots
      .filter((slot) => slot.artistName.trim() !== '' && slot.artistName !== 'End')
      .map((slot) => ({ name: slot.artistName, ...(slot.artistId ? { id: slot.artistId } : {}) })),
  );
  const input = { event: await eventFromProduction(production, root), artists, extras, today, now: new Date().toISOString() };
  const generated = shellOnly ? generateCampaignShell(input) : generateSocialPlan(input);
  const existing = await readPosts(root);
  const partyId = production.partyId ?? production.id;
  const current = existing.filter((post) => post.partyId === partyId);
  const merged = fillCaptions(mergeRegeneratedPlan(current, generated), production).filter(
    (post) => post.type !== 'tbt' || post.imported,
  );
  const latest = await readPosts(root);
  await writePosts(root, [...latest.filter((post) => post.partyId !== partyId), ...merged]);
  await syncSocialTasks(caller, production, merged, root);
  return merged;
}

function fillCaptions(posts: SocialPost[], production: Production): SocialPost[] {
  let artists: { name: string; bio?: string; bioPt?: string; country?: string; isoCountry?: string; genres?: string[]; instagram?: string; soundcloud?: string; releases?: { label: string; href: string }[]; sets?: { label: string; href: string }[]; links?: { pressKit?: string } }[] = [];
  try {
    artists = readArtistCatalog().artists as typeof artists;
  } catch {
    artists = [];
  }
  return posts.map((post) => {
    if (post.caption.trim() !== '' || post.imported) {
      return post;
    }
    const artist = artists.find((item) =>
      item.name === post.artistName ||
      item.name === post.name ||
      (post.artistName !== undefined && canonicalPressKitName(item.name) === canonicalPressKitName(post.artistName)),
    );
    const built = buildCaption({
      ...(artist ? { artist } : {}),
      party: { title: production.title, dateStart: production.dateStart, venueName: production.venueName, city: production.city },
      hour: post.hour,
      extraName: post.name,
    });
    return { ...post, caption: built.caption, ...(built.track ? { track: built.track } : {}) };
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
    await assertUpload(caller, current.partyId, root);
    const allowed = ['caption', 'captionAlt', 'track', 'reviewNote'];
    if (Object.keys(patch).some((key) => key !== 'id' && !allowed.includes(key))) {
      throw new Error(denied);
    }
  }
  if (current.version !== expectedVersion) {
    throw new Error(changed);
  }
  if ('designer' in patch || 'designerOverride' in patch) throw new Error(rejected);
  const assigning = 'designerUserId' in patch;
  const designer = assigning ? await selectedDesigner(patch.designerUserId, root) : undefined;
  const designerChanged = assigning && current.designerUserId !== designer?.id;
  const next = parseSocialPost({
    ...current,
    ...patch,
    designerUserId: assigning ? designer?.id : current.designerUserId,
    designer: designer?.name ?? (designerChanged ? '' : current.designer),
    designerOverride: current.designerOverride || designerChanged,
    id: current.id,
    partyId: current.partyId,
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
  if (!isRecord(input)) {
    throw new Error(rejected);
  }
  const designer = 'designerUserId' in input ? await selectedDesigner(input.designerUserId, root) : undefined;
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
    channels: ['instagram'],
    createdAt: now,
    updatedAt: now,
    artDueOn: input.scheduledOn,
    reviewDueOn: input.scheduledOn,
    ...input,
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
  const posts = await readPosts(root);
  await writePosts(root, [...posts, parsed.value]);
  return parsed.value;
}

function assetType(bytes: Uint8Array): SocialAsset['contentType'] | undefined {
  if (bytes.length < 12 || bytes.length > assetLimit) {
    return undefined;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return 'image/webp';
  }
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf';
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return 'video/mp4';
  return undefined;
}

function assetPath(root: string, key: string): string {
  return join(root, 'social-files', key.replace(/[\\/]/g, '_'));
}

export async function uploadSocialArt(
  caller: SocialCaller,
  postId: string,
  bytes: Uint8Array,
  root?: string,
): Promise<SocialAsset> {
  const posts = await readPosts(root);
  const post = posts.find((item) => item.id === postId);
  if (!post) {
    throw new Error(rejected);
  }
  await assertUpload(caller, post.partyId, root);
  const contentType = assetType(bytes);
  if (!contentType) {
    throw new Error(rejected);
  }
  const assets = await readAssets(root);
  const version = assets.filter((item) => item.postId === postId).reduce((max, item) => Math.max(max, item.version), 0) + 1;
  const id = newId('asset');
  const key = `social/${postId}/${id}`;
  const asset: SocialAsset = {
    id,
    postId,
    version,
    contentType,
    key,
    uploadedBy: caller.actorId,
    uploadedAt: new Date().toISOString(),
  };
  const directory = rootOf(root);
  mkdirSync(join(directory, 'social-files'), { recursive: true });
  writeFileSync(assetPath(directory, key), bytes);
  if (!usingDatabase(root)) {
    const bucket = process.env.ASSETS_BUCKET?.trim();
    if (bucket) {
      const store = await import('./object-store.ts');
      await store.putSocialObject(key, bytes, contentType);
    }
  } else {
    const bucket = process.env.ASSETS_BUCKET?.trim();
    if (bucket) {
      const store = await import('./object-store.ts');
      await store.putSocialObject(key, bytes, contentType);
    }
  }
  await writeAssets(root, [...assets, asset]);
  const nextPost = parseSocialPost({
    ...post,
    status: post.status === 'posted' ? post.status : 'art_uploaded',
    version: post.version + 1,
    uploaded: { actorId: caller.actorId, at: asset.uploadedAt },
    updatedAt: asset.uploadedAt,
  });
  if (nextPost.ok) {
    await writePosts(root, posts.map((item) => (item.id === post.id ? nextPost.value : item)));
  }
  return asset;
}

export async function readSocialArt(caller: SocialCaller, assetId: string, root?: string): Promise<{ contentType: string; bytes: Uint8Array }> {
  const asset = (await readAssets(root)).find((item) => item.id === assetId);
  if (!asset) {
    throw new Error(rejected);
  }
  const post = (await readPosts(root)).find((item) => item.id === asset.postId);
  if (!post) {
    throw new Error(rejected);
  }
  await assertRead(caller, post.partyId, root);
  const local = assetPath(rootOf(root), asset.key);
  if (existsSync(local)) {
    return { contentType: asset.contentType, bytes: new Uint8Array(readFileSync(local)) };
  }
  const store = await import('./object-store.ts');
  const remote = await store.readSocialObject(asset.key);
  if (!remote) {
    throw new Error(rejected);
  }
  return remote;
}

export async function approveSocialArt(caller: SocialCaller, postId: string, assetId: string, expectedVersion: number, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  return saveSocialPost(caller, expectedVersion, { id: postId, status: 'approved', approvedAssetId: assetId, approved: { actorId: caller.actorId, at: new Date().toISOString() } }, root);
}

export async function requestSocialChanges(caller: SocialCaller, postId: string, note: string, expectedVersion: number, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  return saveSocialPost(caller, expectedVersion, { id: postId, status: 'changes_requested', reviewNote: note }, root);
}

export async function markSocialPosted(caller: SocialCaller, postId: string, expectedVersion: number, liveUrl: string, root?: string): Promise<SocialPost> {
  const decision = decideAccess({ action: 'mark-social-posted', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
  const saved = await saveSocialPost(
    caller,
    expectedVersion,
    { id: postId, status: 'posted', liveUrl, posted: { actorId: caller.actorId, at: new Date().toISOString() } },
    root,
  );
  if (saved.productionId) {
    const production = await readProduction(caller, saved.productionId, root);
    const task = production.tasks.find((item) => item.title === `Post: ${saved.name}` && item.status !== 'done');
    let next = production;
    if (task) {
      next = await commitProductionCommand(caller, production.id, production.version, {
        type: 'set-task',
        taskId: task.id,
        title: task.title,
        notes: task.notes,
        ownerWalletId: task.ownerWalletId,
        status: 'done',
        dueOn: task.dueOn ?? '',
      }, root);
    }
    if (saved.artistName) {
      for (const stage of next.stages) {
        const slot = stage.slots.find((item) => item.artistName === saved.artistName);
        if (slot && !slot.posted) {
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
            posted: true,
          }, root);
        }
      }
    }
  }
  return saved;
}

export async function restoreSocialAsset(caller: SocialCaller, postId: string, assetId: string, expectedVersion: number, root?: string): Promise<SocialPost> {
  assertAdmin(caller);
  const asset = (await readAssets(root)).find((item) => item.id === assetId && item.postId === postId);
  if (!asset) {
    throw new Error(rejected);
  }
  return saveSocialPost(caller, expectedVersion, { id: postId, approvedAssetId: assetId, status: 'approved' }, root);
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
  assertAdmin(caller);
  const productions = await listProductions(caller, root);
  const production = productions.find((item) => item.id === productionId);
  if (!production) {
    throw new Error(rejected);
  }
  const partyId = production.partyId ?? production.id;
  const artists = production.stages.flatMap((stage) =>
    stage.slots.filter((slot) => slot.artistName.trim() !== '' && slot.artistName !== 'End').map((slot) => ({ name: slot.artistName, ...(slot.artistId ? { id: slot.artistId } : {}) })),
  );
  const posts = await readPosts(root);
  const current = posts.filter((post) => post.partyId === partyId);
  const synced = fillCaptions(syncArtistPosts(current, { event: await eventFromProduction(production, root), artists, today }), production);
  const latest = await readPosts(root);
  await writePosts(root, [...latest.filter((post) => post.partyId !== partyId), ...synced]);
  await syncSocialTasks(caller, production, synced, root);
  return synced;
}

export async function postponeSocialForParty(partyId: string, oldDate: string, newDate: string, root?: string): Promise<void> {
  const posts = await readPosts(root);
  await writePosts(
    root,
    posts.map((post) => (post.partyId === partyId ? postponeSocialPosts([post], oldDate, newDate)[0] ?? post : post)),
  );
}

export async function cancelSocialForParty(partyId: string, root?: string): Promise<void> {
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
  return assignmentScope(await readAssignments(root), userId).partyIds;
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
  const posts = (await readPosts(root)).filter((post) => post.partyId === partyId || post.productionId === production.id);
  if (posts.length === 0) {
    await generateSocialForProduction(caller, production.id, today, true, root);
  } else {
    if (previousDate && previousDate !== production.dateStart) {
      await postponeSocialForParty(partyId, previousDate, production.dateStart, root);
    }
    await syncLineupSocial(caller, production.id, today, root);
  }
}
