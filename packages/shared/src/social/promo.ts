export const instagramPages = {
  psyGroove: { handle: '@psy.groove', url: 'https://www.instagram.com/psy.groove/' },
  tropicalNomads: { handle: '@tropicalnomads.events', url: 'https://www.instagram.com/tropicalnomads.events/' },
  tropicalNomadsBookings: { handle: '@tropicalnomadsbookings', url: 'https://www.instagram.com/tropicalnomadsbookings/' },
  shankara: { handle: '@shankarafestivalbr', url: 'https://www.instagram.com/shankarafestivalbr/' },
} as const;

export const socialPostingAccounts = [
  instagramPages.tropicalNomads,
  instagramPages.tropicalNomadsBookings,
  instagramPages.psyGroove,
] as const;

const postingAccountAliases: Record<string, (typeof socialPostingAccounts)[number]['handle']> = {
  'tropicalnomads.events': instagramPages.tropicalNomads.handle,
  'tropical nomads': instagramPages.tropicalNomads.handle,
  tropicalnomads: instagramPages.tropicalNomads.handle,
  tropicalnomadsbookings: instagramPages.tropicalNomadsBookings.handle,
  'tropicalnomads.bookings': instagramPages.tropicalNomadsBookings.handle,
  'tropical nomads bookings': instagramPages.tropicalNomadsBookings.handle,
  'psy.groove': instagramPages.psyGroove.handle,
  'psy groove': instagramPages.psyGroove.handle,
  psygroove: instagramPages.psyGroove.handle,
};

export function socialAccountHandle(value: string): string {
  const trimmed = value.trim();
  if (trimmed === '') {
    return '';
  }
  const key = fold(trimmed)
    .replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, '')
    .replace(/\/+$/, '');
  return postingAccountAliases[key] ?? trimmed;
}

export interface PromoPlace {
  title?: string;
  city?: string;
  country?: string;
  isoCountry?: string;
  brand?: string;
}

function fold(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

export function defaultInstagramPages(place: PromoPlace): { handle: string; url: string }[] {
  const title = fold(place.title ?? '');
  const city = fold(place.city ?? '');
  const brand = fold(place.brand ?? '');
  if (title.includes('forest') || title.includes('shankara') || brand.includes('forest') || brand.includes('shankara')) {
    return [instagramPages.shankara];
  }
  if (city === 'dublin' || brand.includes('groove') || brand === 'tropical-groove') {
    return [instagramPages.psyGroove];
  }
  return [instagramPages.tropicalNomads];
}

export function socialTemplateFor(place: PromoPlace & { type?: string }): 'club' | 'festival' {
  const title = fold(place.title ?? '');
  const type = fold(place.type ?? '');
  const country = fold(place.country ?? '');
  const iso = (place.isoCountry ?? '').toUpperCase();
  if (type === 'festival' || title.includes('forest') || title.includes('shankara') || iso === 'BR' || country === 'brazil' || country === 'brasil') {
    return 'festival';
  }
  return 'club';
}

export const facebookEventCreateUrl = 'https://www.facebook.com/events/create/';

export function facebookEventHref(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') {
      return undefined;
    }
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'fb.me') {
      return url.toString();
    }
    if (host !== 'facebook.com' && host !== 'm.facebook.com') {
      return undefined;
    }
    if (!/^\/events\/\d+/.test(url.pathname)) {
      return undefined;
    }
    return `https://www.facebook.com${url.pathname.replace(/\/$/, '')}`;
  } catch {
    return undefined;
  }
}

export interface ListingLinks {
  goabase?: string;
  residentAdvisor?: string;
  eventbrite?: string;
  facebook?: string;
  listingStatus?: {
    goabase?: string;
    residentAdvisor?: string;
    eventbrite?: string;
    facebook?: string;
  };
}

export function missingListingTodos(links: ListingLinks): string[] {
  const todos: string[] = [];
  const check = (label: string, url: string | undefined, status: string | undefined) => {
    if (status === 'not_needed' || status === 'listed' || status === 'draft') {
      return;
    }
    if ((url ?? '').trim() !== '') {
      return;
    }
    todos.push(label);
  };
  check('Facebook', links.facebook, links.listingStatus?.facebook);
  check('Goabase', links.goabase, links.listingStatus?.goabase);
  check('Resident Advisor', links.residentAdvisor, links.listingStatus?.residentAdvisor);
  check('Eventbrite', links.eventbrite, links.listingStatus?.eventbrite);
  return todos;
}
