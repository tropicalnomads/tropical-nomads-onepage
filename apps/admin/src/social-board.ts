import {
  artistIdFromName, canonicalPressKitName, foldPressKitName, hasScheduledSocialChannels, isPostOverdue,
  type SocialPost,
} from 'tropical-nomads-shared';

export type EventTitles = Readonly<Record<string, string>>;
export type PostFilters = Partial<Record<'query' | 'event' | 'brand' | 'status' | 'designer' | 'type' | 'kind' | 'medium', string>> & { overdue?: boolean };
export type PostSort = 'date' | 'event' | 'status' | 'designer';
export const unassignedDesignerFilter = 'unassigned:';

export function displayPostStatus(post: SocialPost): SocialPost['status'] | 'scheduled' {
  if (post.status === 'posted' || post.status === 'skipped') return post.status;
  return post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts) ? 'scheduled' : post.status;
}

export function eventTitle(id: string, titles: EventTitles, unknown: string): string {
  const known = Object.hasOwn(titles, id) ? titles[id]?.trim() : undefined;
  if (known) return known;
  if (!id || /^party[-_][a-f0-9]{12,}$/i.test(id)) return unknown;
  return id.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function folded(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function filterSocialPosts(
  posts: readonly SocialPost[], filters: PostFilters, titles: EventTitles, today: string,
  labels: (post: SocialPost) => readonly string[] = () => [],
): SocialPost[] {
  const needle = folded(filters.query?.trim() ?? '');
  return posts.filter((post) =>
    (!filters.event || post.partyId === filters.event) &&
    (!filters.brand || post.brand === filters.brand) &&
    (!filters.status || displayPostStatus(post) === filters.status) &&
    (!filters.designer || post.designer === (filters.designer === unassignedDesignerFilter ? '' : filters.designer)) &&
    (!filters.type || post.type === filters.type) &&
    (!filters.kind || post.kind === filters.kind) &&
    (!filters.medium || post.medium === filters.medium) &&
    (!filters.overdue || isPostOverdue(post, today)) &&
    (!needle || [post.name, post.artistName ?? '', post.partyId, eventTitle(post.partyId, titles, ''), post.brand, displayPostStatus(post), post.type, post.kind, post.medium, post.designer, ...labels(post)]
      .some((value) => folded(value).includes(needle))),
  );
}

export function compareSchedule(a: SocialPost, b: SocialPost): number {
  return a.scheduledOn.localeCompare(b.scheduledOn) || a.hour.localeCompare(b.hour);
}

export function campaignFocus(posts: readonly SocialPost[], today: string, eventDate: string) {
  const scheduled = posts.filter((post) => post.status !== 'skipped').sort(compareSchedule);
  const next = scheduled.find((post) => post.scheduledOn >= today && post.status !== 'posted');
  const day = next?.scheduledOn ?? scheduled.at(-1)?.scheduledOn ?? posts[0]?.scheduledOn ?? eventDate.slice(0, 10);
  return { next, month: day.slice(0, 7) };
}

export function sortSocialPosts(
  posts: readonly SocialPost[], sort: PostSort, descending: boolean, titles: EventTitles,
  compare: (a: string, b: string) => number = (a, b) => a.localeCompare(b),
  statusLabel: (status: ReturnType<typeof displayPostStatus>) => string = (status) => status,
  unknownEvent = '',
): SocialPost[] {
  function primary(a: SocialPost, b: SocialPost): number {
    switch (sort) {
      case 'date': return compareSchedule(a, b);
      case 'event': return compare(eventTitle(a.partyId, titles, unknownEvent), eventTitle(b.partyId, titles, unknownEvent));
      case 'status': return compare(statusLabel(displayPostStatus(a)), statusLabel(displayPostStatus(b)));
      case 'designer': return compare(a.designer, b.designer);
      default: {
        const unexpected: never = sort;
        return unexpected;
      }
    }
  }
  return [...posts].sort((a, b) => primary(a, b) * (descending ? -1 : 1) || compareSchedule(a, b) || a.id.localeCompare(b.id));
}

export function matchBriefArtist<T extends { id: string; name: string }>(
  artists: readonly T[], post: Pick<SocialPost, 'artistId' | 'artistName'>,
): T | undefined {
  const exact = post.artistId && artists.find((artist) => artist.id === post.artistId);
  if (exact) return exact;
  const name = post.artistName?.trim();
  if (!name) return undefined;
  const canonical = canonicalPressKitName(name);
  const foldedName = foldPressKitName(name);
  return artists.find((artist) => artist.name === name)
    ?? artists.find((artist) => artist.id === artistIdFromName(name))
    ?? (foldedName ? artists.find((artist) => foldPressKitName(artist.name) === foldedName) : undefined)
    ?? (canonical ? artists.find((artist) => canonicalPressKitName(artist.name) === canonical || artist.id === artistIdFromName(canonical)) : undefined);
}
