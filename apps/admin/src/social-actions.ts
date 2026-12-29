'use server';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { detectSocialArtwork, facebookEventHref, generalSocialPartyId, httpsProfileUrl, socialArtFormatAllows, socialArtFormats, socialArtworkHeaderSize, socialAttachmentUploadLimit, socialImageUploadLimit, socialMediumForKind, socialPostKinds, socialReviewFeedbackLimit, type SocialArtFormat, type SocialDesigner, type SocialExtra, type SocialInvite, type SocialPost } from 'tropical-nomads-shared';
import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';
import { saveArtistPressKit } from 'tropical-nomads-api/artists';
import { commitPartyPromo } from 'tropical-nomads-api/parties';
import { commitProductionCommand } from 'tropical-nomads-api/production';
import { captionRewriteConfigured, rewriteCaptionWithGrok } from './caption-grok';
import { readStaff } from './staff';

function loadSocialApi() {
  return import('tropical-nomads-api/social');
}

async function staffCaller() {
  const staff = await readStaff();
  if (typeof staff === 'string' || (staff.role !== 'admin' && staff.role !== 'designer')) {
    throw new Error('social is not allowed');
  }
  return staff;
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function isArtFormat(value: string): value is SocialArtFormat {
  return (socialArtFormats as readonly string[]).includes(value);
}

function isPostKind(value: string): value is (typeof socialPostKinds)[number] {
  return (socialPostKinds as readonly string[]).includes(value);
}

export async function loadSocialCalendarToken(): Promise<string> {
  const caller = await staffCaller();
  if (caller.role !== 'admin') throw new Error('social is not allowed');
  if (apiOrigin()) return (await callPrivate<{ token: string }>('read-social-calendar', {})).token;
  return (await import('tropical-nomads-api/social-calendar')).ensureSocialCalendarToken(caller);
}

export async function loadSocialPosts(partyIds?: readonly string[], productionId?: string): Promise<SocialPost[]> {
  const caller = await staffCaller();
  if (apiOrigin()) {
    return callPrivate<SocialPost[]>('list-social', { ...(partyIds ? { partyIds } : {}), ...(productionId ? { productionId } : {}) });
  }
  return (await loadSocialApi()).listSocialPosts(caller, undefined, partyIds, productionId);
}

export async function loadSocialDesigners(): Promise<SocialDesigner[]> {
  const caller = await staffCaller();
  if (caller.role !== 'admin') throw new Error('social is not allowed');
  if (apiOrigin()) return callPrivate<SocialDesigner[]>('list-social-designers', {});
  return (await loadSocialApi()).listSocialDesigners(caller);
}

export async function loadSocialPost(id: string) {
  const caller = await staffCaller();
  if (apiOrigin()) {
    return callPrivate<{ post: SocialPost; assets: { id: string; version: number; format: SocialArtFormat; contentType: string }[] }>('read-social-post', { id });
  }
  return (await loadSocialApi()).readSocialPost(caller, id);
}

export async function loadSocialExtras(partyId: string): Promise<SocialExtra[]> {
  const caller = await staffCaller();
  if (apiOrigin()) {
    return callPrivate<SocialExtra[]>('list-social-extras', { partyId });
  }
  return (await loadSocialApi()).listSocialExtras(caller, partyId);
}

export async function loadDesignerInvites(partyId: string): Promise<SocialInvite[]> {
  const caller = await staffCaller();
  if (caller.role !== 'admin') {
    return [];
  }
  if (apiOrigin()) {
    return callPrivate<SocialInvite[]>('list-designer-invites', { caller, partyId });
  }
  return (await loadSocialApi()).listDesignerInvites(caller, partyId);
}

async function addSocialPost(caller: Awaited<ReturnType<typeof staffCaller>>, formData: FormData) {
  if (caller.role !== 'admin') throw new Error('social is not allowed');
  const type = field(formData, 'template') === 'tbt' ? 'tbt' : field(formData, 'type') || 'custom';
  const kindValue = field(formData, 'kind');
  const kind = isPostKind(kindValue) ? kindValue : 'feed';
  const post = {
    partyId: field(formData, 'template') === 'tbt' ? generalSocialPartyId : field(formData, 'partyId') || generalSocialPartyId,
    name: field(formData, 'name'),
    scheduledOn: field(formData, 'scheduledOn'),
    type,
    kind,
    medium: socialMediumForKind(kind),
  };
  return apiOrigin() ? callPrivate<SocialPost>('add-social-post', { caller, post })
    : (await loadSocialApi()).addManualSocialPost(caller, post);
}

export async function createSocialDraftAction(formData: FormData): Promise<string> {
  const saved = await addSocialPost(await staffCaller(), formData);
  refresh();
  return saved.id;
}

export async function uploadSocialArtworkAction(
  postId: string, format: string, formData: FormData,
): Promise<'saved' | 'invalid' | 'too-large' | 'denied' | 'changed' | 'failed'> {
  const caller = await readStaff();
  if (typeof caller === 'string' || (caller.role !== 'admin' && caller.role !== 'designer')) return 'denied';
  const file = formData.get('art');
  if (!(file instanceof File) || !file.size || !isArtFormat(format) || !postId) return 'invalid';
  if (file.size > socialAttachmentUploadLimit) return 'too-large';
  const type = detectSocialArtwork(new Uint8Array(await file.slice(0, socialArtworkHeaderSize).arrayBuffer()));
  if (!type || type === 'image/heic' || !socialArtFormatAllows(format, type)) return 'invalid';
  if (type.startsWith('image/') && file.size > socialImageUploadLimit) return 'too-large';

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (apiOrigin()) await callPrivate('upload-social-art', { postId, base64: Buffer.from(bytes).toString('base64'), format });
    else await (await loadSocialApi()).uploadSocialArt(caller, postId, bytes, undefined, format);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'payload is too large') return 'too-large';
      if (error.message === 'social is not allowed' || error.message === 'sign in is required') return 'denied';
      if (error.message === 'social was changed') return 'changed';
    }
    return 'failed';
  }
  refresh();
  return 'saved';
}

export async function socialFormAction(formData: FormData): Promise<void> {
  const caller = await staffCaller();
  const intent = field(formData, 'intent');
  const returnTo = field(formData, 'returnTo') || '/social';
  const api = apiOrigin() ? undefined : await loadSocialApi();
  switch (intent) {
    case 'generate': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const productionId = field(formData, 'productionId');
      const today = field(formData, 'today') || new Date().toISOString().slice(0, 10);
      if (apiOrigin()) await callPrivate('generate-social', { caller, productionId, today, shellOnly: field(formData, 'shellOnly') === '1' });
      else await api?.generateSocialForProduction(caller, productionId, today, field(formData, 'shellOnly') === '1');
      break;
    }
    case 'save-default-designer': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const productionId = field(formData, 'productionId');
      const version = Number(field(formData, 'version'));
      const designer = field(formData, 'designer');
      if (apiOrigin()) await callPrivate('save-social-default-designer', { productionId, version, designer });
      else await commitProductionCommand(caller, productionId, version, { type: 'set-social-default-designer', designer });
      break;
    }
    case 'rewrite': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const current = apiOrigin()
        ? await callPrivate<{ post: SocialPost }>('read-social-post', { id: field(formData, 'id') })
        : await api?.readSocialPost(caller, field(formData, 'id'));
      if (!current) throw new Error('social was not saved');
      const rewritten = await rewriteCaptionWithGrok({
        caption: current.post.caption,
        language: current.post.timezone.includes('Sao_Paulo') ? 'pt' : 'en',
        postName: current.post.name,
        postType: current.post.type,
        scheduledOn: current.post.scheduledOn,
        hour: current.post.hour,
        ...(current.post.artistName ? { artistName: current.post.artistName } : {}),
      });
      if (rewritten) {
        const post = { id: current.post.id, caption: rewritten };
        if (apiOrigin()) await callPrivate('save-social-post', { version: current.post.version, post });
        else await api?.saveSocialPost(caller, current.post.version, post);
      }
      break;
    }
    case 'save-post': {
      if (caller.role !== 'admin' && ['name', 'type', 'artistName', 'partyId', 'scheduledOn', 'hour', 'timezone', 'artDueOn', 'reviewDueOn', 'designer', 'designerUserId', 'kind', 'accounts', 'collabAccounts', 'channels', 'channelPosts', 'liveUrl', 'raffleWinner', 'tbtPhotoFolder', 'status'].some((key) => formData.has(key))) {
        throw new Error('social is not allowed');
      }
      const version = Number(field(formData, 'version'));
      const list = (name: string) => field(formData, name).split(/[,\r\n]+/).map((item) => item.trim()).filter((item) => item !== '');
      const kindValue = field(formData, 'kind');
      const post = {
        id: field(formData, 'id'),
        caption: field(formData, 'caption'),
        ...(formData.has('captionAlt') ? { captionAlt: field(formData, 'captionAlt') } : {}),
        track: field(formData, 'track'),
        ...(caller.role === 'admin' ? {
          ...(formData.has('name') ? { name: field(formData, 'name') } : {}),
          ...(formData.has('partyId') ? { partyId: field(formData, 'partyId') } : {}),
          ...(formData.has('type') ? { type: field(formData, 'type') } : {}),
          ...(formData.has('artistName') ? { artistName: field(formData, 'artistName') } : {}),
          ...(formData.has('scheduledOn') ? { scheduledOn: field(formData, 'scheduledOn') } : {}),
          ...(formData.has('hour') ? { hour: field(formData, 'hour') } : {}),
          ...(formData.has('timezone') ? { timezone: field(formData, 'timezone') } : {}),
          ...(formData.has('artDueOn') ? { artDueOn: field(formData, 'artDueOn') } : {}),
          ...(formData.has('reviewDueOn') ? { reviewDueOn: field(formData, 'reviewDueOn') } : {}),
          ...(formData.has('designerUserId') ? { designerUserId: field(formData, 'designerUserId') } : {}),
          ...(formData.has('designer') ? { designer: field(formData, 'designer') } : {}),
          ...(isPostKind(kindValue) ? { kind: kindValue, medium: socialMediumForKind(kindValue) } : {}),
          ...(formData.has('accounts') ? { accounts: list('accounts') } : {}),
          ...(formData.has('collabAccounts') ? { collabAccounts: list('collabAccounts') } : {}),
          ...(formData.has('raffleWinner') ? { raffleWinner: field(formData, 'raffleWinner') } : {}),
          ...(formData.has('tbtPhotoFolder') ? { tbtPhotoFolder: field(formData, 'tbtPhotoFolder') } : {}),
        } : {}),
      };
      if (apiOrigin()) await callPrivate('save-social-post', { version, post });
      else await api?.saveSocialPost(caller, version, post);
      break;
    }
    case 'add-post': {
      await addSocialPost(caller, formData);
      break;
    }
    case 'save-extra': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const extra = {
        partyId: field(formData, 'partyId'),
        kind: field(formData, 'kind') || 'custom',
        name: field(formData, 'name'),
        note: field(formData, 'note'),
      };
      if (apiOrigin()) await callPrivate('save-social-extra', { caller, extra });
      else await api?.saveSocialExtra(caller, extra);
      break;
    }
    case 'clear-legacy-scheduled': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const version = Number(field(formData, 'version'));
      const post = { id: field(formData, 'id'), publicationScheduled: false };
      if (apiOrigin()) await callPrivate('save-social-post', { version, post });
      else await api?.saveSocialPost(caller, version, post);
      break;
    }
    case 'channel-posted':
    case 'channel-scheduled':
    case 'channel-skipped':
    case 'channel-undo': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const version = Number(field(formData, 'version'));
      const postId = field(formData, 'id');
      const channel = field(formData, 'channel');
      const status = intent.slice('channel-'.length);
      const liveUrl = field(formData, 'liveUrl');
      const nextStatus = status === 'undo' ? 'pending' : status;
      if (apiOrigin()) await callPrivate('mark-social-channel', { caller, postId, version, channel, status: nextStatus, liveUrl });
      else await api?.markSocialChannel(caller, postId, version, channel, nextStatus, liveUrl);
      break;
    }
    case 'restore': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('restore-social-asset', { caller, postId: field(formData, 'id'), assetId: field(formData, 'assetId'), version: Number(field(formData, 'version')) });
      else await api?.restoreSocialAsset(caller, field(formData, 'id'), field(formData, 'assetId'), Number(field(formData, 'version')));
      break;
    }
    case 'invite': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const input = { email: field(formData, 'email'), partyIds: [field(formData, 'partyId')], confirmDoor: field(formData, 'confirmDoor') === '1' };
      if (apiOrigin()) await callPrivate('invite-designer', { caller, ...input });
      else await api?.inviteDesigner(caller, input);
      break;
    }
    case 'revoke': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('revoke-designer', { caller, inviteId: field(formData, 'inviteId') });
      else await api?.revokeDesigner(caller, field(formData, 'inviteId'));
      break;
    }
    case 'import-history': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('import-social-history', { caller });
      else {
        const csv = readFileSync(join(process.cwd(), '../../scripts/data/overview-instagram-2026.csv'), 'utf8');
        const productions = await (await import('tropical-nomads-api/production')).listProductions(caller);
        await api?.importOverviewHistory(caller, csv, productions);
      }
      break;
    }
    case 'harvest': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('harvest-presskits', { caller });
      else await (await import('tropical-nomads-api/artists')).harvestArtistPressKits();
      break;
    }
    case 'sync-lineup': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const productionId = field(formData, 'productionId');
      const today = new Date().toISOString().slice(0, 10);
      if (apiOrigin()) await callPrivate('sync-social-lineup', { caller, productionId, today });
      else await api?.syncLineupSocial(caller, productionId, today);
      break;
    }
    case 'rotate-calendar': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('rotate-social-calendar', {});
      else await (await import('tropical-nomads-api/social-calendar')).rotateSocialCalendarToken(caller);
      break;
    }
    default:
      throw new Error('social was not saved');
  }
  refresh();
  // Keep the current brief and its background page mounted after a save.
  const briefPath = `/social/${encodeURIComponent(field(formData, 'id'))}`;
  if ([briefPath, `${briefPath}?tab=artwork`, `${briefPath}?tab=publish`].includes(returnTo)) return;
  redirect(returnTo);
}

export async function deleteSocialPostAction(id: string, version: number): Promise<boolean> {
  const caller = await readStaff();
  if (typeof caller === 'string' || caller.role !== 'admin') return false;
  try {
    if (apiOrigin()) await callPrivate('delete-social-post', { id, version });
    else await (await loadSocialApi()).deleteSocialPost(caller, id, version);
  } catch {
    return false;
  }
  refresh();
  return true;
}

export async function moveSocialPostDate(id: string, version: number, scheduledOn: string): Promise<boolean> {
  const caller = await readStaff();
  if (typeof caller === 'string' || caller.role !== 'admin') return false;
  try {
    if (apiOrigin()) await callPrivate('move-social-post', { id, version, scheduledOn });
    else await (await loadSocialApi()).moveSocialPost(caller, id, version, scheduledOn);
  } catch {
    return false;
  }
  refresh();
  return true;
}

export async function reviewSocialArtAction(
  _previous: 'idle' | 'invalid' | 'failed',
  formData: FormData,
): Promise<'idle' | 'invalid' | 'failed'> {
  const caller = await readStaff();
  if (typeof caller === 'string' || caller.role !== 'admin') return 'failed';
  const intent = field(formData, 'intent');
  const postId = field(formData, 'id');
  const version = Number(field(formData, 'version'));
  const note = field(formData, 'note');
  const assetId = field(formData, 'assetId');
  const storyAssetId = field(formData, 'storyAssetId');
  const motionAssetId = field(formData, 'motionAssetId');
  if (!postId || !Number.isSafeInteger(version) || version < 1) return 'failed';
  try {
    if (intent === 'changes') {
      if (!note || note.length > socialReviewFeedbackLimit) return 'invalid';
      if (apiOrigin()) await callPrivate('request-social-changes', { postId, version, note });
      else await (await loadSocialApi()).requestSocialChanges(caller, postId, note, version);
    } else if (intent === 'approve') {
      if (!assetId || !storyAssetId || note) return 'failed';
      if (apiOrigin()) await callPrivate('approve-social-art', { caller, postId, version, assetId, storyAssetId, motionAssetId });
      else await (await loadSocialApi()).approveSocialArt(caller, postId, assetId, version, undefined, { storyId: storyAssetId, motionId: motionAssetId });
    } else {
      return 'failed';
    }
  } catch {
    return 'failed';
  }
  refresh();
  return 'idle';
}

export async function changeReviewFeedbackAction(
  _previous: 'idle' | 'invalid' | 'failed',
  formData: FormData,
): Promise<'idle' | 'invalid' | 'failed'> {
  const caller = await readStaff();
  if (typeof caller === 'string' || caller.role !== 'admin') return 'failed';
  const intent = field(formData, 'intent');
  const postId = field(formData, 'id');
  const feedbackId = field(formData, 'feedbackId');
  const version = Number(field(formData, 'version'));
  const note = field(formData, 'note');
  if (!postId || !feedbackId || !Number.isSafeInteger(version) || version < 1) return 'failed';
  if (intent !== 'edit' && intent !== 'delete') return 'failed';
  if (intent === 'edit' && (!note || note.length > socialReviewFeedbackLimit)) return 'invalid';
  try {
    if (apiOrigin()) await callPrivate('change-social-review-feedback', { postId, version, feedbackId, intent, note });
    else await (await loadSocialApi()).changeSocialReviewFeedback(caller, postId, version, feedbackId, intent === 'edit' ? { type: 'edit', text: note } : { type: 'delete' });
  } catch {
    return 'failed';
  }
  refresh();
  return 'idle';
}

export async function regenerateCaptionAction(input: {
  id: string;
  caption: string;
  instruction: string;
  language: 'en' | 'pt';
  eventTitle?: string;
  artistBio?: string;
}): Promise<{ ok: true; caption: string } | { ok: false; error: 'unconfigured' | 'failed' }> {
  const caller = await staffCaller();
  const current = apiOrigin()
    ? await callPrivate<{ post: SocialPost }>('read-social-post', { id: input.id })
    : await (await loadSocialApi()).readSocialPost(caller, input.id);
  if (!current) {
    return { ok: false, error: 'failed' };
  }
  if (!captionRewriteConfigured()) {
    return { ok: false, error: 'unconfigured' };
  }
  const rewritten = await rewriteCaptionWithGrok({
    caption: input.caption,
    language: input.language,
    instruction: input.instruction,
    postName: current.post.name,
    postType: current.post.type,
    scheduledOn: current.post.scheduledOn,
    hour: current.post.hour,
    ...(input.eventTitle ? { eventTitle: input.eventTitle } : {}),
    ...(current.post.artistName ? { artistName: current.post.artistName } : {}),
    ...(input.artistBio ? { artistBio: input.artistBio } : {}),
  });
  return rewritten ? { ok: true, caption: rewritten } : { ok: false, error: 'failed' };
}

export async function saveBriefPressKitAction(
  artistId: string,
  _previous: 'idle' | 'saved' | 'invalid' | 'failed',
  formData: FormData,
): Promise<'idle' | 'saved' | 'invalid' | 'failed'> {
  const caller = await readStaff();
  if (typeof caller === 'string' || caller.role !== 'admin') return 'failed';
  const pressKit = httpsProfileUrl(field(formData, 'pressKit'));
  if (!pressKit) return 'invalid';
  try {
    if (apiOrigin()) await callPrivate('save-artist-press-kit', { artistId, pressKit });
    else await saveArtistPressKit(artistId, pressKit);
  } catch {
    return 'failed';
  }
  refresh();
  return 'saved';
}

export async function savePartyPromoAction(formData: FormData): Promise<void> {
  const staff = await readStaff();
  if (typeof staff === 'string' || staff.role !== 'admin') {
    throw new Error('event was not saved');
  }
  const id = field(formData, 'id');
  const instagram = field(formData, 'instagram').split(/[,\r\n]+/).map((item) => item.trim()).filter((item) => item !== '');
  const listingName = field(formData, 'listingName');
  const listingUrl = field(formData, 'listingUrl');
  const facebookRaw = field(formData, 'facebook');
  const facebook = facebookRaw === '' ? '' : facebookEventHref(facebookRaw);
  if (facebookRaw !== '' && !facebook) {
    throw new Error('event was not saved');
  }
  const links = {
    goabase: field(formData, 'goabase'),
    residentAdvisor: field(formData, 'residentAdvisor'),
    eventbrite: field(formData, 'eventbrite'),
    facebook: facebook ?? '',
    instagram,
    listingStatus: {
      goabase: formData.get('goabaseNotNeeded') ? 'not_needed' : field(formData, 'goabase') ? 'listed' : 'missing',
      residentAdvisor: formData.get('raNotNeeded') ? 'not_needed' : field(formData, 'residentAdvisor') ? 'listed' : 'missing',
      eventbrite: formData.get('eventbriteNotNeeded') ? 'not_needed' : field(formData, 'eventbrite') ? 'listed' : 'missing',
      facebook: formData.get('facebookNotNeeded') ? 'not_needed' : facebook ? 'listed' : 'missing',
    },
    ...(listingName ? { listings: [{ name: listingName, url: listingUrl, status: listingUrl ? 'listed' : 'missing' }] } : {}),
  };
  if (apiOrigin()) {
    await callPrivate('save-party-promo', { caller: staff, id, links });
  } else {
    await commitPartyPromo(staff, id, links);
  }
  refresh();
  redirect(`/admin/events/${id}?part=details`);
}

export async function downloadSocialArt(assetId: string): Promise<{ contentType: string; base64: string }> {
  const caller = await staffCaller();
  if (apiOrigin()) {
    const art = await callPrivate<{ contentType: string; bytes: string }>('read-social-art', { assetId });
    return { contentType: art.contentType, base64: art.bytes };
  }
  const art = await (await loadSocialApi()).readSocialArt(caller, assetId);
  return { contentType: art.contentType, base64: Buffer.from(art.bytes).toString('base64') };
}
