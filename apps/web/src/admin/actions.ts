'use server';

import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { GuestListSaveInput } from 'tropical-nomads-api/check-in';
import { eventFlyerByteLimit } from 'tropical-nomads-shared';
import { commitDeleteParty, commitPartyPublication, commitPartySave, loadAdminParties } from 'tropical-nomads-api/parties';
import type { ManagedParty, PartyOfferInput, PartyPublication, PartySaveInput } from 'tropical-nomads-api/parties';
import { currentAccountSub } from '../account/actions';
import { apiOrigin } from '../api-origin.ts';
import { callPrivate, currentAccounts, currentProfile } from '../remote-store.ts';

export interface PartyFormResult {
  notice: 'saved' | 'denied' | 'invalid';
  id?: string;
}

const blockedFields = new Set(['origin', 'publication', 'revisions', 'actorId', 'offersManaged', 'secret', 'status', 'validForEntry', 'role']);

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function offerRows(formData: FormData): PartyOfferInput[] {
  const names = formData.getAll('offerName');
  const amounts = formData.getAll('offerAmount');
  const capacities = formData.getAll('offerCapacity');
  const tickets = formData.getAll('offerTicket');
  const ends = formData.getAll('offerEnds');
  const count = Math.max(names.length, amounts.length, capacities.length, tickets.length, ends.length);
  const offers: PartyOfferInput[] = [];
  for (let index = 0; index < count; index += 1) {
    const name = names[index];
    const amount = amounts[index];
    const capacity = capacities[index];
    const ticket = tickets[index];
    const endsAt = ends[index];
    offers.push({
      name: typeof name === 'string' ? name : '',
      amount: typeof amount === 'string' ? amount : '',
      capacity: typeof capacity === 'string' ? capacity : '',
      ticket: typeof ticket === 'string' ? ticket : '',
      endsAt: typeof endsAt === 'string' ? endsAt : '',
    });
  }
  return offers;
}

function textAt(values: FormDataEntryValue[], index: number): string {
  const value = values[index];
  return typeof value === 'string' ? value : '';
}

function guestListRows(formData: FormData): GuestListSaveInput[] | undefined {
  const names = formData.getAll('guestListName');
  if (names.length === 0) {
    return undefined;
  }
  const ids = formData.getAll('guestListId');
  const amounts = formData.getAll('guestListAmount');
  const channels = formData.getAll('guestListChannel');
  const capacities = formData.getAll('guestListCapacity');
  return names.map((_name, index) => ({
    id: textAt(ids, index),
    name: textAt(names, index),
    amount: textAt(amounts, index),
    channel: textAt(channels, index),
    capacity: textAt(capacities, index),
  }));
}

async function imagePayload(formData: FormData): Promise<{ imageAction: 'keep' | 'replace' | 'remove'; imageBase64?: string }> {
  const image = formData.get('image');
  if (image instanceof File && image.size > 0) {
    if (image.size > eventFlyerByteLimit) {
      throw new Error('event was not saved');
    }
    const bytes = new Uint8Array(await image.arrayBuffer());
    return { imageAction: 'replace', imageBase64: Buffer.from(bytes).toString('base64') };
  }
  return { imageAction: field(formData, 'imageAction') === 'remove' ? 'remove' : 'keep' };
}

export const adminActor = cache(async (): Promise<{ role: 'admin'; actorId: string } | undefined> => {
  const sub = await currentAccountSub();
  if (!sub) {
    return undefined;
  }
  const profile = await currentProfile();
  if (!profile || profile.status !== 'active' || profile.role !== 'admin') {
    return undefined;
  }
  return { role: 'admin', actorId: sub };
});

export async function loadAdminEventList(): Promise<ManagedParty[]> {
  const actor = await adminActor();
  if (!actor) {
    return [];
  }
  if (apiOrigin()) {
    return callPrivate<ManagedParty[]>('admin-parties', { caller: actor });
  }
  return loadAdminParties();
}

const newEventTitle = 'New event';

function venueId(venue: unknown): string {
  if (typeof venue !== 'object' || venue === null || !('id' in venue)) {
    return '';
  }
  return typeof venue.id === 'string' ? venue.id : '';
}

function untouchedEvent(party: ManagedParty): boolean {
  const id = venueId(party.event.venue);
  return party.origin === 'admin'
    && party.publication === 'draft'
    && party.event.title === newEventTitle
    && (party.event.description ?? '').trim() === ''
    && (party.event.cardArtists ?? []).length === 0
    && (!Array.isArray(party.event.offers) || party.event.offers.length === 0)
    && (id === '' || id === 'unassigned');
}

export async function beginEventAction(): Promise<never> {
  const actor = await adminActor();
  if (!actor) {
    redirect('/account/sign-in');
  }
  const existing = (await loadAdminEventList()).find(untouchedEvent);
  if (existing) {
    redirect(`/admin/events/${existing.id}?part=details`);
  }
  const party: PartySaveInput = {
    title: newEventTitle,
    dateStart: new Date().toISOString(),
    dateEnd: '',
    timezone: 'Europe/Lisbon',
    venueId: '',
    description: '',
    imageUrl: '',
    imageAction: 'keep',
    artists: '',
    offers: [],
    publish: false,
  };
  const saved = apiOrigin()
    ? await callPrivate<ManagedParty>('save-party', { caller: actor, party })
    : await commitPartySave(party, await currentAccounts(), actor);
  redirect(`/admin/events/${saved.id}?part=details`);
}

export async function deleteEventAction(eventId: string): Promise<'tickets' | 'failed'> {
  const actor = await adminActor();
  if (!actor) {
    redirect('/account/sign-in');
  }
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(eventId)) {
    return 'failed';
  }
  try {
    if (apiOrigin()) {
      await callPrivate('delete-party', { caller: actor, id: eventId });
    } else {
      await commitDeleteParty(actor, eventId, await currentAccounts());
    }
  } catch (error) {
    return error instanceof Error && error.message === 'event has tickets' ? 'tickets' : 'failed';
  }
  redirect('/events');
}

export async function setEventPublicationAction(eventId: string, publication: PartyPublication): Promise<'saved' | 'failed'> {
  const actor = await adminActor();
  if (!actor) {
    redirect('/account/sign-in');
  }
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(eventId)) {
    return 'failed';
  }
  switch (publication) {
    case 'draft':
    case 'published':
      break;
    default: {
      const unexpected: never = publication;
      return unexpected;
    }
  }
  try {
    if (apiOrigin()) {
      await callPrivate(publication === 'published' ? 'publish-party' : 'unpublish-party', { caller: actor, id: eventId });
    } else {
      await commitPartyPublication(eventId, publication, await currentAccounts(), actor);
    }
    return 'saved';
  } catch {
    return 'failed';
  }
}

export async function savePartyAction(formData: FormData): Promise<PartyFormResult> {
  for (const key of formData.keys()) {
    if (blockedFields.has(key)) {
      return { notice: 'invalid' };
    }
  }
  const actor = await adminActor();
  if (!actor) {
    return { notice: 'denied' };
  }
  const id = field(formData, 'id');
  try {
    const image = await imagePayload(formData);
    const guestLists = guestListRows(formData);
    const party = {
      ...(id === '' ? {} : { id }),
      title: field(formData, 'title'),
      dateStart: field(formData, 'dateStart'),
      dateEnd: field(formData, 'dateEnd'),
      timezone: field(formData, 'timezone'),
      venueId: field(formData, 'venueId'),
      description: field(formData, 'description'),
      imageUrl: field(formData, 'imageUrl'),
      imageAction: image.imageAction,
      ...(image.imageBase64 ? { imageBase64: image.imageBase64 } : {}),
      artists: field(formData, 'artists'),
      ...(typeof formData.get('headliners') === 'string' ? { headliners: field(formData, 'headliners') } : {}),
      offers: offerRows(formData),
      ...(guestLists ? { guestLists } : {}),
      publish: field(formData, 'intent') === 'publish',
      unpublish: field(formData, 'intent') === 'unpublish',
    };
    const saved = apiOrigin()
      ? await callPrivate<ManagedParty>('save-party', {
          caller: actor,
          party,
        })
      : await commitPartySave(
          {
            ...party,
            ...(image.imageBase64 ? { imageBytes: new Uint8Array(Buffer.from(image.imageBase64, 'base64')) } : {}),
          },
          await currentAccounts(),
          actor,
        );
    return { notice: 'saved', id: saved.id };
  } catch {
    return { notice: 'invalid' };
  }
}
