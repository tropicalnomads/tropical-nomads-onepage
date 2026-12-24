import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { socialCalendarFeedPath } from 'tropical-nomads-api/social-calendar';
import { loadAdminEventList } from '@web/admin/actions';
import { readPublishedJson } from '@web/published-json';
import { SocialWorkspace } from '../../src/components/SocialWorkspace';
import { SocialLoading } from '../../src/components/SocialUI';
import { loadProductionList } from '../../src/production-actions';
import { loadSocialCalendarToken, loadSocialPosts } from '../../src/social-actions';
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
  const [posts, events, calendarToken] = await Promise.all([
    loadSocialPosts(),
    loadEvents(admin),
    admin ? loadSocialCalendarToken() : Promise.resolve(undefined),
  ]);
  const visibleEvents = [...new Set(posts.map(({ partyId }) => partyId))].flatMap((id) =>
    Object.hasOwn(events, id) ? [[id, events[id]!] as const] : []);
  const host = (await headers()).get('host') ?? 'admin.tropical-nomads.com';
  const calendarUrl = calendarToken ? `${host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https'}://${host}${socialCalendarFeedPath(calendarToken)}` : undefined;
  return <SocialWorkspace posts={posts} admin={admin}
    eventTitles={Object.fromEntries(visibleEvents.map(([id, event]) => [id, event.title]))}
    eventDates={Object.fromEntries(visibleEvents.map(([id, event]) => [id, event.date]))}
    createEvents={admin ? Object.entries(events).flatMap(([id, event]) =>
      event.selectable ? [{ id, title: event.title, date: event.date }] : []) : []}
    {...(calendarUrl ? { calendarUrl } : {})} />;
}

async function loadEvents(admin: boolean): Promise<Record<string, { title: string; date: string; selectable?: boolean }>> {
  if (admin) {
    const [parties, productions] = await Promise.all([loadAdminEventList(), loadProductionList()]);
    return Object.fromEntries([
      ...productions.flatMap(({ id, partyId, title, dateStart }) => (partyId ? [id, partyId] : [id]).map((key) =>
        [key, { title, date: dateStart, selectable: key === (partyId ?? id) }] as const)),
      ...parties.flatMap(({ id, event }) => [...new Set([id, event.id, event.slug].filter(Boolean))].map((key) =>
        [key, { title: event.title, date: event.dateStart, selectable: key === id && event.external !== true }] as const)),
    ]);
  }
  const body: unknown = await readPublishedJson('/events').catch(() => undefined);
  if (!body || typeof body !== 'object' || !('events' in body) || !Array.isArray(body.events)) return {};
  return Object.fromEntries(body.events.flatMap((event: unknown) =>
    event && typeof event === 'object' && 'id' in event && typeof event.id === 'string' &&
    'title' in event && typeof event.title === 'string' ? [[event.id, {
      title: event.title,
      date: 'dateStart' in event && typeof event.dateStart === 'string' ? event.dateStart : 'date' in event && typeof event.date === 'string' ? event.date : '',
    }]] : [],
  ));
}
