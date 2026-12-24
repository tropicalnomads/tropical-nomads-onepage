'use server';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { httpsProfileUrl, type SocialDesigner, type SocialExtra, type SocialInvite, type SocialPost } from 'tropical-nomads-shared';
import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';
import { saveArtistPressKit } from 'tropical-nomads-api/artists';
import { commitPartyPromo } from 'tropical-nomads-api/parties';
import { commitProductionCommand } from 'tropical-nomads-api/production';
import { rewriteCaptionWithGrok } from './caption-grok';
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
    return callPrivate<{ post: SocialPost; assets: { id: string; version: number; contentType: string }[] }>('read-social-post', { id });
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
      const rewritten = await rewriteCaptionWithGrok(current.post.caption, current.post.timezone.includes('Sao_Paulo') ? 'pt' : 'en');
      if (rewritten) {
        const post = { id: current.post.id, caption: rewritten };
        if (apiOrigin()) await callPrivate('save-social-post', { version: current.post.version, post });
        else await api?.saveSocialPost(caller, current.post.version, post);
      }
      break;
    }
    case 'save-post': {
      if (caller.role !== 'admin' && ['scheduledOn', 'hour', 'designerUserId', 'channels', 'liveUrl', 'raffleWinner', 'tbtPhotoFolder', 'status'].some((key) => formData.has(key))) {
        throw new Error('social is not allowed');
      }
      const version = Number(field(formData, 'version'));
      const post = {
        id: field(formData, 'id'),
        caption: field(formData, 'caption'),
        ...(formData.has('captionAlt') ? { captionAlt: field(formData, 'captionAlt') } : {}),
        track: field(formData, 'track'),
        ...(caller.role === 'admin' ? {
          ...(formData.has('scheduledOn') ? { scheduledOn: field(formData, 'scheduledOn') } : {}),
          ...(formData.has('hour') ? { hour: field(formData, 'hour') } : {}),
          ...(formData.has('designerUserId') ? { designerUserId: field(formData, 'designerUserId') } : {}),
          ...(formData.has('channels') ? { channels: ['instagram', ...formData.getAll('channels').filter((channel) => channel === 'facebook' || channel === 'whatsapp')] } : {}),
          ...(formData.has('raffleWinner') ? { raffleWinner: field(formData, 'raffleWinner') } : {}),
          ...(formData.has('tbtPhotoFolder') ? { tbtPhotoFolder: field(formData, 'tbtPhotoFolder') } : {}),
        } : {}),
      };
      if (apiOrigin()) await callPrivate('save-social-post', { version, post });
      else await api?.saveSocialPost(caller, version, post);
      break;
    }
    case 'add-post': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      const post = {
        partyId: field(formData, 'partyId'),
        name: field(formData, 'name'),
        scheduledOn: field(formData, 'scheduledOn'),
        type: 'custom',
      };
      if (apiOrigin()) await callPrivate('add-social-post', { caller, post });
      else await api?.addManualSocialPost(caller, post);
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
    case 'upload': {
      const file = formData.get('art');
      if (!(file instanceof File)) throw new Error('social was not saved');
      const bytes = Buffer.from(await file.arrayBuffer()).toString('base64');
      if (apiOrigin()) await callPrivate('upload-social-art', { postId: field(formData, 'id'), base64: bytes });
      else await api?.uploadSocialArt(caller, field(formData, 'id'), new Uint8Array(Buffer.from(bytes, 'base64')));
      break;
    }
    case 'approve': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('approve-social-art', { caller, postId: field(formData, 'id'), assetId: field(formData, 'assetId'), version: Number(field(formData, 'version')) });
      else await api?.approveSocialArt(caller, field(formData, 'id'), field(formData, 'assetId'), Number(field(formData, 'version')));
      break;
    }
    case 'changes': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('request-social-changes', { caller, postId: field(formData, 'id'), note: field(formData, 'note'), version: Number(field(formData, 'version')) });
      else await api?.requestSocialChanges(caller, field(formData, 'id'), field(formData, 'note'), Number(field(formData, 'version')));
      break;
    }
    case 'posted': {
      if (caller.role !== 'admin') throw new Error('social is not allowed');
      if (apiOrigin()) await callPrivate('mark-social-posted', { caller, postId: field(formData, 'id'), version: Number(field(formData, 'version')), liveUrl: field(formData, 'liveUrl') });
      else await api?.markSocialPosted(caller, field(formData, 'id'), Number(field(formData, 'version')), field(formData, 'liveUrl'));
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
    default:
      throw new Error('social was not saved');
  }
  refresh();
  redirect(returnTo);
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
  const links = {
    goabase: field(formData, 'goabase'),
    residentAdvisor: field(formData, 'residentAdvisor'),
    eventbrite: field(formData, 'eventbrite'),
    instagram,
    listingStatus: {
      goabase: formData.get('goabaseNotNeeded') ? 'not_needed' : field(formData, 'goabase') ? 'listed' : 'missing',
      residentAdvisor: formData.get('raNotNeeded') ? 'not_needed' : field(formData, 'residentAdvisor') ? 'listed' : 'missing',
      eventbrite: formData.get('eventbriteNotNeeded') ? 'not_needed' : field(formData, 'eventbrite') ? 'listed' : 'missing',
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
