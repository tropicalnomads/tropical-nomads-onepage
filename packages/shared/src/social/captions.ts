import type { Artist } from '../schema/catalog.ts';
import { captionLanguage, type HourPlace } from './hours.ts';

export interface CaptionParty {
  title: string;
  dateStart: string;
  venueName?: string;
  city?: string;
  country?: string;
  isoCountry?: string;
}

export interface CaptionInput {
  artist?: Pick<Artist, 'name' | 'bio' | 'bioPt' | 'country' | 'isoCountry' | 'genres' | 'instagram' | 'soundcloud' | 'releases' | 'sets' | 'links'>;
  party: CaptionParty;
  language?: 'en' | 'pt';
  track?: string;
  hour?: string;
  extraName?: string;
}

function firstParagraph(value: string | undefined): string {
  const text = (value ?? '').trim();
  if (text === '') {
    return '';
  }
  return text.split(/\n\s*\n/)[0]?.replace(/\s+/g, ' ').trim() ?? '';
}

export function suggestedTrack(artist: CaptionInput['artist']): string {
  const release = artist?.releases?.find((item) => item.label.trim() !== '');
  if (release) {
    return release.label;
  }
  const set = artist?.sets?.find((item) => item.label.trim() !== '');
  return set?.label ?? '';
}

export function buildCaption(input: CaptionInput): { caption: string; language: 'en' | 'pt'; track: string; pressKit?: string; missingKit: boolean } {
  const place: HourPlace = { country: input.party.country, isoCountry: input.party.isoCountry };
  const language = input.language ?? captionLanguage(place);
  const artist = input.artist;
  const track = (input.track ?? suggestedTrack(artist)).trim();
  const pressKit = artist?.links?.pressKit?.trim();
  const missingKit = Boolean(artist) && !pressKit;
  const origin = artist?.country || artist?.isoCountry || '';
  const genres = (artist?.genres ?? []).join(', ');
  const bio = language === 'pt' ? firstParagraph(artist?.bioPt) || firstParagraph(artist?.bio) : firstParagraph(artist?.bio) || firstParagraph(artist?.bioPt);
  const when = input.party.dateStart;
  const venue = [input.party.venueName, input.party.city].filter((part) => part && part.trim() !== '').join(', ');
  const drop = input.hour ? ` ${input.hour}` : '';
  if (language === 'pt') {
    const lines = [
      artist ? `🎧 ${artist.name}${origin ? ` · ${origin}` : ''}` : input.extraName ?? input.party.title,
      bio || (genres ? `${artist?.name ?? input.party.title} toca ${genres}.` : ''),
      `${input.party.title} · ${when}${venue ? ` · ${venue}` : ''}`,
      'Capacidade limitada. Ingressos na bio.',
      track ? `Sugestão de faixa: ${track}${drop}` : 'Escolha uma faixa para este post.',
      '#psytrance #tropicalnomads',
    ].filter((line) => line !== '');
    return { caption: lines.join('\n\n'), language, track, ...(pressKit ? { pressKit } : {}), missingKit };
  }
  const lines = [
    artist ? `🎧 ${artist.name}${origin ? ` · ${origin}` : ''}` : input.extraName ?? input.party.title,
    bio || (genres ? `${artist?.name ?? input.party.title} plays ${genres}.` : ''),
    `${input.party.title} · ${when}${venue ? ` · ${venue}` : ''}`,
    'Limited capacity. Tickets in bio.',
    track ? `Suggested track: ${track}${drop}` : 'Pick a track for this post.',
    '#psytrance #tropicalnomads',
  ].filter((line) => line !== '');
  return { caption: lines.join('\n\n'), language, track, ...(pressKit ? { pressKit } : {}), missingKit };
}
