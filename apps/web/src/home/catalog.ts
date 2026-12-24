import { assignEventSlugs, eventSaleChoice, eventSlug, getEventTimetableUrl } from 'tropical-nomads-shared';
import { bannerSrc, partnerLogoSrc } from '../events/assets.ts';
import { offersWithRemaining } from '../events/offers.ts';
import { readPublishedJson } from '../published-json.ts';
import type { HomeCatalog, HomeEvent, HomeMediaLink, HomePartner, HomeSocial, HomeStage } from './types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function httpsLink(value: unknown): string | undefined {
  const trimmed = readString(value);
  if (!trimmed) {
    return undefined;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') {
      return undefined;
    }
    return trimmed;
  } catch {
    return undefined;
  }
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    const text = readString(item);
    return text === undefined ? [] : [text];
  });
}

function readMedia(value: unknown): HomeMediaLink[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }
    const url = httpsLink(item.url);
    if (!url) {
      return [];
    }
    const label = readString(item.label);
    return [label ? { url, label } : { url }];
  });
}

function readStages(value: unknown): HomeStage[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }
    const name = readString(item.name);
    if (!name) {
      return [];
    }
    const artists = Array.isArray(item.artists)
      ? item.artists.flatMap((artist) => {
          if (!isRecord(artist)) {
            return [];
          }
          const artistName = readString(artist.name);
          if (!artistName) {
            return [];
          }
          const countryFlag = readString(artist.countryFlag);
          const startsAt = readString(artist.startsAt);
          return [{ name: artistName, ...(countryFlag ? { countryFlag } : {}), ...(startsAt ? { startsAt } : {}) }];
        })
      : [];
    return [{ name, genres: readStringList(item.genres), artists }];
  });
}

function readLogoFit(value: unknown): HomePartner['logoFit'] {
  switch (value) {
    case 'cover':
    case 'contain':
      return value;
    default:
      return undefined;
  }
}

function readPlatform(value: unknown): HomeSocial['platform'] | undefined {
  switch (value) {
    case 'instagram':
    case 'facebook':
      return value;
    default:
      return undefined;
  }
}

export function readHomeEvent(
  value: unknown,
  sold: Readonly<Record<string, number>> = {},
  passes: readonly { name: string; amount: number; capacity: number }[] = [],
): HomeEvent | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = readString(value.id);
  const title = readString(value.title);
  const dateStart = readString(value.dateStart);
  const venue = isRecord(value.venue) ? value.venue : undefined;
  const city = venue ? readString(venue.city) : undefined;
  const country = venue ? readString(venue.country) : undefined;
  if (!id || !title || !dateStart || !city || !country || Number.isNaN(new Date(dateStart).getTime())) {
    return undefined;
  }
  const links = isRecord(value.links) ? value.links : {};
  const images = isRecord(value.images) ? value.images : {};
  const media = isRecord(value.media) ? value.media : {};
  const goabase = httpsLink(links.goabase);
  const facebook = httpsLink(links.facebook);
  const dateEnd = readString(value.dateEnd);
  const timezone = readString(value.timezone);
  const venueName = venue ? readString(venue.name) : undefined;
  const address = venue ? readString(venue.address) : undefined;
  const mapUrl = venue ? httpsLink(venue.mapUrl) : undefined;
  const description = readString(value.description);
  const instagramPost = httpsLink(links.instagramPost);
  const timetableUrl = getEventTimetableUrl(readString(value.timetableFestivalId));
  const fullRaw = readString(images.full);
  const uploaded = fullRaw && /^\/events\/media\/[A-Za-z0-9_-]{1,80}$/.test(fullRaw) ? fullRaw : undefined;
  const flyer = uploaded ?? bannerSrc(readString(images.bannerLocal));
  const fullImage = uploaded ?? (fullRaw?.startsWith('/') ? bannerSrc(fullRaw) : httpsLink(fullRaw));
  const schemaImage = flyer ?? fullImage;
  const durationHours = typeof value.durationHours === 'number' && Number.isFinite(value.durationHours) ? value.durationHours : undefined;
  const sale = eventSaleChoice(
    {
      eventbrite: readString(links.eventbrite),
      tickets: readString(links.tickets),
      goabase: readString(links.goabase),
    },
    value.offers,
    new Date(),
    sold,
  );
  const storedSlug = readString(value.slug);
  const slug = storedSlug !== undefined && storedSlug === eventSlug(storedSlug) ? storedSlug : eventSlug(title);
  return {
    id,
    slug,
    title,
    dateStart,
    ...(dateEnd ? { dateEnd } : {}),
    ...(timezone ? { timezone } : {}),
    ...(durationHours !== undefined ? { durationHours } : {}),
    ...(venueName ? { venueName } : {}),
    city,
    country,
    ...(address ? { address } : {}),
    ...(mapUrl ? { mapUrl } : {}),
    cardArtists: readStringList(value.cardArtists),
    stages: readStages(value.stages),
    ...(description ? { description } : {}),
    ...(flyer ? { bannerSrc: flyer } : {}),
    ...(schemaImage ? { schemaImage } : {}),
    ...(sale.ticketUrl ? { ticketUrl: sale.ticketUrl } : {}),
    ticketsOnSale: sale.ticketsOnSale,
    inAppOffers: offersWithRemaining(sale.inAppOffers, sold),
    guestListOffers: offersWithRemaining(
      passes.map((pass) => ({ name: pass.name, amount: pass.amount, currency: 'EUR' as const, capacity: pass.capacity })),
      sold,
    ).filter((offer) => offer.remaining > 0),
    ...(timetableUrl ? { timetableUrl } : {}),
    ...(instagramPost ? { instagramPost } : {}),
    ...(goabase ? { goabaseUrl: goabase } : {}),
    ...(facebook ? { facebookUrl: facebook } : {}),
    partnerIds: readStringList(value.partnerIds),
    ...(value.external === true ? { external: true } : {}),
    photos: readMedia(media.photos),
    videos: readMedia(media.videos),
    sets: readMedia(media.sets),
  };
}

function readPartner(value: unknown): HomePartner | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = readString(value.id);
  const name = readString(value.name);
  const city = readString(value.city);
  const handle = readString(value.handle);
  const instagram = httpsLink(value.instagram);
  if (!id || !name || !city || !handle || !instagram) {
    return undefined;
  }
  const listed = Array.isArray(value.instagrams)
    ? value.instagrams.flatMap((account) => {
        if (!isRecord(account)) {
          return [];
        }
        const accountHandle = readString(account.handle);
        const url = httpsLink(account.url);
        if (!accountHandle || !url) {
          return [];
        }
        return [{ handle: accountHandle, url }];
      })
    : [];
  const logoSrc = partnerLogoSrc(readString(value.logo));
  const logoFit = readLogoFit(value.logoFit);
  return {
    id,
    name,
    city,
    handle,
    instagram,
    instagrams: listed.length > 0 ? listed : [{ handle, url: instagram }],
    ...(logoSrc ? { logoSrc } : {}),
    ...(logoSrc && logoFit ? { logoFit } : {}),
  };
}

function readSocial(value: unknown): HomeSocial | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = readString(value.id);
  const platform = readPlatform(value.platform);
  const label = readString(value.label);
  const handle = readString(value.handle);
  const url = httpsLink(value.url);
  if (!id || !platform || !label || !handle || !url) {
    return undefined;
  }
  return { id, platform, label, handle, url };
}

async function loadTicketSales(): Promise<{ partyId: string; offerName: string; sold: number }[]> {
  try {
    const body = await readPublishedJson('/ticket-sales');
    if (!isRecord(body) || !Array.isArray(body.sales)) {
      return [];
    }
    return body.sales.flatMap((item) => {
      if (!isRecord(item) || typeof item.partyId !== 'string' || typeof item.offerName !== 'string' || typeof item.sold !== 'number') {
        return [];
      }
      return [{ partyId: item.partyId, offerName: item.offerName, sold: item.sold }];
    });
  } catch {
    return [];
  }
}

async function loadGuestListOffers(): Promise<{ partyId: string; name: string; amount: number; capacity: number }[]> {
  try {
    const body = await readPublishedJson('/guest-list-offers');
    if (!isRecord(body) || !Array.isArray(body.offers)) {
      return [];
    }
    return body.offers.flatMap((item) => {
      if (!isRecord(item) || typeof item.partyId !== 'string' || typeof item.name !== 'string' || typeof item.amount !== 'number' || typeof item.capacity !== 'number') {
        return [];
      }
      if ('guests' in item) {
        return [];
      }
      return [{ partyId: item.partyId, name: item.name, amount: item.amount, capacity: item.capacity }];
    });
  } catch {
    return [];
  }
}

function soldForParty(sales: readonly { partyId: string; offerName: string; sold: number }[], partyId: string): Record<string, number> {
  const sold: Record<string, number> = {};
  for (const sale of sales) {
    if (sale.partyId === partyId) {
      sold[sale.offerName] = sale.sold;
    }
  }
  return sold;
}

export async function loadHomeCatalog(): Promise<HomeCatalog> {
  const [eventsFile, partnersFile, socialsFile, sales, passes] = await Promise.all([
    readPublishedJson('/events'),
    readPublishedJson('/partners'),
    readPublishedJson('/socials'),
    loadTicketSales(),
    loadGuestListOffers(),
  ]);
  if (!isRecord(eventsFile) || !Array.isArray(eventsFile.events)) {
    throw new Error('events are unavailable');
  }
  if (!isRecord(partnersFile) || !Array.isArray(partnersFile.partners)) {
    throw new Error('partners are unavailable');
  }
  if (!Array.isArray(socialsFile)) {
    throw new Error('social links are unavailable');
  }
  const events = eventsFile.events.flatMap((event) => {
    const id = isRecord(event) && typeof event.id === 'string' ? event.id : '';
    const card = readHomeEvent(
      event,
      soldForParty(sales, id),
      passes.filter((pass) => pass.partyId === id),
    );
    return card === undefined ? [] : [card];
  });
  const assigned = assignEventSlugs(events.map((event) => ({ id: event.id, title: event.title, slug: event.slug })));
  const slugged = events.map((event) => ({ ...event, slug: assigned.get(event.id) ?? event.slug }));
  const partners = partnersFile.partners.flatMap((partner) => {
    const card = readPartner(partner);
    return card === undefined ? [] : [card];
  });
  const socials = socialsFile.flatMap((link) => {
    const card = readSocial(link);
    return card === undefined ? [] : [card];
  });
  const follow = socials.find((link) => link.id === 'instagram-tropical-nomads');
  if (!follow) {
    throw new Error('the journey link is unavailable');
  }
  return { events: slugged, partners, socials, followHref: follow.url };
}
