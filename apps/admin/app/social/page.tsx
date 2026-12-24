import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { loadAdminEventList } from '@web/admin/actions';
import { readPublishedJson } from '@web/published-json';
import { SocialWorkspace } from '../../src/components/SocialWorkspace';
import { SocialLoading } from '../../src/components/SocialUI';
import { loadProductionList } from '../../src/production-actions';
import { loadSocialPosts } from '../../src/social-actions';
import { readStaff } from '../../src/staff';

export const dynamic = 'force-dynamic';

export default async function SocialPage() {
  const staff = await readStaff();
  if (staff === 'signed-out') redirect('/account/sign-in');
  if (staff === 'denied' || staff.role === 'door') redirect('/');
  return (
    <Suspense fallback={<SocialLoading />}>
      <SocialBoard admin={staff.role === 'admin'} />
    </Suspense>
  );
}

async function SocialBoard({ admin }: { admin: boolean }) {
  const [posts, titles] = await Promise.all([loadSocialPosts(), loadEventTitles(admin)]);
  const visibleTitles = Object.fromEntries(posts.flatMap(({ partyId }) => Object.hasOwn(titles, partyId) ? [[partyId, titles[partyId]]] : []));
  return <SocialWorkspace posts={posts} admin={admin} eventTitles={visibleTitles} />;
}

async function loadEventTitles(admin: boolean): Promise<Record<string, string>> {
  if (admin) {
    const [parties, productions] = await Promise.all([loadAdminEventList(), loadProductionList()]);
    return Object.fromEntries([
      ...productions.flatMap(({ id, partyId, title }) => partyId ? [[id, title], [partyId, title]] : [[id, title]]),
      ...parties.flatMap(({ event }) => event.slug ? [[event.slug, event.title]] : []),
      ...parties.flatMap(({ id, event }) => [[id, event.title], [event.id, event.title]]),
    ]);
  }
  const body: unknown = await readPublishedJson('/events').catch(() => undefined);
  if (!body || typeof body !== 'object' || !('events' in body) || !Array.isArray(body.events)) return {};
  return Object.fromEntries(body.events.flatMap((event: unknown) =>
    event && typeof event === 'object' && 'id' in event && typeof event.id === 'string' &&
    'title' in event && typeof event.title === 'string' ? [[event.id, event.title]] : [],
  ));
}
