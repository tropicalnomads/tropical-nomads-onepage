import { cookies } from 'next/headers';
import { accountCanScan } from 'tropical-nomads-shared';
import { eventRoster, searchRoster, visibleEvents } from 'tropical-nomads-api/check-in';
import { ensuredGuestLists } from '@web/check-in/actions';
import { readSessionSub, sessionCookieName } from '../../src/account/session';
import { loadSnapshot } from '@web/remote-store';
import { CheckInDesk } from '@web/components/CheckInDesk';
import { CheckInGate } from '@web/components/CheckInGate';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ event?: string | string[]; q?: string | string[] }> }) {
  const params = await searchParams;
  const eventId = typeof params.event === 'string' ? params.event : '';
  const query = typeof params.q === 'string' ? params.q : '';
  const jar = await cookies();
  const sub = readSessionSub(jar.get(sessionCookieName)?.value);
  if (!sub) {
    redirect('/account/sign-in');
  }
  const snapshot = await loadSnapshot();
  const profile = snapshot.accounts.profiles.find((item) => item.sub === sub);
  const staff =
    profile && profile.status === 'active' && profile.role === 'admin'
      ? { role: 'admin' as const, actorId: profile.sub }
      : profile && profile.status === 'active' && profile.role === 'door' && accountCanScan(profile)
        ? { role: 'door' as const, actorId: profile.sub }
        : undefined;
  if (!staff) {
    return (
      <main>
        <CheckInGate signedIn />
      </main>
    );
  }
  const partyIds = snapshot.parties.map((party) => party.id).filter((id) => id !== '');
  const titles = new Map(snapshot.titles);
  const events = visibleEvents(staff, snapshot.invites, partyIds).map((id) => ({ id, title: titles.get(id) ?? id }));
  const selected = events.some((event) => event.id === eventId) ? eventId : undefined;
  const guestLists = selected ? await ensuredGuestLists(selected, staff) : snapshot.guestLists;
  const roster = selected
    ? eventRoster(
        snapshot.accounts,
        snapshot.invites,
        guestLists,
        snapshot.tickets,
        snapshot.orders,
        snapshot.traces,
        snapshot.checkIns,
        staff,
        selected,
        partyIds,
      )
    : undefined;
  const shown = roster && query.trim() !== '' ? searchRoster(roster, query, snapshot.accounts, snapshot.tickets) : roster;
  return (
    <main className="px-5 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <CheckInDesk
          events={events}
          partyId={selected}
          query={query}
          sold={shown?.sold ?? []}
          guests={shown?.guests ?? []}
          lists={roster?.lists ?? []}
        />
      </div>
    </main>
  );
}
