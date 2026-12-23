import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  buildScene,
  containsCardNumber,
  dateWindow,
  decideAccess,
  emptyBookingsDesk,
  europeCode,
  goabasePage,
  mergeImported,
  parseBookingsDesk,
  parseStoredSceneParty,
  sceneFromCatalog,
  sceneFromGoabase,
  tourAvailabilities,
  tourPrecisions,
  type BookingsDesk,
  type CatalogPartySource,
  type OursNote,
  type PitchStatus,
  type Role,
  type SceneContact,
  type SceneParty,
  type StoredSceneParty,
  type Tour,
} from 'tropical-nomads-shared';
import { readPartyCatalog } from './catalog.ts';
import { usingDatabase } from './database.ts';
import { operationalDirectory } from './operational.ts';
import { readCatalog, publishedEventsFrom, type PublishedEvent } from './published.ts';
import { queueDatabase, readStoredBookings, readStoredCatalog, replaceStoredBookings } from './sql-store.ts';

export interface BookingsCaller {
  role: Role;
  actorId: string;
}

export interface BookingsScene {
  desk: BookingsDesk;
  parties: SceneParty[];
  outsideEurope?: SceneParty[];
}

export interface FriendInput {
  id?: string;
  title: string;
  startsOn: string;
  endsOn: string;
  city: string;
  country: string;
  isoCountry: string;
  organizer?: string;
  sourceUrl?: string;
  contactName?: string;
  email?: string;
  instagram?: string;
  note?: string;
}

export interface TourInput {
  id?: string;
  artistId: string;
  startsOn: string;
  endsOn: string;
  precision: string;
  availability: string;
  note?: string;
}

export interface ContactInput {
  contactName?: string;
  email?: string;
  instagram?: string;
  note?: string;
}

export interface NoteInput extends ContactInput {
  catalogPartyId: string;
}

export interface ImportCounts {
  desk: BookingsDesk;
  added: number;
  updated: number;
}

const changed = 'bookings was changed';
const rejected = 'bookings was not saved';
const denied = 'bookings is not allowed';
const goabaseLimit = 200;
const goabasePages = 40;

export type GoabasePageFetch = (url: string) => Promise<unknown>;

function assertAdmin(caller: BookingsCaller): void {
  const decision = decideAccess({ action: 'manage-bookings', role: caller.role, actorId: caller.actorId });
  if (decision.effect !== 'allow') {
    throw new Error(denied);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function newId(prefix: 'friend' | 'tour' | 'pitch'): string {
  return `${prefix}-${randomBytes(8).toString('hex')}`;
}

function fileOf(root: string): string {
  return join(root, 'bookings.json');
}

function deskFromFile(value: unknown): BookingsDesk {
  if (!isRecord(value) || value.schemaVersion !== 1) {
    throw new Error(rejected);
  }
  const parsed = parseBookingsDesk({
    version: value.version,
    parties: value.parties,
    notes: value.notes,
    tours: value.tours,
    pitches: value.pitches,
  });
  if (!parsed.ok || containsCardNumber(parsed.value)) {
    throw new Error(rejected);
  }
  return parsed.value;
}

function readJson(root: string): BookingsDesk {
  try {
    return deskFromFile(JSON.parse(readFileSync(fileOf(root), 'utf8')));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return emptyBookingsDesk();
    }
    throw error;
  }
}

function writeJson(root: string, desk: BookingsDesk): void {
  const path = fileOf(root);
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify({ schemaVersion: 1, ...desk }, null, 2)}\n`, 'utf8');
  renameSync(temporary, path);
}

async function readDesk(root?: string): Promise<BookingsDesk> {
  if (usingDatabase(root)) {
    const document = await readStoredBookings();
    if (document === undefined) {
      return emptyBookingsDesk();
    }
    const parsed = parseBookingsDesk(document);
    if (!parsed.ok || containsCardNumber(parsed.value)) {
      throw new Error(rejected);
    }
    return parsed.value;
  }
  return readJson(root ?? operationalDirectory());
}

async function writeDesk(desk: BookingsDesk, expectedVersion: number, root?: string): Promise<void> {
  if (containsCardNumber(desk)) {
    throw new Error(rejected);
  }
  if (usingDatabase(root)) {
    const saved = await replaceStoredBookings(desk, desk.version, expectedVersion);
    if (!saved) {
      throw new Error(changed);
    }
    return;
  }
  writeJson(root ?? operationalDirectory(), desk);
}

let jsonTail: Promise<void> = Promise.resolve();

function queueJson<T>(work: () => Promise<T>): Promise<T> {
  const run = jsonTail.then(work, work);
  jsonTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function queue<T>(root: string | undefined, work: () => Promise<T>): Promise<T> {
  return usingDatabase(root) ? queueDatabase(work) : queueJson(work);
}

async function updateDesk(caller: BookingsCaller, expectedVersion: number | undefined, change: (desk: BookingsDesk) => BookingsDesk, root?: string): Promise<BookingsDesk> {
  assertAdmin(caller);
  if (expectedVersion !== undefined && (!Number.isInteger(expectedVersion) || expectedVersion < 1)) {
    throw new Error(rejected);
  }
  return queue(root, async () => {
    const current = await readDesk(root);
    if (expectedVersion !== undefined && current.version !== expectedVersion) {
      throw new Error(changed);
    }
    const next = parseBookingsDesk({ ...change(current), version: current.version + 1 });
    if (!next.ok) {
      throw new Error(rejected);
    }
    await writeDesk(next.value, current.version, root);
    return next.value;
  });
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function httpsUrl(value: unknown): string | undefined {
  const raw = text(value);
  if (raw === '') {
    return undefined;
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') {
      throw new Error(rejected);
    }
    return url.toString().slice(0, 300);
  } catch (error) {
    if (error instanceof Error && error.message === rejected) {
      throw error;
    }
    throw new Error(rejected);
  }
}

function contactFrom(input: ContactInput): SceneContact | undefined {
  const contact: SceneContact = {};
  const name = text(input.contactName);
  const email = text(input.email);
  const instagram = text(input.instagram);
  const note = text(input.note);
  if (name) {
    contact.name = name;
  }
  if (email) {
    contact.email = email;
  }
  if (instagram) {
    contact.instagram = instagram;
  }
  if (note) {
    contact.note = note;
  }
  return contact.name || contact.email || contact.instagram || contact.note ? contact : undefined;
}

function lineupNames(event: PublishedEvent): string[] {
  const names: string[] = [];
  const push = (value: unknown) => {
    if (typeof value === 'string' && value.trim() !== '') {
      names.push(value.trim());
    }
  };
  if (Array.isArray(event.stages)) {
    for (const stage of event.stages) {
      if (!isRecord(stage) || !Array.isArray(stage.artists)) {
        continue;
      }
      for (const artist of stage.artists) {
        push(isRecord(artist) ? artist.name : artist);
      }
    }
  }
  for (const name of event.cardArtists ?? []) {
    push(name);
  }
  for (const name of event.headliners ?? []) {
    push(name);
  }
  return [...new Set(names)];
}

function partnerMap(value: unknown): Map<string, { name: string; instagram: string }> {
  const partners = new Map<string, { name: string; instagram: string }>();
  if (!isRecord(value) || !Array.isArray(value.partners)) {
    return partners;
  }
  for (const partner of value.partners) {
    if (!isRecord(partner) || typeof partner.id !== 'string') {
      continue;
    }
    partners.set(partner.id, {
      name: typeof partner.name === 'string' ? partner.name : '',
      instagram: typeof partner.instagram === 'string' ? partner.instagram : '',
    });
  }
  return partners;
}

export function catalogSourcesFrom(events: readonly PublishedEvent[], partnersValue: unknown): CatalogPartySource[] {
  const partners = partnerMap(partnersValue);
  const sources: CatalogPartySource[] = [];
  for (const event of events) {
    if (!isRecord(event.venue) || typeof event.venue.city !== 'string' || typeof event.venue.country !== 'string') {
      continue;
    }
    const partnerId = event.partnerIds?.find((id) => partners.has(id));
    const partner = partnerId ? partners.get(partnerId) : undefined;
    sources.push({
      id: event.id,
      title: event.title,
      dateStart: event.dateStart,
      ...(event.dateEnd ? { dateEnd: event.dateEnd } : {}),
      city: event.venue.city,
      country: event.venue.country,
      isoCountry: typeof event.venue.isoCountry === 'string' ? event.venue.isoCountry : '',
      ...(event.organizer ? { organizer: event.organizer } : {}),
      ...(event.links?.goabase ? { goabaseUrl: event.links.goabase } : {}),
      ...(partner?.name ? { partnerName: partner.name } : {}),
      ...(partner?.instagram ? { partnerInstagram: partner.instagram } : {}),
      lineupNames: lineupNames(event),
    });
  }
  return sources;
}

async function catalogSources(root?: string): Promise<CatalogPartySource[]> {
  if (usingDatabase(root)) {
    const [events, partners] = await Promise.all([readStoredCatalog('events'), readStoredCatalog('partners')]);
    return catalogSourcesFrom(publishedEventsFrom(events).events, partners);
  }
  return catalogSourcesFrom(readPartyCatalog().events, readCatalog('partners'));
}

export async function readBookingsScene(caller: BookingsCaller, root?: string): Promise<BookingsScene> {
  assertAdmin(caller);
  const [desk, sources] = await Promise.all([readDesk(root), catalogSources(root)]);
  const outsideEurope = sources.flatMap((source) => {
    if (europeCode(source.isoCountry, source.country)) return [];
    const party = sceneFromCatalog(source, undefined, 'worldwide');
    return party ? [party] : [];
  });
  return { desk, parties: buildScene(sources, desk), outsideEurope };
}

export async function saveFriendParty(caller: BookingsCaller, version: number, input: FriendInput, root?: string): Promise<{ party: StoredSceneParty; desk: BookingsDesk }> {
  const contact = contactFrom(input);
  let savedId = input.id?.trim() || '';
  const desk = await updateDesk(caller, version, (current) => {
    const id = savedId || newId('friend');
    savedId = id;
    const existing = current.parties.find((party) => party.id === id);
    if (input.id && (!existing || existing.relationship !== 'friend')) {
      throw new Error(rejected);
    }
    const sourceUrl = httpsUrl(input.sourceUrl);
    const parsed = parseStoredSceneParty({
      id,
      relationship: 'friend',
      title: input.title,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      city: input.city,
      country: input.country,
      isoCountry: input.isoCountry,
      ...(text(input.organizer) ? { organizer: text(input.organizer) } : {}),
      ...(sourceUrl ? { sourceUrl } : {}),
      ...(contact ? { contact } : {}),
    });
    if (!parsed.ok) {
      throw new Error(rejected);
    }
    const parties = existing ? current.parties.map((party) => (party.id === id ? parsed.value : party)) : [...current.parties, parsed.value];
    return { ...current, parties };
  }, root);
  const party = desk.parties.find((item) => item.id === savedId);
  if (!party) {
    throw new Error(rejected);
  }
  return { party, desk };
}

export async function saveOursNote(caller: BookingsCaller, version: number, input: NoteInput, root?: string): Promise<BookingsDesk> {
  assertAdmin(caller);
  const sources = await catalogSources(root);
  if (!sources.some((source) => source.id === input.catalogPartyId.trim())) {
    throw new Error(rejected);
  }
  const contact = contactFrom(input);
  const note = text(input.note);
  return updateDesk(caller, version, (desk) => {
    const notes = desk.notes.filter((item) => item.catalogPartyId !== input.catalogPartyId.trim());
    if (!contact && !note) {
      return { ...desk, notes };
    }
    const next: OursNote = { catalogPartyId: input.catalogPartyId.trim(), ...(contact ? { contact } : {}), ...(note ? { note } : {}) };
    return { ...desk, notes: [...notes, next] };
  }, root);
}

export async function saveImportedContact(caller: BookingsCaller, version: number, id: string, input: ContactInput, root?: string): Promise<BookingsDesk> {
  const contact = contactFrom(input);
  return updateDesk(caller, version, (desk) => {
    const existing = desk.parties.find((party) => party.id === id && party.relationship === 'imported');
    if (!existing) {
      throw new Error(rejected);
    }
    const parsed = parseStoredSceneParty({ ...existing, ...(contact ? { contact } : {}) });
    if (!parsed.ok) {
      throw new Error(rejected);
    }
    const next = contact ? parsed.value : { ...parsed.value };
    if (!contact) {
      delete next.contact;
    }
    if (!parseStoredSceneParty(next).ok) {
      throw new Error(rejected);
    }
    return { ...desk, parties: desk.parties.map((party) => (party.id === id ? next : party)) };
  }, root);
}

export async function saveTour(caller: BookingsCaller, version: number, input: TourInput, root?: string): Promise<Tour & { desk: BookingsDesk }> {
  const precision = tourPrecisions.find((item) => item === input.precision);
  const availability = tourAvailabilities.find((item) => item === input.availability);
  if (!precision || !availability) {
    throw new Error(rejected);
  }
  let savedId = input.id?.trim() || '';
  const desk = await updateDesk(caller, version, (current) => {
    const id = savedId || newId('tour');
    savedId = id;
    const existing = current.tours.find((tour) => tour.id === id);
    if (input.id && !existing) {
      throw new Error(rejected);
    }
    const tour: Tour = {
      id,
      artistId: existing?.artistId ?? input.artistId.trim(),
      startsOn: input.startsOn.trim(),
      endsOn: input.endsOn.trim(),
      precision,
      availability,
      region: 'europe',
      ...(text(input.note) ? { note: text(input.note) } : {}),
    };
    const tours = existing ? current.tours.map((item) => (item.id === id ? tour : item)) : [...current.tours, tour];
    return { ...current, tours };
  }, root);
  const tour = desk.tours.find((item) => item.id === savedId);
  if (!tour) {
    throw new Error(rejected);
  }
  return { ...tour, desk };
}

export async function deleteTour(caller: BookingsCaller, version: number, id: string, root?: string): Promise<BookingsDesk> {
  const tourId = id.trim();
  if (!tourId) {
    throw new Error(rejected);
  }
  return updateDesk(caller, version, (desk) => {
    if (!desk.tours.some((tour) => tour.id === tourId)) {
      throw new Error(rejected);
    }
    return {
      ...desk,
      tours: desk.tours.filter((tour) => tour.id !== tourId),
      pitches: desk.pitches.filter((pitch) => pitch.tourId !== tourId),
    };
  }, root);
}

export async function setPitch(
  caller: BookingsCaller,
  version: number,
  tourId: string,
  scenePartyId: string,
  status: string,
  root?: string,
): Promise<BookingsDesk> {
  const nextStatus = (['talking', 'booked', 'passed'] as const).find((item) => item === status);
  const clear = status === 'open';
  if (!nextStatus && !clear) {
    throw new Error(rejected);
  }
  const scene = await readBookingsScene(caller, root);
  if (!scene.desk.tours.some((tour) => tour.id === tourId) || !scene.parties.some((party) => party.id === scenePartyId)) {
    throw new Error(rejected);
  }
  return updateDesk(caller, version, (desk) => {
    const current = desk.pitches.find((pitch) => pitch.tourId === tourId && pitch.scenePartyId === scenePartyId);
    if (clear) {
      return current ? { ...desk, pitches: desk.pitches.filter((pitch) => pitch.id !== current.id) } : desk;
    }
    if (!nextStatus) {
      throw new Error(rejected);
    }
    const pitch = {
      id: current?.id ?? newId('pitch'),
      tourId,
      scenePartyId,
      status: nextStatus satisfies PitchStatus,
      ...(current?.note ? { note: current.note } : {}),
    };
    const pitches = current
      ? desk.pitches.map((item) => (item.id === current.id ? pitch : item))
      : [...desk.pitches, pitch];
    return { ...desk, pitches };
  }, root);
}

export async function savePitchNote(
  caller: BookingsCaller,
  version: number,
  tourId: string,
  scenePartyId: string,
  note: string,
  root?: string,
): Promise<BookingsDesk> {
  const scene = await readBookingsScene(caller, root);
  if (!scene.desk.tours.some((tour) => tour.id === tourId) || !scene.parties.some((party) => party.id === scenePartyId)) {
    throw new Error(rejected);
  }
  const text = note.trim().replace(/\r\n/g, '\n');
  if (text.length > 500 || /[\u0000-\u0008\u000b-\u001f]/.test(text)) {
    throw new Error(rejected);
  }
  return updateDesk(caller, version, (desk) => {
    const current = desk.pitches.find((pitch) => pitch.tourId === tourId && pitch.scenePartyId === scenePartyId);
    if (!current && text === '') {
      return desk;
    }
    const pitch = {
      id: current?.id ?? newId('pitch'),
      tourId,
      scenePartyId,
      status: current?.status ?? ('talking' satisfies PitchStatus),
      ...(text ? { note: text } : {}),
    };
    const pitches = current
      ? desk.pitches.map((item) => (item.id === current.id ? pitch : item))
      : [...desk.pitches, pitch];
    return { ...desk, pitches };
  }, root);
}

function listedStart(item: unknown): string | undefined {
  if (!isRecord(item) || typeof item.dateStart !== 'string') {
    return undefined;
  }
  const day = item.dateStart.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
}

export async function collectGoabase(from: string, to: string, fetchPage: GoabasePageFetch): Promise<StoredSceneParty[]> {
  const window = dateWindow(from, to);
  if (!window) {
    throw new Error(rejected);
  }
  const found = new Map<string, StoredSceneParty>();
  let offset = 0;
  for (let page = 0; page < goabasePages; page += 1) {
    const list = goabasePage(await fetchPage(`https://www.goabase.net/api/party/json/?limit=${goabaseLimit}&offset=${offset}`));
    if (list.length === 0) {
      break;
    }
    let earliest: string | undefined;
    for (const item of list) {
      const start = listedStart(item);
      if (start && (earliest === undefined || start < earliest)) {
        earliest = start;
      }
      const party = sceneFromGoabase(item);
      if (!party || party.endsOn < window.from || party.startsOn > window.to) {
        continue;
      }
      found.set(party.id, party);
    }
    if (list.length < goabaseLimit || (earliest !== undefined && earliest > window.to)) {
      break;
    }
    offset += list.length;
  }
  return [...found.values()];
}

async function fetchGoabasePage(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'tropical-nomads-bookings' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(rejected);
  }
  return response.json() as Promise<unknown>;
}

export async function importGoabaseWindow(
  caller: BookingsCaller,
  version: number,
  from: string,
  to: string,
  root?: string,
  fetchPage: GoabasePageFetch = fetchGoabasePage,
): Promise<ImportCounts> {
  const incoming = await collectGoabase(from, to, fetchPage);
  let added = 0;
  let updated = 0;
  const desk = await updateDesk(caller, version, (current) => {
    const merged = mergeImported(current.parties, incoming);
    added = merged.added;
    updated = merged.updated;
    return { ...current, parties: merged.parties };
  }, root);
  return { desk, added, updated };
}
