import { httpsProfileUrl, soundCloudPlayerUrl } from '../events/artist-profile.ts';
import {
  fail,
  finish,
  isRecord,
  optionalString,
  readRecord,
  rejectSensitive,
  rejectUnknown,
  requireFinite,
  requireString,
  type ParseResult,
} from './result.ts';
import { parseEnum, partyTypes, requireRef, type PartyType, type SchemaRefs } from './values.ts';

export const partyFields = [
  'id',
  'title',
  'type',
  'dateStart',
  'dateEnd',
  'timezone',
  'durationHours',
  'venue',
  'lineupRaw',
  'stages',
  'cardArtists',
  'headliners',
  'partnerIds',
  'timetableFestivalId',
  'media',
  'description',
  'organizer',
  'images',
  'links',
  'source',
  'offers',
] as const;

export interface Venue {
  id: string;
  name?: string;
  city?: string;
  country?: string;
  isoCountry?: string;
  address?: string;
  geo?: { lat: number; lon: number };
  mapUrl?: string;
}

export interface StageArtist {
  name: string;
  country?: string;
  isoCountry?: string;
  countryFlag?: string;
  startsAt?: string;
  genres?: readonly string[];
  agencies?: readonly string[];
  labels?: readonly string[];
  stage?: string;
}

export interface Stage {
  name: string;
  genres: readonly string[];
  artists: readonly StageArtist[];
}

export const listingStatuses = ['missing', 'draft', 'listed', 'not_needed'] as const;
export type ListingStatus = (typeof listingStatuses)[number];

export interface PartyListing {
  name: string;
  url?: string;
  status: ListingStatus;
}

export interface PartyLinks {
  goabase: string;
  eventbrite?: string;
  tickets?: string;
  instagram?: readonly string[];
  instagramPost?: string;
  residentAdvisor?: string;
  facebook?: string;
  listings?: readonly PartyListing[];
  listingStatus?: {
    goabase?: ListingStatus;
    residentAdvisor?: ListingStatus;
    eventbrite?: ListingStatus;
    facebook?: ListingStatus;
  };
}

export interface PartyOffer {
  name: string;
  amount: number;
  currency?: string;
  capacity?: number;
  ticket?: string;
  endsAt?: string;
}

export interface Party {
  id: string;
  title: string;
  type?: PartyType;
  dateStart: string;
  dateEnd?: string;
  timezone?: string;
  durationHours?: number;
  venue: Venue;
  lineupRaw?: string;
  stages?: readonly Stage[];
  cardArtists?: readonly string[];
  headliners?: readonly string[];
  partnerIds?: readonly string[];
  timetableFestivalId?: string;
  media?: { photos?: readonly { url: string; label?: string }[]; videos?: readonly { url: string; label?: string }[]; sets?: readonly { url: string; label?: string }[] };
  description?: string;
  organizer?: string;
  images?: { bannerLocal?: string; small?: string; medium?: string; large?: string; full?: string };
  links: PartyLinks;
  source?: { provider: 'goabase'; id: number; url: string };
  offers?: readonly PartyOffer[];
}

export const artistActs = ['dj', 'live'] as const;
export type ArtistAct = (typeof artistActs)[number];

export const artistTiers = ['founder', 'roster'] as const;
export type ArtistTier = (typeof artistTiers)[number];

export interface ArtistLinkSet {
  facebook?: string;
  mixcloud?: string;
  youtube?: string;
  spotify?: string;
  beatport?: string;
  bandcamp?: string;
  tiktok?: string;
  pressKit?: string;
}

export interface ArtistContentLink {
  label: string;
  href: string;
  releasedAt?: string;
  badge?: string;
}

export interface Artist extends StageArtist {
  id: string;
  bio?: string;
  bioPt?: string;
  soundcloud?: string;
  instagram?: string;
  website?: string;
  photo?: string;
  role?: string;
  base?: string;
  act?: ArtistAct;
  tier?: ArtistTier;
  links?: ArtistLinkSet;
  sets?: ArtistContentLink[];
  releases?: ArtistContentLink[];
  projects?: ArtistContentLink[];
}

export interface Partner {
  id: string;
  name: string;
  city: string;
  handle: string;
  instagram: string;
}

export interface Affiliation {
  id: string;
  name: string;
}

export interface SocialLink {
  id: string;
  platform: string;
  label: string;
  handle: string;
  url: string;
}

export interface CalendarEntry {
  id: string;
  artistId: string;
  partyId: string;
}

const datePattern = /^\d{4}-\d{2}-\d{2}/;

function stringList(value: unknown, field: string, errors: string[]): string[] | undefined {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || item.trim() === '')) {
    errors.push(`${field} must be a list of strings`);
    return undefined;
  }
  return value;
}

function parseVenue(value: unknown, errors: string[]): Venue | undefined {
  if (!isRecord(value)) {
    errors.push('venue is required');
    return undefined;
  }
  rejectUnknown(value, ['id', 'name', 'city', 'country', 'isoCountry', 'address', 'geo', 'mapUrl'], errors);
  rejectSensitive(value, errors);
  const id = requireString(value, 'id', errors);
  const name = optionalString(value, 'name', errors);
  const city = optionalString(value, 'city', errors);
  const country = optionalString(value, 'country', errors);
  const isoCountry = optionalString(value, 'isoCountry', errors);
  const address = optionalString(value, 'address', errors);
  const mapUrl = optionalString(value, 'mapUrl', errors);
  let geo: Venue['geo'];
  if ('geo' in value && value.geo !== undefined) {
    if (!isRecord(value.geo)) {
      errors.push('geo must be lat and lon');
    } else {
      const lat = requireFinite(value.geo, 'lat', errors);
      const lon = requireFinite(value.geo, 'lon', errors);
      if (lat !== undefined && lon !== undefined) {
        geo = { lat, lon };
      }
    }
  }
  if (!id) {
    return undefined;
  }
  return { id, name, city, country, isoCountry, address, geo, mapUrl };
}

function parseLinks(value: unknown, errors: string[]): PartyLinks | undefined {
  if (!isRecord(value)) {
    errors.push('links is required');
    return undefined;
  }
  rejectUnknown(value, ['goabase', 'eventbrite', 'tickets', 'instagram', 'instagramPost', 'residentAdvisor', 'facebook', 'listings', 'listingStatus'], errors);
  const goabase = requireString(value, 'goabase', errors);
  const eventbrite = optionalString(value, 'eventbrite', errors);
  const tickets = optionalString(value, 'tickets', errors);
  const instagramPost = optionalString(value, 'instagramPost', errors);
  const residentAdvisor = optionalString(value, 'residentAdvisor', errors);
  const facebook = optionalString(value, 'facebook', errors);
  let instagram: string[] | undefined;
  if ('instagram' in value && value.instagram !== undefined) {
    instagram = stringList(value.instagram, 'instagram', errors);
  }
  const listings = parseListings(value.listings, errors);
  const listingStatus = parseListingStatus(value.listingStatus, errors);
  if (!goabase) {
    return undefined;
  }
  return { goabase, eventbrite, tickets, instagram, instagramPost, residentAdvisor, facebook, listings, listingStatus };
}

function parseListings(value: unknown, errors: string[]): PartyListing[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    errors.push('listings must be a list');
    return undefined;
  }
  const listings: PartyListing[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      errors.push('listing is not valid');
      continue;
    }
    rejectUnknown(item, ['name', 'url', 'status'], errors);
    const name = requireString(item, 'name', errors);
    const url = optionalString(item, 'url', errors);
    const status = parseEnum(item.status, listingStatuses, 'listing status');
    if (!status.ok) {
      errors.push(...status.errors);
      continue;
    }
    if (!name) {
      continue;
    }
    listings.push({ name, status: status.value, ...(url ? { url } : {}) });
  }
  return listings;
}

function parseListingStatus(value: unknown, errors: string[]): PartyLinks['listingStatus'] {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    errors.push('listingStatus is not valid');
    return undefined;
  }
  rejectUnknown(value, ['goabase', 'residentAdvisor', 'eventbrite', 'facebook'], errors);
  const listingStatus: NonNullable<PartyLinks['listingStatus']> = {};
  for (const key of ['goabase', 'residentAdvisor', 'eventbrite', 'facebook'] as const) {
    if (!(key in value) || value[key] === undefined) {
      continue;
    }
    const status = parseEnum(value[key], listingStatuses, key);
    if (!status.ok) {
      errors.push(...status.errors);
    } else {
      listingStatus[key] = status.value;
    }
  }
  return listingStatus;
}

function parseStageArtist(value: unknown, errors: string[]): StageArtist | undefined {
  if (!isRecord(value)) {
    errors.push('artist must be an object');
    return undefined;
  }
  rejectUnknown(value, ['name', 'country', 'isoCountry', 'countryFlag', 'startsAt', 'genres', 'agencies', 'labels', 'stage'], errors);
  rejectSensitive(value, errors);
  const name = requireString(value, 'name', errors);
  if (!name) {
    return undefined;
  }
  const artist: StageArtist = { name };
  const country = optionalString(value, 'country', errors);
  const isoCountry = optionalString(value, 'isoCountry', errors);
  const countryFlag = optionalString(value, 'countryFlag', errors);
  const startsAt = optionalString(value, 'startsAt', errors);
  const stage = optionalString(value, 'stage', errors);
  if (country) artist.country = country;
  if (isoCountry) artist.isoCountry = isoCountry;
  if (countryFlag) artist.countryFlag = countryFlag;
  if (startsAt) artist.startsAt = startsAt;
  if (stage) artist.stage = stage;
  if ('genres' in value && value.genres !== undefined) {
    const genres = stringList(value.genres, 'genres', errors);
    if (genres) artist.genres = genres;
  }
  if ('agencies' in value && value.agencies !== undefined) {
    const agencies = stringList(value.agencies, 'agencies', errors);
    if (agencies) artist.agencies = agencies;
  }
  if ('labels' in value && value.labels !== undefined) {
    const labels = stringList(value.labels, 'labels', errors);
    if (labels) artist.labels = labels;
  }
  return artist;
}

export function parseParty(input: unknown): ParseResult<Party> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const record = read.value;
  const errors: string[] = [];
  rejectUnknown(record, partyFields, errors);
  rejectSensitive(record, errors);
  const id = requireString(record, 'id', errors);
  const title = requireString(record, 'title', errors);
  const dateStart = requireString(record, 'dateStart', errors);
  if (dateStart && !datePattern.test(dateStart)) {
    errors.push('dateStart is not a date');
  }
  const dateEnd = optionalString(record, 'dateEnd', errors);
  const timezone = optionalString(record, 'timezone', errors);
  const lineupRaw = optionalString(record, 'lineupRaw', errors);
  const timetableFestivalId = optionalString(record, 'timetableFestivalId', errors);
  const description = optionalString(record, 'description', errors);
  const organizer = optionalString(record, 'organizer', errors);
  let durationHours: number | undefined;
  if ('durationHours' in record && record.durationHours !== undefined) {
    durationHours = requireFinite(record, 'durationHours', errors);
  }
  let type: PartyType | undefined;
  if ('type' in record && record.type !== undefined) {
    const parsed = parseEnum(record.type, partyTypes, 'type');
    if (!parsed.ok) {
      errors.push(...parsed.errors);
    } else {
      type = parsed.value;
    }
  }
  const venue = parseVenue(record.venue, errors);
  const links = parseLinks(record.links, errors);
  if (!id || !title || !dateStart || !venue || !links) {
    return fail(errors);
  }
  const party: Party = { id, title, dateStart, venue, links };
  if (type) party.type = type;
  if (dateEnd) party.dateEnd = dateEnd;
  if (timezone) party.timezone = timezone;
  if (durationHours !== undefined) party.durationHours = durationHours;
  if (lineupRaw) party.lineupRaw = lineupRaw;
  if (timetableFestivalId) party.timetableFestivalId = timetableFestivalId;
  if (description) party.description = description;
  if (organizer) party.organizer = organizer;
  if ('stages' in record && record.stages !== undefined) {
    if (!Array.isArray(record.stages)) {
      errors.push('stages must be a list');
    } else {
      const stages: Stage[] = [];
      for (const stageInput of record.stages) {
        if (!isRecord(stageInput)) {
          errors.push('stage must be an object');
          continue;
        }
        rejectUnknown(stageInput, ['name', 'genres', 'artists'], errors);
        const name = requireString(stageInput, 'name', errors);
        const genres = stringList(stageInput.genres, 'genres', errors) ?? [];
        const artists: StageArtist[] = [];
        if (!Array.isArray(stageInput.artists)) {
          errors.push('artists must be a list');
        } else {
          for (const artistInput of stageInput.artists) {
            const artist = parseStageArtist(artistInput, errors);
            if (artist) artists.push(artist);
          }
        }
        if (name) stages.push({ name, genres, artists });
      }
      party.stages = stages;
    }
  }
  if ('cardArtists' in record && record.cardArtists !== undefined) {
    const cardArtists = stringList(record.cardArtists, 'cardArtists', errors);
    if (cardArtists) party.cardArtists = cardArtists;
  }
  if ('headliners' in record && record.headliners !== undefined && record.headliners !== null) {
    const headliners = stringList(record.headliners, 'headliners', errors);
    if (headliners !== undefined) party.headliners = headliners;
  }
  if ('partnerIds' in record && record.partnerIds !== undefined) {
    const partnerIds = stringList(record.partnerIds, 'partnerIds', errors);
    if (partnerIds) party.partnerIds = partnerIds;
  }
  if ('offers' in record && record.offers !== undefined) {
    if (!Array.isArray(record.offers)) {
      errors.push('offers must be a list');
    } else {
      const offers: PartyOffer[] = [];
      for (const offerInput of record.offers) {
        if (!isRecord(offerInput)) {
          errors.push('offer must be an object');
          continue;
        }
        rejectUnknown(offerInput, ['name', 'amount', 'currency', 'capacity', 'ticket', 'endsAt'], errors);
        const name = requireString(offerInput, 'name', errors);
        const amount = requireFinite(offerInput, 'amount', errors);
        const currency = optionalString(offerInput, 'currency', errors);
        const ticket = optionalString(offerInput, 'ticket', errors);
        const endsAt = optionalString(offerInput, 'endsAt', errors);
        let capacity: number | undefined;
        if ('capacity' in offerInput && offerInput.capacity !== undefined) {
          if (typeof offerInput.capacity !== 'number' || !Number.isInteger(offerInput.capacity) || offerInput.capacity < 1 || offerInput.capacity > 100000) {
            errors.push('capacity is not valid');
          } else {
            capacity = offerInput.capacity;
          }
        }
        if (name && amount !== undefined) {
          const offer: PartyOffer = currency ? { name, amount, currency } : { name, amount };
          if (capacity !== undefined) {
            offer.capacity = capacity;
          }
          if (ticket && ticket.trim() !== '') {
            if (ticket.trim().length > 80) {
              errors.push('ticket is not valid');
            } else {
              offer.ticket = ticket.trim();
            }
          }
          if (endsAt && endsAt.trim() !== '') {
            if (Number.isNaN(new Date(endsAt).getTime())) {
              errors.push('endsAt is not valid');
            } else {
              offer.endsAt = endsAt.trim();
            }
          }
          offers.push(offer);
        }
      }
      party.offers = offers;
    }
  }
  return finish(errors, party);
}

function httpsLink(value: unknown, errors: string[], field: string): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const link = httpsProfileUrl(value);
  if (!link) errors.push(`${field} is not valid`);
  return link;
}

function artistLinks(value: unknown, errors: string[]): ArtistLinkSet | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    errors.push('links is not valid');
    return undefined;
  }
  rejectUnknown(value, ['facebook', 'mixcloud', 'youtube', 'spotify', 'beatport', 'bandcamp', 'tiktok', 'pressKit'], errors);
  const links: ArtistLinkSet = {};
  const keys = ['facebook', 'mixcloud', 'youtube', 'spotify', 'beatport', 'bandcamp', 'tiktok', 'pressKit'] as const;
  for (const key of keys) {
    const link = httpsLink(value[key], errors, key);
    if (link) links[key] = link;
  }
  return Object.keys(links).length > 0 ? links : undefined;
}

function contentLinks(value: unknown, field: string, errors: string[]): ArtistContentLink[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    errors.push(`${field} is not valid`);
    return undefined;
  }
  const links: ArtistContentLink[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      errors.push(`${field} is not valid`);
      continue;
    }
    rejectUnknown(item, ['label', 'href', 'releasedAt', 'badge'], errors);
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    const href = httpsLink(item.href, errors, field);
    if (label === '' || !href) {
      errors.push(`${field} is not valid`);
      continue;
    }
    const releasedAt = typeof item.releasedAt === 'string' ? item.releasedAt.trim() : '';
    const badge = typeof item.badge === 'string' ? item.badge.trim() : '';
    links.push({ label, href, ...(releasedAt ? { releasedAt } : {}), ...(badge ? { badge } : {}) });
  }
  return links.length > 0 ? links : undefined;
}

export function parseArtist(input: unknown): ParseResult<Artist> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(
    read.value,
    ['id', 'name', 'country', 'isoCountry', 'countryFlag', 'genres', 'agencies', 'labels', 'stage', 'bio', 'bioPt', 'soundcloud', 'instagram', 'website', 'photo', 'role', 'base', 'act', 'tier', 'links', 'sets', 'releases', 'projects'],
    errors,
  );
  const id = requireString(read.value, 'id', errors);
  const rest = { ...read.value };
  delete rest.id;
  delete rest.bio;
  delete rest.bioPt;
  delete rest.soundcloud;
  delete rest.instagram;
  delete rest.website;
  delete rest.photo;
  delete rest.role;
  delete rest.base;
  delete rest.act;
  delete rest.tier;
  delete rest.links;
  delete rest.sets;
  delete rest.releases;
  delete rest.projects;
  const artist = parseStageArtist(rest, errors);
  if (!id || !artist) {
    return fail(errors);
  }
  const profile: Artist = { ...artist, id };
  const bio = optionalString(read.value, 'bio', errors);
  const bioPt = optionalString(read.value, 'bioPt', errors);
  const soundcloud = optionalString(read.value, 'soundcloud', errors);
  const instagram = optionalString(read.value, 'instagram', errors);
  const website = optionalString(read.value, 'website', errors);
  const photo = optionalString(read.value, 'photo', errors);
  if (bio && bio.trim() !== '') {
    if (bio.length > 8000) {
      errors.push('bio is not valid');
    } else {
      profile.bio = bio.trim();
    }
  }
  if (bioPt && bioPt.trim() !== '') {
    if (bioPt.length > 8000) {
      errors.push('bioPt is not valid');
    } else {
      profile.bioPt = bioPt.trim();
    }
  }
  const role = optionalString(read.value, 'role', errors);
  const base = optionalString(read.value, 'base', errors);
  if (role && role.trim() !== '') profile.role = role.trim();
  if (base && base.trim() !== '') profile.base = base.trim();
  if (read.value.act !== undefined) {
    const act = parseEnum(read.value.act, artistActs, 'act');
    if (!act.ok) errors.push(...act.errors);
    else profile.act = act.value;
  }
  if (read.value.tier !== undefined) {
    const tier = parseEnum(read.value.tier, artistTiers, 'tier');
    if (!tier.ok) errors.push(...tier.errors);
    else profile.tier = tier.value;
  }
  const links = artistLinks(read.value.links, errors);
  if (links) profile.links = links;
  const sets = contentLinks(read.value.sets, 'sets', errors);
  const releases = contentLinks(read.value.releases, 'releases', errors);
  const projects = contentLinks(read.value.projects, 'projects', errors);
  if (sets) profile.sets = sets;
  if (releases) profile.releases = releases;
  if (projects) profile.projects = projects;
  if (soundcloud && soundcloud.trim() !== '') {
    const player = soundCloudPlayerUrl(soundcloud);
    if (!player) {
      errors.push('soundcloud is not valid');
    } else {
      profile.soundcloud = soundcloud.trim();
    }
  }
  if (instagram && instagram.trim() !== '') {
    const link = httpsProfileUrl(instagram, 'instagram.com');
    if (!link) {
      errors.push('instagram is not valid');
    } else {
      profile.instagram = link;
    }
  }
  if (website && website.trim() !== '') {
    const link = httpsProfileUrl(website);
    if (!link) {
      errors.push('website is not valid');
    } else {
      profile.website = link;
    }
  }
  if (photo && photo.trim() !== '') {
    const portrait = new RegExp(`^/artist-portraits/${id}\\.(?:png|jpe?g|webp)$`).test(photo);
    if (photo !== `/artists/media/${id}` && !portrait) {
      errors.push('photo is not valid');
    } else {
      profile.photo = photo;
    }
  }
  return finish(errors, profile);
}

function rosterText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function rosterLinks(value: unknown): ArtistLinkSet | undefined {
  if (!isRecord(value)) return undefined;
  const links: ArtistLinkSet = {};
  for (const key of ['facebook', 'mixcloud', 'youtube', 'spotify', 'beatport', 'bandcamp', 'tiktok', 'pressKit'] as const) {
    const link = httpsProfileUrl(rosterText(value[key]));
    if (link) links[key] = link;
  }
  return Object.keys(links).length > 0 ? links : undefined;
}

function rosterContent(value: unknown): ArtistContentLink[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const links: ArtistContentLink[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const label = rosterText(item.label);
    const href = httpsProfileUrl(rosterText(item.href));
    if (label === '' || !href) continue;
    const releasedAt = rosterText(item.releasedAt);
    const badge = rosterText(item.badge);
    links.push({ label, href, ...(releasedAt ? { releasedAt } : {}), ...(badge ? { badge } : {}) });
  }
  return links.length > 0 ? links : undefined;
}

function portraitPath(slug: string, image: string): string | undefined {
  const match = new RegExp(`^/artists/${slug}/avatar\\.(png|jpe?g|webp)$`).exec(image);
  const extension = match?.[1];
  return extension ? `/artist-portraits/${slug}.${extension === 'jpeg' ? 'jpg' : extension}` : undefined;
}

/** Fills catalog artists from the bookings roster. Existing bios and photos stay. */
export function mergeRosterArtists(catalog: readonly Record<string, unknown>[], roster: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  const incoming = new Map<string, Record<string, unknown>>();
  for (const entry of roster) {
    const slug = rosterText(entry.slug);
    if (slug !== '') incoming.set(slug, entry);
  }
  const seen = new Set<string>();
  const merged = catalog.map((artist) => {
    const name = rosterText(artist.name);
    const id = rosterText(artist.id) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const entry = incoming.get(id);
    if (!entry) return artist;
    seen.add(id);
    const next: Record<string, unknown> = { ...artist, id };
    const bio = isRecord(entry.bio) ? entry.bio : {};
    if (rosterText(next.bio) === '' && rosterText(bio.en) !== '') next.bio = rosterText(bio.en);
    if (rosterText(next.bioPt) === '' && rosterText(bio.pt) !== '') next.bioPt = rosterText(bio.pt);
    if (rosterText(next.website) === '' && rosterText(entry.website) !== '') next.website = rosterText(entry.website);
    if (rosterText(next.instagram) === '' && isRecord(entry.links) && rosterText(entry.links.instagram) !== '') next.instagram = rosterText(entry.links.instagram);
    if (rosterText(next.soundcloud) === '' && isRecord(entry.links) && rosterText(entry.links.soundcloud) !== '') next.soundcloud = rosterText(entry.links.soundcloud);
    if (rosterText(next.isoCountry) === '' && rosterText(entry.isoCountry) !== '') next.isoCountry = rosterText(entry.isoCountry);
    if (!Array.isArray(next.genres) && Array.isArray(entry.genres)) next.genres = entry.genres;
    if (rosterText(entry.role) !== '') next.role = rosterText(entry.role);
    if (rosterText(entry.base) !== '') next.base = rosterText(entry.base);
    if (entry.act === 'dj' || entry.act === 'live') next.act = entry.act;
    if (entry.tier === 'founder' || entry.tier === 'roster') next.tier = entry.tier;
    const links = rosterLinks(entry.links);
    if (links) next.links = { ...(isRecord(next.links) ? next.links : {}), ...links };
    const sets = rosterContent(entry.sets);
    const releases = rosterContent(entry.releases);
    const projects = rosterContent(entry.projects);
    if (sets) next.sets = sets;
    if (releases) next.releases = releases;
    if (projects) next.projects = projects;
    const portrait = portraitPath(id, rosterText(entry.image));
    if (portrait && rosterText(next.photo) === '') next.photo = portrait;
    return next;
  });
  return merged;
}

export function parseVenueRecord(input: unknown): ParseResult<Venue> {
  const errors: string[] = [];
  const venue = parseVenue(input, errors);
  if (!venue) {
    return fail(errors);
  }
  return finish(errors, venue);
}

export function parsePartner(input: unknown): ParseResult<Partner> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'name', 'city', 'handle', 'instagram'], errors);
  rejectSensitive(read.value, errors);
  const id = requireString(read.value, 'id', errors);
  const name = requireString(read.value, 'name', errors);
  const city = requireString(read.value, 'city', errors);
  const handle = requireString(read.value, 'handle', errors);
  const instagram = requireString(read.value, 'instagram', errors);
  if (!id || !name || !city || !handle || !instagram) {
    return fail(errors);
  }
  return okPartner({ id, name, city, handle, instagram }, errors);
}

function okPartner(value: Partner, errors: string[]): ParseResult<Partner> {
  return finish(errors, value);
}

export function parseAffiliation(input: unknown): ParseResult<Affiliation> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'name'], errors);
  rejectSensitive(read.value, errors);
  const id = requireString(read.value, 'id', errors);
  const name = requireString(read.value, 'name', errors);
  if (!id || !name) {
    return fail(errors);
  }
  return finish(errors, { id, name });
}

export function parseSocialLink(input: unknown): ParseResult<SocialLink> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'platform', 'label', 'handle', 'url'], errors);
  rejectSensitive(read.value, errors);
  const id = requireString(read.value, 'id', errors);
  const platform = requireString(read.value, 'platform', errors);
  const label = requireString(read.value, 'label', errors);
  const handle = requireString(read.value, 'handle', errors);
  const url = requireString(read.value, 'url', errors);
  if (!id || !platform || !label || !handle || !url) {
    return fail(errors);
  }
  return finish(errors, { id, platform, label, handle, url });
}

export function parseCalendarEntry(input: unknown, refs: SchemaRefs = {}): ParseResult<CalendarEntry> {
  const read = readRecord(input);
  if (!read.ok) {
    return read;
  }
  const errors: string[] = [];
  rejectUnknown(read.value, ['id', 'artistId', 'partyId'], errors);
  rejectSensitive(read.value, errors);
  const id = requireString(read.value, 'id', errors);
  const artistId = requireString(read.value, 'artistId', errors);
  const partyId = requireString(read.value, 'partyId', errors);
  if (artistId) requireRef(refs.artistIds, artistId, 'artistId', errors);
  if (partyId) requireRef(refs.partyIds, partyId, 'partyId', errors);
  if (!id || !artistId || !partyId) {
    return fail(errors);
  }
  return finish(errors, { id, artistId, partyId });
}
