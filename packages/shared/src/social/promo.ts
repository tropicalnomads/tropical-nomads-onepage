export const instagramPages = {
  psyGroove: { handle: '@psy.groove', url: 'https://www.instagram.com/psy.groove/' },
  tropicalNomads: { handle: '@tropicalnomads.events', url: 'https://www.instagram.com/tropicalnomads.events/' },
  shankara: { handle: '@shankarafestivalbr', url: 'https://www.instagram.com/shankarafestivalbr/' },
} as const;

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

export interface ListingLinks {
  goabase?: string;
  residentAdvisor?: string;
  eventbrite?: string;
  listingStatus?: {
    goabase?: string;
    residentAdvisor?: string;
    eventbrite?: string;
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
  check('Goabase', links.goabase, links.listingStatus?.goabase);
  check('Resident Advisor', links.residentAdvisor, links.listingStatus?.residentAdvisor);
  check('Eventbrite', links.eventbrite, links.listingStatus?.eventbrite);
  return todos;
}
