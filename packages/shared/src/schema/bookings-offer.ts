import type { Locale } from '../constants/locales.ts';
import { tourWindow, type SceneParty, type Tour } from './bookings.ts';

export interface OfferArtist {
  name: string;
  soundcloud?: string;
  instagram?: string;
  website?: string;
  pressKit?: string;
}

export interface ArtistOfferDraft {
  to?: string;
  subject: string;
  body: string;
}

export function artistOfferDraft(
  party: Pick<SceneParty, 'title' | 'startsOn' | 'endsOn' | 'city' | 'country' | 'organizer' | 'contact'>,
  tour: Pick<Tour, 'startsOn' | 'endsOn' | 'precision'>,
  artist: OfferArtist,
  language: Locale,
): ArtistOfferDraft {
  const greeting = party.contact?.name?.trim() || party.organizer?.trim() || '';
  const window = tourWindow(tour);
  const partyDates = dateLabel(party.startsOn, party.endsOn, language);
  const tourDates = dateLabel(window.startsOn, window.endsOn, language);
  const links = offerLinks(artist, language);
  const copy = language === 'pt' ? ptCopy : enCopy;
  const hello = greeting ? `${copy.hello} ${greeting},` : `${copy.hello},`;
  const body = [
    hello,
    '',
    copy.offer(artist.name, party.title, party.city, party.country, partyDates),
    copy.window(artist.name, tourDates),
    ...(links.length > 0 ? ['', ...links] : []),
    '',
    copy.close,
    '',
    'Tropical Nomads Bookings',
    'bookings@tropical-nomads.com',
  ].join('\n');
  const email = party.contact?.email?.trim().toLowerCase();
  return {
    ...(email && email.includes('@') ? { to: email } : {}),
    subject: copy.subject(artist.name, party.title, party.city),
    body,
  };
}

function offerLinks(artist: OfferArtist, language: Locale): string[] {
  const labels = language === 'pt'
    ? { press: 'Press kit', soundcloud: 'SoundCloud', instagram: 'Instagram', website: 'Site' }
    : { press: 'Press kit', soundcloud: 'SoundCloud', instagram: 'Instagram', website: 'Website' };
  return [
    artist.pressKit?.trim() ? `${labels.press}: ${artist.pressKit.trim()}` : undefined,
    artist.soundcloud?.trim() ? `${labels.soundcloud}: ${artist.soundcloud.trim()}` : undefined,
    artist.instagram?.trim() ? `${labels.instagram}: ${artist.instagram.trim()}` : undefined,
    artist.website?.trim() ? `${labels.website}: ${artist.website.trim()}` : undefined,
  ].flatMap((line) => (line ? [line] : []));
}

function dateLabel(start: string, end: string, language: Locale): string {
  if (start === end) {
    return language === 'pt' ? start.split('-').reverse().join('/') : start;
  }
  const left = language === 'pt' ? start.split('-').reverse().join('/') : start;
  const right = language === 'pt' ? end.split('-').reverse().join('/') : end;
  return language === 'pt' ? `${left} a ${right}` : `${left} – ${right}`;
}

const enCopy = {
  hello: 'Hello',
  subject: (artist: string, party: string, city: string) => `${artist} for ${party} · ${city}`,
  offer: (artist: string, party: string, city: string, country: string, dates: string) =>
    `Tropical Nomads Bookings would like to offer ${artist} for ${party} in ${city}, ${country} on ${dates}.`,
  window: (artist: string, dates: string) => `${artist} is available ${dates}.`,
  close: 'Happy to share a mix, technical rider, or any other details.',
};

const ptCopy = {
  hello: 'Olá',
  subject: (artist: string, party: string, city: string) => `${artist} para ${party} · ${city}`,
  offer: (artist: string, party: string, city: string, country: string, dates: string) =>
    `A Tropical Nomads Bookings gostaria de oferecer ${artist} para ${party} em ${city}, ${country}, em ${dates}.`,
  window: (artist: string, dates: string) => `${artist} está disponível ${dates}.`,
  close: 'Podemos enviar um mix, rider técnico ou qualquer outro detalhe.',
};
