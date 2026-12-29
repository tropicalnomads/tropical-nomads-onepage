import { fail, finish, isRecord, ok, optionalString, readRecord, rejectSensitive, rejectUnknown, requireString, type ParseResult } from './result.ts';
import { parseEnum, requireRef, type SchemaRefs } from './values.ts';

export const socialPostStatuses = ['planned', 'briefed', 'art_uploaded', 'changes_requested', 'approved', 'posted', 'skipped'] as const;
export type SocialPostStatus = (typeof socialPostStatuses)[number];
export const generalSocialPartyId = 'geral';
export function weeklySocialTbtId(day: string): string {
  return `social-weekly-tbt-${day}`;
}

export const socialPostTypes = [
  'save_the_date',
  'flyer',
  'artist',
  'extra',
  'lineup',
  'raffle',
  'raffle_result',
  'artist_call',
  'days_3',
  'timeline',
  'tomorrow',
  'today',
  'thank_you',
  'aftermovie',
  'tbt',
  'tickets',
  'lot',
  'experience',
  'practical',
  'countdown',
  'setup_bts',
  'bookings',
  'custom',
] as const;
export type SocialPostType = (typeof socialPostTypes)[number];

export const socialPostKinds = ['feed', 'carousel', 'story', 'reel'] as const;
export type SocialPostKind = (typeof socialPostKinds)[number];

export const socialPostMedia = ['static', 'motion'] as const;
export type SocialPostMedium = (typeof socialPostMedia)[number];

export function socialMediumForKind(kind: SocialPostKind): SocialPostMedium {
  switch (kind) {
    case 'reel':
      return 'motion';
    case 'feed':
    case 'carousel':
    case 'story':
      return 'static';
    default: {
      const unexpected: never = kind;
      return unexpected;
    }
  }
}

export const socialTemplates = ['club', 'festival'] as const;
export type SocialTemplate = (typeof socialTemplates)[number];

export const socialExtraKinds = ['decor', 'body_painting', 'vj', 'shop', 'audiovisual', 'afterparty', 'lot_change', 'custom'] as const;
export type SocialExtraKind = (typeof socialExtraKinds)[number];

export const socialChannels = ['instagram', 'facebook', 'whatsapp', 'youtube', 'tiktok'] as const;
export type SocialChannel = (typeof socialChannels)[number];
export const requiredSocialChannels = ['instagram', 'facebook'] as const satisfies readonly SocialChannel[];
export const socialChannelPostStatuses = ['scheduled', 'posted', 'skipped'] as const;
export type SocialChannelPostStatus = (typeof socialChannelPostStatuses)[number];

export interface SocialChannelPost {
  status: SocialChannelPostStatus;
  url?: string;
}

export function normalizeSocialChannels(channels: readonly string[]): SocialChannel[] {
  const selected = new Set(channels);
  return socialChannels.filter((channel) => channel === 'instagram' || channel === 'facebook' || selected.has(channel));
}

export function socialChannelPostsSettled(channelPosts: Partial<Record<SocialChannel, SocialChannelPost>> | undefined): boolean {
  return socialChannels.every((channel) => {
    const status = channelPosts?.[channel]?.status;
    return status === 'posted' || status === 'skipped';
  });
}

export function hasScheduledSocialChannels(channelPosts: Partial<Record<SocialChannel, SocialChannelPost>> | undefined): boolean {
  return socialChannels.some((channel) => channelPosts?.[channel]?.status === 'scheduled');
}

export function liveUrlFromChannelPosts(channelPosts: Partial<Record<SocialChannel, SocialChannelPost>> | undefined): string | undefined {
  const instagram = channelPosts?.instagram;
  if (instagram?.status === 'posted' && instagram.url) {
    return instagram.url;
  }
  for (const channel of socialChannels) {
    const entry = channelPosts?.[channel];
    if (entry?.status === 'posted' && entry.url) {
      return entry.url;
    }
  }
  return undefined;
}

export const socialAssetTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'application/pdf'] as const;
export type SocialAssetType = (typeof socialAssetTypes)[number];

export const socialArtFormats = ['post', 'story', 'motion'] as const;
export type SocialArtFormat = (typeof socialArtFormats)[number];

export interface SocialActorStamp {
  actorId: string;
  at: string;
}

export const socialReviewFeedbackLimit = 4000;

export interface SocialReviewFeedback {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  editedAt?: string;
}

export interface SocialPost {
  id: string;
  version: number;
  partyId: string;
  productionId?: string;
  brand: string;
  accounts: string[];
  collabAccounts: string[];
  type: SocialPostType;
  kind: SocialPostKind;
  medium: SocialPostMedium;
  name: string;
  artistId?: string;
  artistName?: string;
  extraId?: string;
  scheduledOn: string;
  hour: string;
  timezone: string;
  caption: string;
  captionAlt?: string;
  track?: string;
  status: SocialPostStatus;
  publicationScheduled?: boolean;
  designer: string;
  designerUserId?: string;
  designerOverride?: boolean;
  artDueOn: string;
  reviewDueOn: string;
  reviewNote?: string;
  reviewFeedback?: SocialReviewFeedback[];
  imported: boolean;
  traffic?: string;
  likes?: number;
  liveUrl?: string;
  raffleWinner?: string;
  tbtPhotoFolder?: string;
  channels: SocialChannel[];
  channelPosts?: Partial<Record<SocialChannel, SocialChannelPost>>;
  approvedAssetId?: string;
  approvedStoryAssetId?: string;
  approvedMotionAssetId?: string;
  prePublishStatus?: Exclude<SocialPostStatus, 'posted'>;
  uploaded?: SocialActorStamp;
  approved?: SocialActorStamp;
  posted?: SocialActorStamp;
  createdAt: string;
  updatedAt: string;
}

export interface SocialDesigner {
  id: string;
  name: string;
  disabled?: boolean;
}

export function canMoveSocialPost(post: Pick<SocialPost, 'status' | 'channelPosts' | 'liveUrl'>): boolean {
  return post.status !== 'posted' && post.status !== 'skipped' && !post.liveUrl &&
    !socialChannels.some((channel) => post.channelPosts?.[channel]?.status === 'posted');
}

export interface SocialInvite {
  id: string;
  email: string;
  userId?: string;
  partyIds: string[];
  token: string;
  revoked: boolean;
  createdAt: string;
}

export interface SocialAssignment {
  id: string;
  userId: string;
  partyId: string;
  revoked: boolean;
}

export interface SocialAsset {
  id: string;
  postId: string;
  version: number;
  format: SocialArtFormat;
  contentType: SocialAssetType;
  key: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface SocialExtra {
  id: string;
  partyId: string;
  kind: SocialExtraKind;
  name: string;
  note?: string;
}

export const socialPostFields = [
  'id', 'version', 'partyId', 'productionId', 'brand', 'accounts', 'collabAccounts', 'type', 'kind', 'medium', 'name',
  'artistId', 'artistName', 'extraId', 'scheduledOn', 'hour', 'timezone', 'caption', 'captionAlt', 'track',
  'status', 'designer', 'designerUserId', 'designerOverride', 'artDueOn', 'reviewDueOn', 'reviewNote', 'reviewFeedback', 'imported', 'traffic', 'likes', 'liveUrl',
  'raffleWinner', 'tbtPhotoFolder', 'channels', 'channelPosts', 'approvedAssetId', 'approvedStoryAssetId', 'approvedMotionAssetId', 'prePublishStatus', 'publicationScheduled', 'uploaded', 'approved', 'posted', 'createdAt', 'updatedAt',
] as const;

function parseReviewFeedback(value: unknown, errors: string[]): SocialReviewFeedback[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    errors.push('reviewFeedback must be a list');
    return undefined;
  }
  const ids = new Set<string>();
  const feedback: SocialReviewFeedback[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      errors.push('reviewFeedback entry is not valid');
      continue;
    }
    rejectUnknown(entry, ['id', 'authorId', 'authorName', 'text', 'createdAt', 'editedAt'], errors);
    const { id, authorId, authorName, text, createdAt, editedAt } = entry;
    if (typeof id !== 'string' || !id || ids.has(id) || typeof authorId !== 'string' || !authorId
      || typeof authorName !== 'string' || typeof text !== 'string' || !text.trim() || text.length > socialReviewFeedbackLimit
      || typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt))
      || (editedAt !== undefined && (typeof editedAt !== 'string' || !Number.isFinite(Date.parse(editedAt))))) {
      errors.push('reviewFeedback entry is not valid');
      continue;
    }
    ids.add(id);
    feedback.push({ id, authorId, authorName, text: text.trim(), createdAt, ...(editedAt === undefined ? {} : { editedAt }) });
  }
  return feedback;
}

function stringList(value: unknown, field: string, errors: string[]): string[] | undefined {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    errors.push(`${field} must be a list of strings`);
    return undefined;
  }
  return value.map((item) => item.trim()).filter((item) => item !== '');
}

function parseChannelPosts(value: unknown, errors: string[]): Partial<Record<SocialChannel, SocialChannelPost>> | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    errors.push('channelPosts is not valid');
    return undefined;
  }
  rejectUnknown(value, socialChannels, errors);
  const channelPosts: Partial<Record<SocialChannel, SocialChannelPost>> = {};
  for (const channel of socialChannels) {
    if (!(channel in value) || value[channel] === undefined) {
      continue;
    }
    const entry = value[channel];
    if (!isRecord(entry)) {
      errors.push(`${channel} post is not valid`);
      continue;
    }
    rejectUnknown(entry, ['status', 'url'], errors);
    const status = parseEnum(entry.status, socialChannelPostStatuses, `${channel} status`);
    if (!status.ok) {
      errors.push(...status.errors);
      continue;
    }
    const url = typeof entry.url === 'string' ? entry.url.trim() : '';
    if (entry.url !== undefined && typeof entry.url !== 'string') {
      errors.push(`${channel} url must be a string`);
      continue;
    }
    channelPosts[channel] = url === '' ? { status: status.value } : { status: status.value, url };
  }
  return channelPosts;
}

function stamp(value: unknown, field: string, errors: string[]): SocialActorStamp | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value) || typeof value.actorId !== 'string' || typeof value.at !== 'string') {
    errors.push(`${field} is not valid`);
    return undefined;
  }
  return { actorId: value.actorId, at: value.at };
}

export function parseSocialPost(input: unknown, refs: SchemaRefs = {}): ParseResult<SocialPost> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, socialPostFields, errors);
  rejectSensitive(read.value, errors);
  const id = requireString(read.value, 'id', errors);
  const partyId = requireString(read.value, 'partyId', errors);
  const brand = requireString(read.value, 'brand', errors);
  const name = requireString(read.value, 'name', errors);
  const scheduledOn = requireString(read.value, 'scheduledOn', errors);
  const hour = requireString(read.value, 'hour', errors);
  const timezone = requireString(read.value, 'timezone', errors);
  const caption = typeof read.value.caption === 'string' ? read.value.caption : '';
  const designer = typeof read.value.designer === 'string' ? read.value.designer : '';
  const artDueOn = requireString(read.value, 'artDueOn', errors);
  const reviewDueOn = requireString(read.value, 'reviewDueOn', errors);
  const createdAt = requireString(read.value, 'createdAt', errors);
  const updatedAt = requireString(read.value, 'updatedAt', errors);
  const version = typeof read.value.version === 'number' && Number.isInteger(read.value.version) ? read.value.version : undefined;
  if (version === undefined) {
    errors.push('version is required');
  }
  const type = parseEnum(read.value.type, socialPostTypes, 'type');
  const kind = parseEnum(read.value.kind, socialPostKinds, 'kind');
  const medium = parseEnum(read.value.medium ?? 'static', socialPostMedia, 'medium');
  const status = parseEnum(read.value.status, socialPostStatuses, 'status');
  if (!type.ok) errors.push(...type.errors);
  if (!kind.ok) errors.push(...kind.errors);
  if (!medium.ok) errors.push(...medium.errors);
  if (!status.ok) errors.push(...status.errors);
  const accounts = stringList(read.value.accounts ?? [], 'accounts', errors) ?? [];
  const collabAccounts = stringList(read.value.collabAccounts ?? [], 'collabAccounts', errors) ?? [];
  const channelsRaw = stringList(read.value.channels ?? ['instagram'], 'channels', errors) ?? ['instagram'];
  const channels: SocialChannel[] = [];
  for (const channel of channelsRaw) {
    const parsed = parseEnum(channel, socialChannels, 'channel');
    if (!parsed.ok) errors.push(...parsed.errors);
    else channels.push(parsed.value);
  }
  if (partyId) requireRef(refs.partyIds, partyId, 'partyId', errors);
  if (!id || !partyId || !brand || !name || !scheduledOn || !hour || !timezone || !artDueOn || !reviewDueOn || !createdAt || !updatedAt || version === undefined || !type.ok || !kind.ok || !medium.ok || !status.ok) {
    return fail(errors);
  }
  const post: SocialPost = {
    id,
    version,
    partyId,
    brand,
    accounts,
    collabAccounts,
    type: type.value,
    kind: kind.value,
    medium: medium.value,
    name,
    scheduledOn,
    hour,
    timezone,
    caption,
    status: status.value,
    designer,
    artDueOn,
    reviewDueOn,
    imported: read.value.imported === true,
    channels: normalizeSocialChannels(channels),
    createdAt,
    updatedAt,
  };
  const productionId = optionalString(read.value, 'productionId', errors);
  const designerUserId = optionalString(read.value, 'designerUserId', errors);
  const artistId = optionalString(read.value, 'artistId', errors);
  const artistName = optionalString(read.value, 'artistName', errors);
  const extraId = optionalString(read.value, 'extraId', errors);
  const captionAlt = optionalString(read.value, 'captionAlt', errors);
  const track = optionalString(read.value, 'track', errors);
  const reviewNote = optionalString(read.value, 'reviewNote', errors);
  const traffic = optionalString(read.value, 'traffic', errors);
  const liveUrl = optionalString(read.value, 'liveUrl', errors);
  const raffleWinner = optionalString(read.value, 'raffleWinner', errors);
  const tbtPhotoFolder = optionalString(read.value, 'tbtPhotoFolder', errors);
  const approvedAssetId = optionalString(read.value, 'approvedAssetId', errors);
  const approvedStoryAssetId = optionalString(read.value, 'approvedStoryAssetId', errors);
  const approvedMotionAssetId = optionalString(read.value, 'approvedMotionAssetId', errors);
  if (productionId) post.productionId = productionId;
  if (designerUserId) post.designerUserId = designerUserId;
  if (read.value.designerOverride === true) post.designerOverride = true;
  if (read.value.publicationScheduled === true) post.publicationScheduled = true;
  else if (read.value.publicationScheduled !== undefined && read.value.publicationScheduled !== false) errors.push('publicationScheduled is not valid');
  if (artistId) post.artistId = artistId;
  if (artistName) post.artistName = artistName;
  if (extraId) post.extraId = extraId;
  if (captionAlt) post.captionAlt = captionAlt;
  if (track) post.track = track;
  if (reviewNote) post.reviewNote = reviewNote;
  const reviewFeedback = parseReviewFeedback(read.value.reviewFeedback, errors);
  if (reviewFeedback?.length) post.reviewFeedback = reviewFeedback;
  if (traffic) post.traffic = traffic;
  if (liveUrl) post.liveUrl = liveUrl;
  const channelPosts = parseChannelPosts(read.value.channelPosts, errors);
  if (channelPosts && Object.keys(channelPosts).length > 0) post.channelPosts = channelPosts;
  if (raffleWinner) post.raffleWinner = raffleWinner;
  if (tbtPhotoFolder) post.tbtPhotoFolder = tbtPhotoFolder;
  if (approvedAssetId) post.approvedAssetId = approvedAssetId;
  if (approvedStoryAssetId) post.approvedStoryAssetId = approvedStoryAssetId;
  if (approvedMotionAssetId) post.approvedMotionAssetId = approvedMotionAssetId;
  if (read.value.prePublishStatus !== undefined) {
    const previous = parseEnum(read.value.prePublishStatus, socialPostStatuses, 'prePublishStatus');
    if (!previous.ok || previous.value === 'posted') errors.push('prePublishStatus is not valid');
    else post.prePublishStatus = previous.value;
  }
  if (typeof read.value.likes === 'number' && Number.isFinite(read.value.likes)) post.likes = read.value.likes;
  const uploaded = stamp(read.value.uploaded, 'uploaded', errors);
  const approved = stamp(read.value.approved, 'approved', errors);
  const posted = stamp(read.value.posted, 'posted', errors);
  if (uploaded) post.uploaded = uploaded;
  if (approved) post.approved = approved;
  if (posted) post.posted = posted;
  return finish(errors, post);
}

export function parseSocialInvite(input: unknown): ParseResult<SocialInvite> {
  const read = readRecord(input);
  if (!read.ok) return read;
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'email', 'userId', 'partyIds', 'token', 'revoked', 'createdAt'], errors);
  const id = requireString(read.value, 'id', errors);
  const email = requireString(read.value, 'email', errors);
  const token = requireString(read.value, 'token', errors);
  const createdAt = requireString(read.value, 'createdAt', errors);
  const partyIds = stringList(read.value.partyIds, 'partyIds', errors);
  const userId = optionalString(read.value, 'userId', errors);
  if (!id || !email || !token || !createdAt || !partyIds) return fail(errors);
  return finish(errors, {
    id,
    email,
    partyIds,
    token,
    revoked: read.value.revoked === true,
    createdAt,
    ...(userId ? { userId } : {}),
  });
}

export function parseSocialAssignment(input: unknown): ParseResult<SocialAssignment> {
  const read = readRecord(input);
  if (!read.ok) return read;
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'userId', 'partyId', 'revoked'], errors);
  const id = requireString(read.value, 'id', errors);
  const userId = requireString(read.value, 'userId', errors);
  const partyId = requireString(read.value, 'partyId', errors);
  if (!id || !userId || !partyId) return fail(errors);
  return finish(errors, { id, userId, partyId, revoked: read.value.revoked === true });
}

export function parseSocialAsset(input: unknown): ParseResult<SocialAsset> {
  const read = readRecord(input);
  if (!read.ok) return read;
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'postId', 'version', 'format', 'contentType', 'key', 'uploadedBy', 'uploadedAt'], errors);
  const id = requireString(read.value, 'id', errors);
  const postId = requireString(read.value, 'postId', errors);
  const key = requireString(read.value, 'key', errors);
  const uploadedBy = requireString(read.value, 'uploadedBy', errors);
  const uploadedAt = requireString(read.value, 'uploadedAt', errors);
  const version = typeof read.value.version === 'number' && Number.isInteger(read.value.version) ? read.value.version : undefined;
  const format = read.value.format === undefined ? ok('post' as const) : parseEnum(read.value.format, socialArtFormats, 'format');
  const contentType = parseEnum(read.value.contentType, socialAssetTypes, 'contentType');
  if (version === undefined) errors.push('version is required');
  if (!format.ok) errors.push(...format.errors);
  if (!contentType.ok) errors.push(...contentType.errors);
  if (!id || !postId || !key || !uploadedBy || !uploadedAt || version === undefined || !format.ok || !contentType.ok) return fail(errors);
  return finish(errors, { id, postId, version, format: format.value, contentType: contentType.value, key, uploadedBy, uploadedAt });
}

export function parseSocialExtra(input: unknown): ParseResult<SocialExtra> {
  const read = readRecord(input);
  if (!read.ok) return read;
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'partyId', 'kind', 'name', 'note'], errors);
  const id = requireString(read.value, 'id', errors);
  const partyId = requireString(read.value, 'partyId', errors);
  const name = requireString(read.value, 'name', errors);
  const kind = parseEnum(read.value.kind, socialExtraKinds, 'kind');
  const note = optionalString(read.value, 'note', errors);
  if (!kind.ok) errors.push(...kind.errors);
  if (!id || !partyId || !name || !kind.ok) return fail(errors);
  return finish(errors, { id, partyId, kind: kind.value, name, ...(note ? { note } : {}) });
}
