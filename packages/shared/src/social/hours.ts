import type { SocialPostKind, SocialPostType } from '../schema/social.ts';

export interface HourPlace {
  isoCountry?: string;
  country?: string;
  timezone?: string;
}

function fold(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

function region(place: HourPlace): 'ie-uk' | 'nl-de' | 'gr' | 'br' | 'eu' {
  const iso = (place.isoCountry ?? '').trim().toUpperCase();
  const country = fold(place.country ?? '');
  if (iso === 'IE' || iso === 'GB' || iso === 'UK' || country === 'ireland' || country === 'united kingdom') {
    return 'ie-uk';
  }
  if (iso === 'NL' || iso === 'DE' || country === 'netherlands' || country === 'germany') {
    return 'nl-de';
  }
  if (iso === 'GR' || country === 'greece') {
    return 'gr';
  }
  if (iso === 'BR' || country === 'brazil' || country === 'brasil') {
    return 'br';
  }
  return 'eu';
}

export function partyTimezone(place: HourPlace): string {
  if (place.timezone && place.timezone.trim() !== '') {
    return place.timezone.trim();
  }
  const area = region(place);
  switch (area) {
    case 'ie-uk':
      return 'Europe/Dublin';
    case 'nl-de':
      return (place.isoCountry ?? '').toUpperCase() === 'DE' || fold(place.country ?? '') === 'germany' ? 'Europe/Berlin' : 'Europe/Amsterdam';
    case 'gr':
      return 'Europe/Athens';
    case 'br':
      return 'America/Sao_Paulo';
    case 'eu':
      return 'Europe/Dublin';
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

export function suggestPostHour(place: HourPlace, kind: SocialPostKind, type: SocialPostType): string {
  const area = region(place);
  if (kind === 'story' || type === 'tomorrow' || type === 'today' || type === 'thank_you') {
    switch (area) {
      case 'ie-uk':
        return '19:00';
      case 'nl-de':
        return '18:00';
      case 'gr':
        return '19:00';
      case 'br':
        return '19:30';
      case 'eu':
        return '19:00';
      default: {
        const unexpected: never = area;
        return unexpected;
      }
    }
  }
  const evening = kind === 'reel' || type === 'flyer' || type === 'aftermovie' || type === 'artist_call';
  switch (area) {
    case 'ie-uk':
      return evening ? '18:30' : '12:30';
    case 'nl-de':
      return evening ? '18:00' : '12:00';
    case 'gr':
      return evening ? '19:00' : '13:00';
    case 'br':
      return evening ? '19:30' : '12:00';
    case 'eu':
      return evening ? '18:00' : '12:00';
    default: {
      const unexpected: never = area;
      return unexpected;
    }
  }
}

export function captionLanguage(place: HourPlace): 'en' | 'pt' {
  return region(place) === 'br' ? 'pt' : 'en';
}
