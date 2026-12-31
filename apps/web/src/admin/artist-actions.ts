'use server';

import { createArtistProfile, saveArtistProfile } from 'tropical-nomads-api/artists';
import { apiOrigin } from '../api-origin.ts';
import { callPrivate, currentAccounts } from '../remote-store.ts';
import { adminActor } from './actions.ts';

export type ArtistFormResult = { notice: 'saved'; id: string } | { notice: 'denied' | 'exists' | 'invalid' };

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function jsonList(value: string): unknown {
  if (value.trim() === '') {
    return [];
  }
  return JSON.parse(value) as unknown;
}

function genres(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

async function imagePayload(formData: FormData): Promise<{ imageAction: 'keep' | 'replace' | 'remove'; imageBase64?: string }> {
  const image = formData.get('image');
  if (image instanceof File && image.size > 0) {
    if (image.size > 5_000_000) {
      throw new Error('artist was not saved');
    }
    const bytes = new Uint8Array(await image.arrayBuffer());
    return { imageAction: 'replace', imageBase64: Buffer.from(bytes).toString('base64') };
  }
  return { imageAction: field(formData, 'imageAction') === 'remove' ? 'remove' : 'keep' };
}

export async function saveArtistAction(formData: FormData, createOnly = false): Promise<ArtistFormResult> {
  const actor = await adminActor();
  if (!actor) {
    return { notice: 'denied' };
  }
  if (createOnly && formData.has('id')) {
    return { notice: 'invalid' };
  }
  try {
    const image = await imagePayload(formData);
    const artist = {
      ...(field(formData, 'id') === '' ? {} : { id: field(formData, 'id') }),
      name: field(formData, 'name'),
      country: field(formData, 'country'),
      ...(formData.has('livesIn') ? { livesIn: field(formData, 'livesIn') } : {}),
      ...(formData.has('isoCountry') ? { isoCountry: field(formData, 'isoCountry') } : {}),
      genres: genres(field(formData, 'genres')),
      bio: field(formData, 'bio'),
      bioPt: field(formData, 'bioPt'),
      role: field(formData, 'role'),
      base: field(formData, 'base'),
      youtube: field(formData, 'youtube'),
      pressKit: field(formData, 'pressKit'),
      soundcloud: field(formData, 'soundcloud'),
      instagram: field(formData, 'instagram'),
      website: field(formData, 'website'),
      facebook: field(formData, 'facebook'),
      mixcloud: field(formData, 'mixcloud'),
      spotify: field(formData, 'spotify'),
      beatport: field(formData, 'beatport'),
      bandcamp: field(formData, 'bandcamp'),
      tiktok: field(formData, 'tiktok'),
      act: field(formData, 'act'),
      tier: field(formData, 'tier'),
      sets: jsonList(field(formData, 'sets')),
      releases: jsonList(field(formData, 'releases')),
      projects: jsonList(field(formData, 'projects')),
      imageAction: image.imageAction,
      ...(image.imageBase64 ? { imageBase64: image.imageBase64 } : {}),
    };
    let saved: { id?: unknown; exists?: unknown };
    if (apiOrigin()) {
      saved = await callPrivate(createOnly ? 'create-artist' : 'save-artist', { caller: actor, artist });
    } else {
      const accounts = await currentAccounts();
      if (!accounts.profiles.some((profile) => profile.sub === actor.actorId && profile.role === 'admin')) {
        return { notice: 'denied' };
      }
      saved = createOnly ? await createArtistProfile(artist) : await saveArtistProfile(artist);
    }
    if (saved.exists === true) {
      return { notice: 'exists' };
    }
    if (typeof saved.id !== 'string' || saved.id.trim() === '') {
      return { notice: 'invalid' };
    }
    return { notice: 'saved', id: saved.id };
  } catch {
    return { notice: 'invalid' };
  }
}
