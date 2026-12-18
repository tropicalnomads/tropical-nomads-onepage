export const workspacePaths = { events: '/events', bookings: '/bookings' } as const;
export type WorkArea = keyof typeof workspacePaths;

export type AdminSection = 'overview' | 'finances' | 'catalog' | 'artists' | 'shop' | 'orders' | 'scan' | 'parties' | 'tours';

function within(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

export function adminLocation(pathname: string): { area: WorkArea; section: AdminSection; eventDetail: boolean } | null {
  if (within(pathname, '/bookings/parties')) return { area: 'bookings', section: 'parties', eventDetail: false };
  if (within(pathname, '/bookings/tours')) return { area: 'bookings', section: 'tours', eventDetail: false };
  if (within(pathname, '/bookings/artists')) return { area: 'bookings', section: 'artists', eventDetail: false };
  if (within(pathname, workspacePaths.bookings)) return { area: 'bookings', section: 'overview', eventDetail: false };
  if (within(pathname, workspacePaths.events)) return { area: 'events', section: 'overview', eventDetail: false };
  if (within(pathname, '/finances')) return { area: 'events', section: 'finances', eventDetail: false };
  if (within(pathname, '/admin/events') || within(pathname, '/production')) {
    const eventDetail = /^\/(?:admin\/events|production)\/(?!new(?:\/|$))[^/]+/.test(pathname);
    return { area: 'events', section: 'catalog', eventDetail };
  }
  if (within(pathname, '/admin/artists')) return { area: 'events', section: 'artists', eventDetail: false };
  if (within(pathname, '/admin/shop') || within(pathname, '/admin/shops')) return { area: 'events', section: 'shop', eventDetail: false };
  if (within(pathname, '/admin/orders')) return { area: 'events', section: 'orders', eventDetail: false };
  if (within(pathname, '/check-in')) return { area: 'events', section: 'scan', eventDetail: false };
  return null;
}
