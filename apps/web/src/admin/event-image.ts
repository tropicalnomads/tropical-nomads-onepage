import { publicHttpsUrl } from 'tropical-nomads-shared';

export type FlyerAction = 'keep' | 'replace' | 'remove';

export function eventFlyerSrc(images: { bannerLocal?: string; small?: string; full?: string } | undefined): string | undefined {
  const localBanner = images?.bannerLocal;
  if (localBanner?.startsWith('/events/banners/')) {
    return `/catalog-assets/banners/${localBanner.slice('/events/banners/'.length)}`;
  }
  return publicHttpsUrl(images?.small) ?? uploadedEventFlyer(images?.full) ?? publicHttpsUrl(images?.full);
}

export function flyerAfter(current: string, action: FlyerAction, partyId: string): string {
  switch (action) {
    case 'keep':
      return current;
    case 'replace':
      return `/events/media/${partyId}`;
    case 'remove':
      return current.startsWith('/events/media/') ? '' : current;
    default: {
      const unexpected: never = action;
      return unexpected;
    }
  }
}

export function uploadedEventFlyer(full: string | undefined): string | undefined {
  if (full && /^\/events\/media\/[A-Za-z0-9_-]{1,80}$/.test(full)) {
    return full;
  }
  return undefined;
}
