'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { readStaff } from './staff';
import {
  approveContactLead,
  deleteTour,
  fillImportedContacts,
  importGoabaseWindow,
  readBookingsScene,
  rejectContactLead,
  saveContactLeads,
  saveFriendParty,
  saveImportedContact,
  saveOursNote,
  savePitchNote,
  saveTour,
  setPitch,
  type BookingsScene,
  type ContactFillCounts,
} from 'tropical-nomads-api/bookings';
import { listBookingMail, sendBookingMail, type BookingMailSend } from 'tropical-nomads-api/booking-mail';
import { pitchStatuses, tourAvailabilities, tourPrecisions, worldCountries } from 'tropical-nomads-shared';
import { adminActor } from '@web/admin/actions';
import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';
import { loadArtistProfiles } from '@web/artists/load';
import { tourFormDate } from './bookings-format';
import { importedPartyPath } from './bookings-party-details';
import { huntPartyContact, partiesNeedingHunt } from './booking-contact-hunt';
import { contactHuntConfigured, searchContactPages } from './contact-hunt-grok';
import { mutationFailure, type MutationReply } from './mutation-reply';

const intents = ['save-friend', 'save-note', 'save-imported-contact', 'save-tour', 'delete-tour', 'set-pitch', 'save-pitch-note', 'import-goabase', 'approve-contact-lead', 'reject-contact-lead'] as const;
type Intent = (typeof intents)[number];

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function one<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return allowed.find((item) => item === value);
}

function countryName(iso: string): string {
  const found = worldCountries.find(([code]) => code === iso);
  if (!found) {
    throw new Error('bookings was not saved');
  }
  return found[1];
}

function safePath(value: string, fallback: string): string {
  if (value.startsWith('/bookings') && !value.includes('//') && !value.includes('\\') && !value.includes('://')) {
    return value;
  }
  return fallback;
}

function withNotice(path: string, notice: string, extra?: Record<string, string>): string {
  const [base, query] = path.split('?');
  const params = new URLSearchParams(query ?? '');
  params.set('notice', notice);
  for (const [key, item] of Object.entries(extra ?? {})) {
    params.set(key, item);
  }
  return `${base}?${params.toString()}`;
}

function isRedirect(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'digest' in error && String((error as { digest?: unknown }).digest).includes('NEXT_REDIRECT');
}

async function actor() {
  const current = await adminActor();
  if (!current) {
    throw new Error('bookings is not allowed');
  }
  return current;
}

export async function requireBookingsAdmin(): Promise<void> {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
}

export async function fillImportedContactsAction(version: number, afterId = ''): Promise<ContactFillCounts> {
  const current = await actor();
  if (apiOrigin()) {
    return callPrivate<ContactFillCounts>('fill-imported-contacts', { caller: current, version, afterId });
  }
  return fillImportedContacts(current, version, undefined, undefined, undefined, afterId);
}

export async function huntImportedContactsAction(version: number, afterId = ''): Promise<{ version: number; found: number; remaining: number; lastId: string; configured: boolean }> {
  const current = await actor();
  const scene = apiOrigin()
    ? await callPrivate<BookingsScene>('read-bookings', { caller: current })
    : await readBookingsScene(current);
  if (scene.desk.version !== version) {
    throw new Error('bookings was changed');
  }
  const waiting = partiesNeedingHunt(scene.parties, scene.desk.contactLeads ?? [])
    .filter((party) => party.id > afterId)
    .sort((left, right) => left.id.localeCompare(right.id));
  if (!contactHuntConfigured()) {
    return { version, found: 0, remaining: waiting.length, lastId: afterId, configured: false };
  }
  const pending = waiting.slice(0, 3);
  const leads = [];
  for (const party of pending) {
    const lead = await huntPartyContact(party, searchContactPages);
    if (lead) {
      leads.push(lead);
    }
  }
  const desk = leads.length === 0
    ? scene.desk
    : apiOrigin()
      ? await callPrivate<{ version: number }>('save-contact-leads', { caller: current, version, leads })
      : await saveContactLeads(current, version, leads);
  const lastId = pending.at(-1)?.id ?? afterId;
  return {
    version: desk.version,
    found: leads.length,
    remaining: waiting.length - pending.length,
    lastId,
    configured: true,
  };
}

export async function loadBookingsScene(): Promise<BookingsScene | undefined> {
  const current = await adminActor();
  if (!current) {
    return undefined;
  }
  if (apiOrigin()) {
    return callPrivate<BookingsScene>('read-bookings', { caller: current });
  }
  return readBookingsScene(current);
}

export async function loadBookingMail(): Promise<BookingMailSend[]> {
  const current = await adminActor();
  if (!current) {
    return [];
  }
  if (apiOrigin()) {
    return callPrivate<BookingMailSend[]>('list-booking-mail', { caller: current });
  }
  return listBookingMail(current.actorId);
}

export async function sendBookingMailAction(input: {
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  partyId?: string;
  tourId?: string;
  artistId?: string;
}): Promise<{ ok: true; offerStatusFailed?: true } | { ok: false; error: string }> {
  try {
    const current = await actor();
    if (apiOrigin()) {
      await callPrivate('send-booking-mail', { caller: current, ...input });
    } else {
      await sendBookingMail(current.actorId, { caller: current, ...input });
    }
    if (input.tourId && input.partyId) {
      try {
        await markOfferTalking(current, input.tourId, input.partyId);
      } catch {
        refresh();
        return { ok: true, offerStatusFailed: true };
      }
    }
    refresh();
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'mail was not sent';
    return { ok: false, error: message };
  }
}

async function markOfferTalking(current: { role: 'admin'; actorId: string }, tourId: string, partyId: string): Promise<void> {
  const scene = apiOrigin()
    ? await callPrivate<BookingsScene>('read-bookings', { caller: current })
    : await readBookingsScene(current);
  const pitch = scene.desk.pitches.find((item) => item.tourId === tourId && item.scenePartyId === partyId);
  if (pitch) {
    return;
  }
  if (apiOrigin()) {
    await callPrivate('set-pitch', {
      caller: current,
      version: scene.desk.version,
      tourId,
      scenePartyId: partyId,
      status: 'talking',
    });
    return;
  }
  await setPitch(current, scene.desk.version, tourId, partyId, 'talking');
}

export async function bookingsFormAction(formData: FormData): Promise<void> {
  await runBookingsForm(formData, false);
}

export async function bookingsInlineAction(formData: FormData): Promise<MutationReply> {
  return runBookingsForm(formData, true);
}

async function runBookingsForm(formData: FormData, inline: boolean): Promise<MutationReply> {
  const intent = one(field(formData, 'intent'), intents);
  const version = Number(field(formData, 'version'));
  const fallback = safePath(field(formData, 'returnTo'), '/bookings');
  let next = fallback;
  try {
    const current = await actor();
    if (!intent || !Number.isInteger(version)) {
      throw new Error('bookings was not saved');
    }
    next = await run(intent, current, version, formData, fallback);
  } catch (error) {
    if (isRedirect(error)) {
      throw error;
    }
    if (inline) return { error: mutationFailure(error, 'bookings') };
    const message = error instanceof Error ? error.message : '';
    next = withNotice(fallback, message.includes('changed') ? 'conflict' : 'invalid');
  }
  if (inline) return { path: next };
  refresh();
  redirect(next);
}

async function run(
  intent: Intent,
  current: { role: 'admin'; actorId: string },
  version: number,
  formData: FormData,
  fallback: string,
): Promise<string> {
  switch (intent) {
    case 'save-friend': {
      const iso = field(formData, 'isoCountry').toUpperCase();
      const input = {
        ...(field(formData, 'id') ? { id: field(formData, 'id') } : {}),
        title: field(formData, 'title'),
        startsOn: field(formData, 'startsOn'),
        endsOn: field(formData, 'endsOn'),
        city: field(formData, 'city'),
        country: countryName(iso),
        isoCountry: iso,
        ...(field(formData, 'organizer') ? { organizer: field(formData, 'organizer') } : {}),
        ...(field(formData, 'sourceUrl') ? { sourceUrl: field(formData, 'sourceUrl') } : {}),
        ...(field(formData, 'contactName') ? { contactName: field(formData, 'contactName') } : {}),
        ...(field(formData, 'email') ? { email: field(formData, 'email') } : {}),
        ...(field(formData, 'instagram') ? { instagram: field(formData, 'instagram') } : {}),
        ...(field(formData, 'note') ? { note: field(formData, 'note') } : {}),
      };
      const saved = apiOrigin()
        ? await callPrivate<{ party: { id: string } }>('save-friend-party', { caller: current, version, party: input })
        : await saveFriendParty(current, version, input);
      return withNotice(`/bookings/parties/${saved.party.id}`, 'saved');
    }
    case 'save-note': {
      const input = {
        catalogPartyId: field(formData, 'catalogPartyId'),
        ...(field(formData, 'contactName') ? { contactName: field(formData, 'contactName') } : {}),
        ...(field(formData, 'email') ? { email: field(formData, 'email') } : {}),
        ...(field(formData, 'instagram') ? { instagram: field(formData, 'instagram') } : {}),
        ...(field(formData, 'note') ? { note: field(formData, 'note') } : {}),
      };
      if (apiOrigin()) {
        await callPrivate('save-ours-note', { caller: current, version, note: input });
      } else {
        await saveOursNote(current, version, input);
      }
      return withNotice(fallback, 'saved');
    }
    case 'save-imported-contact': {
      const id = field(formData, 'id');
      const input = {
        ...(field(formData, 'contactName') ? { contactName: field(formData, 'contactName') } : {}),
        ...(field(formData, 'email') ? { email: field(formData, 'email') } : {}),
        ...(field(formData, 'instagram') ? { instagram: field(formData, 'instagram') } : {}),
        ...(formData.has('website') ? { website: field(formData, 'website') } : {}),
        ...(field(formData, 'note') ? { note: field(formData, 'note') } : {}),
      };
      if (apiOrigin()) {
        await callPrivate('save-imported-contact', { caller: current, version, id, note: input });
      } else {
        await saveImportedContact(current, version, id, input);
      }
      return withNotice(importedPartyPath(id), 'saved');
    }
    case 'save-tour': {
      const precision = one(field(formData, 'precision'), tourPrecisions);
      const availability = one(field(formData, 'availability'), tourAvailabilities);
      if (!precision || !availability) {
        throw new Error('bookings was not saved');
      }
      const id = field(formData, 'id');
      const artistId = field(formData, 'artistId');
      if (!id && !(await loadArtistProfiles()).some((artist) => artist.id === artistId)) {
        throw new Error('bookings was not saved');
      }
      const input = {
        ...(field(formData, 'id') ? { id: field(formData, 'id') } : {}),
        artistId,
        startsOn: tourFormDate(field(formData, 'startsOn'), precision, 'start'),
        endsOn: tourFormDate(field(formData, 'endsOn'), precision, 'end'),
        precision,
        availability,
        ...(field(formData, 'note') ? { note: field(formData, 'note') } : {}),
      };
      const saved = apiOrigin()
        ? await callPrivate<{ id: string }>('save-tour', { caller: current, version, tour: input })
        : await saveTour(current, version, input);
      return withNotice(`/bookings/tours/${saved.id}`, 'saved');
    }
    case 'delete-tour': {
      const id = field(formData, 'id');
      if (!id) {
        throw new Error('bookings was not saved');
      }
      if (apiOrigin()) {
        await callPrivate('delete-tour', { caller: current, version, id });
      } else {
        await deleteTour(current, version, id);
      }
      return withNotice('/bookings/tours', 'deleted');
    }
    case 'set-pitch': {
      const requested = field(formData, 'status');
      const status = requested === 'open' ? 'open' : one(requested, pitchStatuses);
      if (!status) {
        throw new Error('bookings was not saved');
      }
      if (apiOrigin()) {
        await callPrivate('set-pitch', {
          caller: current,
          version,
          tourId: field(formData, 'tourId'),
          scenePartyId: field(formData, 'scenePartyId'),
          status,
        });
      } else {
        await setPitch(current, version, field(formData, 'tourId'), field(formData, 'scenePartyId'), status);
      }
      return fallback;
    }
    case 'save-pitch-note': {
      if (apiOrigin()) {
        await callPrivate('save-pitch-note', {
          caller: current,
          version,
          tourId: field(formData, 'tourId'),
          scenePartyId: field(formData, 'scenePartyId'),
          note: field(formData, 'note'),
        });
      } else {
        await savePitchNote(current, version, field(formData, 'tourId'), field(formData, 'scenePartyId'), field(formData, 'note'));
      }
      return withNotice(fallback, 'saved');
    }
    case 'import-goabase': {
      const from = field(formData, 'from');
      const to = field(formData, 'to');
      const saved = apiOrigin()
        ? await callPrivate<{ added: number; updated: number }>('import-goabase', { caller: current, version, from, to })
        : await importGoabaseWindow(current, version, from, to);
      return withNotice('/bookings/parties', 'imported', { added: String(saved.added), updated: String(saved.updated), year: from.slice(0, 4) });
    }
    case 'approve-contact-lead': {
      const id = field(formData, 'id');
      if (apiOrigin()) {
        await callPrivate('approve-contact-lead', { caller: current, version, id });
      } else {
        await approveContactLead(current, version, id);
      }
      return withNotice(fallback, 'saved');
    }
    case 'reject-contact-lead': {
      const id = field(formData, 'id');
      if (apiOrigin()) {
        await callPrivate('reject-contact-lead', { caller: current, version, id });
      } else {
        await rejectContactLead(current, version, id);
      }
      return withNotice(fallback, 'saved');
    }
    default: {
      const unexpected: never = intent;
      throw new Error(`bookings was not saved: ${String(unexpected)}`);
    }
  }
}
