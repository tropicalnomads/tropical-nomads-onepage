import { artistIdFromName } from '../events/artist-profile.ts';
import { hasScheduledSocialChannels, type SocialDesigner, type SocialExtra, type SocialPost, type SocialPostKind, type SocialPostType, type SocialTemplate } from '../schema/social.ts';
import { partyTimezone, suggestPostHour, type HourPlace } from './hours.ts';
import { defaultInstagramPages, socialTemplateFor, type PromoPlace } from './promo.ts';

export interface PlanArtist {
  name: string;
  id?: string;
  headliner?: boolean;
}

export interface PlanEvent extends PromoPlace, HourPlace {
  id: string;
  title: string;
  dateStart: string;
  type?: string;
  venueName?: string;
  productionId?: string;
  defaultDesigner?: SocialDesigner;
}

export interface PlanInput {
  event: PlanEvent;
  artists?: readonly PlanArtist[];
  extras?: readonly SocialExtra[];
  today: string;
  now?: string;
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function maxDate(left: string, right: string): string {
  return left > right ? left : right;
}

function minDate(left: string, right: string): string {
  return left < right ? left : right;
}

function postId(partyId: string, type: SocialPostType, key: string): string {
  return `social-${partyId}-${type}-${artistIdFromName(key)}`.slice(0, 80);
}

function dueDates(scheduledOn: string, template: SocialTemplate): { artDueOn: string; reviewDueOn: string } {
  const lead = template === 'festival' ? 5 : 3;
  return { artDueOn: addDays(scheduledOn, -lead), reviewDueOn: addDays(scheduledOn, -1) };
}

function mediumFor(type: SocialPostType): SocialPost['medium'] {
  switch (type) {
    case 'aftermovie':
      return 'motion';
    case 'save_the_date':
    case 'flyer':
    case 'artist':
    case 'extra':
    case 'lineup':
    case 'raffle':
    case 'raffle_result':
    case 'artist_call':
    case 'days_3':
    case 'timeline':
    case 'tomorrow':
    case 'today':
    case 'thank_you':
    case 'tbt':
    case 'tickets':
    case 'lot':
    case 'experience':
    case 'practical':
    case 'countdown':
    case 'setup_bts':
    case 'custom':
      return 'static';
    default: {
      const unexpected: never = type;
      return unexpected;
    }
  }
}

function kindFor(type: SocialPostType): SocialPostKind {
  switch (type) {
    case 'tomorrow':
    case 'today':
    case 'thank_you':
      return 'story';
    case 'flyer':
    case 'save_the_date':
    case 'aftermovie':
    case 'artist_call':
    case 'setup_bts':
      return 'reel';
    case 'artist':
    case 'extra':
    case 'lineup':
    case 'raffle':
    case 'raffle_result':
    case 'days_3':
    case 'timeline':
    case 'tbt':
    case 'tickets':
    case 'lot':
    case 'experience':
    case 'practical':
    case 'countdown':
    case 'custom':
      return 'feed';
    default: {
      const unexpected: never = type;
      return unexpected;
    }
  }
}

function makePost(
  input: PlanInput,
  template: SocialTemplate,
  type: SocialPostType,
  name: string,
  scheduledOn: string,
  extra: Partial<SocialPost> = {},
): SocialPost {
  const kind = extra.kind ?? kindFor(type);
  const medium = extra.medium ?? mediumFor(type);
  const timezone = partyTimezone(input.event);
  const pages = defaultInstagramPages(input.event);
  const stamp = input.now ?? `${input.today}T00:00:00.000Z`;
  const dues = dueDates(scheduledOn, template);
  return {
    id: extra.id ?? postId(input.event.id, type, name),
    version: 1,
    partyId: input.event.id,
    ...(input.event.productionId ? { productionId: input.event.productionId } : {}),
    brand: input.event.brand ?? pages[0]?.handle ?? '@tropicalnomads.events',
    accounts: pages.map((page) => page.handle),
    collabAccounts: [],
    type,
    kind,
    medium,
    name,
    scheduledOn,
    hour: extra.hour ?? suggestPostHour(input.event, kind, type),
    timezone,
    caption: extra.caption ?? '',
    status: extra.status ?? 'planned',
    designer: input.event.defaultDesigner?.name ?? '',
    ...(input.event.defaultDesigner ? { designerUserId: input.event.defaultDesigner.id } : {}),
    artDueOn: dues.artDueOn,
    reviewDueOn: dues.reviewDueOn,
    imported: extra.imported === true,
    channels: ['instagram', 'facebook'],
    createdAt: stamp,
    updatedAt: stamp,
    ...(extra.artistId ? { artistId: extra.artistId } : {}),
    ...(extra.artistName ? { artistName: extra.artistName } : {}),
    ...(extra.extraId ? { extraId: extra.extraId } : {}),
    ...(extra.captionAlt ? { captionAlt: extra.captionAlt } : {}),
    ...(extra.track ? { track: extra.track } : {}),
  };
}

function campaignStart(eventDate: string, today: string, days: number): string {
  return maxDate(addDays(eventDate, -days), today);
}

function spacedDates(start: string, end: string, count: number): string[] {
  if (count <= 0) {
    return [];
  }
  if (start >= end) {
    return Array.from({ length: count }, () => start);
  }
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const span = Math.max(1, Math.round((endMs - startMs) / 86_400_000));
  return Array.from({ length: count }, (_, index) => addDays(start, Math.round((span * (index + 1)) / (count + 1))));
}

export function generateCampaignShell(input: PlanInput): SocialPost[] {
  const template = socialTemplateFor(input.event);
  const eventDate = input.event.dateStart.slice(0, 10);
  const start = campaignStart(eventDate, input.today, template === 'festival' ? 90 : 35);
  const posts: SocialPost[] = [
    makePost(input, template, template === 'festival' ? 'save_the_date' : 'flyer', template === 'festival' ? 'Save the date' : 'Main flyer', start),
    makePost(input, template, 'tickets', 'Tickets', minDate(addDays(start, 2), addDays(eventDate, -14))),
    makePost(input, template, 'countdown', 'Countdown', addDays(eventDate, -7)),
    makePost(input, template, 'tomorrow', 'Tomorrow', addDays(eventDate, -1)),
    makePost(input, template, 'today', 'Today', eventDate),
    makePost(input, template, 'thank_you', 'Thank you', addDays(eventDate, 1)),
  ];
  return posts;
}

export function generateSocialPlan(input: PlanInput): SocialPost[] {
  const template = socialTemplateFor(input.event);
  const eventDate = input.event.dateStart.slice(0, 10);
  const start = campaignStart(eventDate, input.today, template === 'festival' ? 90 : 35);
  const posts = generateCampaignShell(input);
  const artists = [...(input.artists ?? [])];
  const artistStart = addDays(start, 1);
  const artistEnd = addDays(eventDate, template === 'festival' ? -10 : -8);
  const dates = spacedDates(artistStart, artistEnd < artistStart ? artistStart : artistEnd, artists.length);
  const ordered = artists.sort((left, right) => Number(left.headliner === true) - Number(right.headliner === true));
  ordered.forEach((artist, index) => {
    posts.push(
      makePost(input, template, 'artist', artist.name, dates[index] ?? artistStart, {
        id: postId(input.event.id, 'artist', `${artist.name}-${index + 1}`),
        artistName: artist.name,
        ...(artist.id ? { artistId: artist.id } : {}),
      }),
    );
  });
  for (const extra of input.extras ?? []) {
    posts.push(
      makePost(input, template, extra.kind === 'lot_change' ? 'lot' : 'extra', extra.name, addDays(eventDate, template === 'festival' ? -21 : -12), {
        extraId: extra.id,
      }),
    );
  }
  posts.push(makePost(input, template, 'lineup', 'Full lineup', addDays(eventDate, template === 'festival' ? -14 : -10)));
  posts.push(makePost(input, template, 'raffle', '2-ticket raffle', addDays(eventDate, -7)));
  posts.push(makePost(input, template, 'raffle_result', 'Raffle result', addDays(eventDate, -5)));
  posts.push(makePost(input, template, 'artist_call', 'Artist call', addDays(eventDate, -6)));
  posts.push(makePost(input, template, 'days_3', '3 days', addDays(eventDate, -3)));
  posts.push(makePost(input, template, 'timeline', 'Timeline', addDays(eventDate, -2)));
  posts.push(makePost(input, template, 'aftermovie', 'Aftermovie', addDays(eventDate, 4)));
  if (template === 'festival') {
    posts.push(makePost(input, template, 'lot', 'Ticket lot', addDays(start, 7)));
    posts.push(makePost(input, template, 'experience', 'Experience', addDays(eventDate, -28)));
    posts.push(makePost(input, template, 'practical', 'Practical info', addDays(eventDate, -9)));
    posts.push(makePost(input, template, 'setup_bts', 'Setup BTS', addDays(eventDate, -1)));
  }
  return posts.sort((left, right) => left.scheduledOn.localeCompare(right.scheduledOn) || left.name.localeCompare(right.name));
}

export function syncArtistPosts(
  existing: readonly SocialPost[],
  input: PlanInput,
): SocialPost[] {
  const template = socialTemplateFor(input.event);
  const next = existing.map((post) => ({ ...post }));
  const artists = input.artists ?? [];
  const names = new Set(artists.map((artist) => artist.name));
  for (const post of next) {
    if (post.type !== 'artist' || post.imported || post.status === 'posted') {
      continue;
    }
    if (post.artistName && !names.has(post.artistName) && post.status !== 'approved') {
      post.status = 'skipped';
      post.version += 1;
    }
  }
  const eventDate = input.event.dateStart.slice(0, 10);
  const start = campaignStart(eventDate, input.today, template === 'festival' ? 90 : 35);
  const missing = artists.filter((artist) => !next.some((post) => post.type === 'artist' && post.artistName === artist.name && post.status !== 'skipped'));
  const dates = spacedDates(addDays(start, 1), addDays(eventDate, -8), missing.length);
  missing.forEach((artist, index) => {
    next.push(
      makePost(input, template, 'artist', artist.name, dates[index] ?? addDays(start, 1), {
        id: postId(input.event.id, 'artist', `${artist.name}-${next.length + 1}`),
        artistName: artist.name,
        ...(artist.id ? { artistId: artist.id } : {}),
      }),
    );
  });
  return next;
}

export function postponeSocialPosts(posts: readonly SocialPost[], oldDate: string, newDate: string): SocialPost[] {
  const delta = Math.round((Date.parse(`${newDate.slice(0, 10)}T00:00:00Z`) - Date.parse(`${oldDate.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
  return posts.map((post) => {
    if (post.status === 'posted' || post.imported) {
      return post;
    }
    const scheduledOn = addDays(post.scheduledOn, delta);
    return {
      ...post,
      scheduledOn,
      artDueOn: addDays(post.artDueOn, delta),
      reviewDueOn: addDays(post.reviewDueOn, delta),
      version: post.version + 1,
    };
  });
}

export function cancelSocialPosts(posts: readonly SocialPost[]): SocialPost[] {
  return posts.filter((post) => post.status === 'posted' || post.imported);
}

export function mergeRegeneratedPlan(existing: readonly SocialPost[], generated: readonly SocialPost[]): SocialPost[] {
  const kept = existing.filter((post) => post.imported || post.status === 'posted' || post.status === 'approved'
    || post.status === 'skipped' || post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts) || post.reviewNote || post.reviewFeedback?.length);
  const keptKeys = new Set(kept.map((post) => `${post.type}:${post.artistName ?? post.name}`));
  const previous = new Map(existing.map((post) => [post.id, post]));
  const fresh = generated.filter((post) => !keptKeys.has(`${post.type}:${post.artistName ?? post.name}`)).map((post) => {
    const old = previous.get(post.id);
    if (!old) return post;
    const updated = { ...post, version: old.version + 1, createdAt: old.createdAt };
    if (!old.designerOverride) return updated;
    updated.designer = old.designer;
    updated.designerOverride = true;
    if (old.designerUserId) updated.designerUserId = old.designerUserId;
    else delete updated.designerUserId;
    return updated;
  });
  return [...kept, ...fresh];
}

export function sameDayArtistWarnings(posts: readonly SocialPost[]): { date: string; artistName: string; partyIds: string[] }[] {
  const groups = new Map<string, SocialPost[]>();
  for (const post of posts) {
    if (post.type !== 'artist' || !post.artistName || post.status === 'skipped') {
      continue;
    }
    const key = `${post.scheduledOn}:${post.artistName}`;
    const list = groups.get(key) ?? [];
    list.push(post);
    groups.set(key, list);
  }
  return [...groups.values()]
    .filter((list) => new Set(list.map((post) => post.partyId)).size > 1)
    .map((list) => ({
      date: list[0]?.scheduledOn ?? '',
      artistName: list[0]?.artistName ?? '',
      partyIds: [...new Set(list.map((post) => post.partyId))],
    }));
}

export function isPostOverdue(post: SocialPost, today: string): boolean {
  if (post.status === 'posted' || post.status === 'skipped') {
    return false;
  }
  if (post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts)) return post.scheduledOn < today;
  if (post.status === 'planned' || post.status === 'briefed' || post.status === 'changes_requested') {
    return post.artDueOn < today;
  }
  if (post.status === 'art_uploaded') {
    return post.reviewDueOn < today;
  }
  return post.scheduledOn < today;
}
