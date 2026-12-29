import { eventPart } from './event-parts.ts';

export type MutationFailure = 'conflict' | 'invalid' | 'failed';
export type MutationReply = { path: string } | { error: MutationFailure };

export function mutationFailure(error: unknown, domain: 'production' | 'bookings'): MutationFailure {
  const message = error instanceof Error ? error.message : '';
  if (message === `${domain} was changed`) return 'conflict';
  if (message === `${domain} was not saved` || message === 'payload is too large') return 'invalid';
  return 'failed';
}

function part(url: URL) {
  return eventPart(url.searchParams.get('part') ??
    (url.pathname.startsWith('/production/') ? url.searchParams.get('section') : null) ?? undefined);
}

export function mutationNavigation(current: URL, path: string):
  | { kind: 'refresh' }
  | { kind: 'push'; href: string; scroll: boolean }
  | undefined {
  if (!path.startsWith('/') || path.startsWith('//')) return undefined;
  const target = new URL(path, current);
  if (target.origin !== current.origin) return undefined;
  const sameView = target.pathname === current.pathname && part(target) === part(current);
  if (sameView && target.search === current.search && !target.hash) return { kind: 'refresh' };
  return {
    kind: 'push',
    href: `${target.pathname}${target.search}${target.hash}`,
    scroll: !sameView,
  };
}
