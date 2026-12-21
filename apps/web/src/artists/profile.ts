import { artistIdFromName, formatEventDate, type Locale } from 'tropical-nomads-shared';
import { displayedCountryFlag } from './flag.ts';

export interface ArtistProfile {
  id: string;
  name: string;
  country: string;
  livesIn?: string;
  isoCountry?: string;
  flag?: string;
  genres: string[];
  agencies?: string[];
  bio: string;
  bioPt?: string;
  soundcloud: string;
  instagram: string;
  website: string;
  photo?: string;
  role?: string;
  base?: string;
  tier?: 'founder' | 'roster';
  links?: { facebook?: string; youtube?: string; spotify?: string; beatport?: string; bandcamp?: string; mixcloud?: string; tiktok?: string; pressKit?: string };
  act?: 'dj' | 'live';
  sets?: ArtistProfileLink[];
  releases?: ArtistProfileLink[];
  projects?: ArtistProfileLink[];
}

export interface ArtistProfileLink {
  label: string;
  href: string;
  badge?: string;
  releasedAt?: string;
  image?: string;
}

export interface ArtistEventCard {
  id: string;
  title: string;
  date: string;
  when: string;
  place: string;
  href: string;
  stageNames: string[];
  flyer?: string;
  venue?: string;
  city?: string;
  country?: string;
  dateEnd?: string;
  timezone?: string;
  durationHours?: number;
  mapUrl?: string;
  ticketUrl?: string;
  headliner?: true;
  upcoming: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function publishedArtistPhoto(photo: string, id: string): string | undefined {
  if (photo === `/artists/media/${id}`) {
    return photo;
  }
  const portrait = /^\/artist-portraits\/([a-z0-9-]{1,80})\.(png|jpe?g|webp)$/.exec(photo);
  return portrait?.[1] === id ? photo : undefined;
}

export function localizedArtistBio(artist: { bio: string; bioPt?: string }, language: Locale): string {
  switch (language) {
    case 'en':
      return artist.bio;
    case 'pt':
      return artist.bioPt && artist.bioPt.trim() !== '' ? artist.bioPt : artist.bio;
    default: {
      const unexpected: never = language;
      return unexpected;
    }
  }
}

function profileLinks(value: unknown): ArtistProfileLink[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item) => {
    if (!isRecord(item) || text(item.label) === '' || text(item.href) === '') {
      return [];
    }
    return [{
      label: text(item.label),
      href: text(item.href),
      ...(text(item.badge) ? { badge: text(item.badge) } : {}),
      ...(text(item.releasedAt) ? { releasedAt: text(item.releasedAt) } : {}),
      ...(text(item.image) ? { image: text(item.image) } : {}),
    }];
  });
}

function nameList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
}

function detailScore(profile: ArtistProfile): number {
  const fields = [profile.bio, profile.bioPt ?? '', profile.photo ?? '', profile.soundcloud, profile.instagram, profile.website, profile.country, profile.livesIn ?? '', profile.flag ?? ''];
  return fields.filter((field) => field.trim() !== '').length + profile.genres.length;
}

export function uniqueArtistProfiles(profiles: readonly ArtistProfile[]): ArtistProfile[] {
  const kept: ArtistProfile[] = [];
  for (const profile of profiles) {
    const index = kept.findIndex((item) => item.id === profile.id);
    if (index === -1) {
      kept.push(profile);
      continue;
    }
    const current = kept[index];
    if (current && detailScore(profile) > detailScore(current)) {
      kept[index] = profile;
    }
  }
  return kept;
}

export function artistProfilesFrom(body: unknown): ArtistProfile[] {
  if (!isRecord(body) || !Array.isArray(body.artists)) {
    return [];
  }
  const profiles: ArtistProfile[] = [];
  for (const item of body.artists) {
    if (!isRecord(item) || text(item.name) === '') {
      continue;
    }
    const name = text(item.name);
    const id = text(item.id) || artistIdFromName(name);
    const photo = publishedArtistPhoto(text(item.photo), id);
    const isoCountry = text(item.isoCountry);
    const livesIn = text(item.livesIn);
    const flag = displayedCountryFlag(isoCountry, text(item.countryFlag));
    const agencies = nameList(item.agencies);
    const bioPt = text(item.bioPt);
    const links = isRecord(item.links) ? {
      ...(text(item.links.facebook) ? { facebook: text(item.links.facebook) } : {}),
      ...(text(item.links.youtube) ? { youtube: text(item.links.youtube) } : {}),
      ...(text(item.links.spotify) ? { spotify: text(item.links.spotify) } : {}),
      ...(text(item.links.beatport) ? { beatport: text(item.links.beatport) } : {}),
      ...(text(item.links.bandcamp) ? { bandcamp: text(item.links.bandcamp) } : {}),
      ...(text(item.links.mixcloud) ? { mixcloud: text(item.links.mixcloud) } : {}),
      ...(text(item.links.tiktok) ? { tiktok: text(item.links.tiktok) } : {}),
      ...(text(item.links.pressKit) ? { pressKit: text(item.links.pressKit) } : {}),
    } : undefined;
    const sets = profileLinks(item.sets);
    const releases = profileLinks(item.releases);
    const projects = profileLinks(item.projects);
    profiles.push({
      id,
      name,
      country: text(item.country) || isoCountry,
      ...(livesIn ? { livesIn } : {}),
      ...(isoCountry ? { isoCountry } : {}),
      ...(flag ? { flag } : {}),
      genres: nameList(item.genres),
      ...(agencies.length > 0 ? { agencies } : {}),
      bio: text(item.bio),
      ...(bioPt ? { bioPt } : {}),
      soundcloud: text(item.soundcloud),
      instagram: text(item.instagram),
      website: text(item.website),
      ...(photo ? { photo } : {}),
      ...(text(item.role) ? { role: text(item.role) } : {}),
      ...(item.tier === 'founder' || item.tier === 'roster' ? { tier: item.tier } : {}),
      ...(text(item.base) ? { base: text(item.base) } : {}),
      ...(links && Object.keys(links).length > 0 ? { links } : {}),
      ...(item.act === 'dj' || item.act === 'live' ? { act: item.act } : {}),
      ...(sets.length > 0 ? { sets } : {}),
      ...(releases.length > 0 ? { releases } : {}),
      ...(projects.length > 0 ? { projects } : {}),
    });
  }
  return uniqueArtistProfiles(profiles);
}

export function lineupArtists(names: readonly string[], artists: readonly Pick<ArtistProfile, 'id' | 'name'>[]): { name: string; artistId?: string }[] {
  return names.map((name) => {
    if (name.trim() === '') {
      return { name };
    }
    const artist = artists.find((item) => artistIdFromName(item.name) === artistIdFromName(name));
    return artist ? { name, artistId: artist.id } : { name };
  });
}

export function artistWhen(iso: string, language: Locale): string {
  try {
    return formatEventDate({ dateStart: iso }, language);
  } catch {
    return iso;
  }
}
