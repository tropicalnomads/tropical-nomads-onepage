import { cookies } from 'next/headers';
import { accountCanScan } from 'tropical-nomads-shared';
import { eventRoster, visibleEvents } from 'tropical-nomads-api/check-in';
import { checkInPartyIds } from 'tropical-nomads-api/tickets';
import { ensuredGuestLists } from '@web/check-in/actions';
import { readSessionSub, sessionCookieName } from '../../src/account/session';
import { loadSnapshot } from '@web/remote-store';
import { CheckInDesk } from '@web/components/CheckInDesk';
import { CheckInGate } from '@web/components/CheckInGate';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ event?: string; q?: string; mode?: string }> }) {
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
  const partyIds = checkInPartyIds(snapshot.parties, snapshot.tickets);
  const titles = new Map(snapshot.titles);
  const allowed = new Set(visibleEvents(staff, snapshot.invites, partyIds));
  const events = snapshot.parties.filter((party) => allowed.has(party.id)).map((party) => ({
    id: party.id,
    title: titles.get(party.id) ?? party.id,
    dateStart: party.dateStart ?? '',
    ...(party.timezone ? { timezone: party.timezone } : {}),
  })).sort((left, right) => right.dateStart.localeCompare(left.dateStart));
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
  const mode = params.mode === 'people' || query !== '' ? 'people' : 'scan';
  return (
    <main className="px-5 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <CheckInDesk
          key={selected ?? 'choose'}
          events={events}
          partyId={selected}
          unavailable={eventId !== '' && !selected}
          mode={mode}
          query={query}
          sold={roster?.sold ?? []}
          guests={roster?.guests ?? []}
          lists={roster?.lists ?? []}
          admitted={(roster?.sold ?? []).filter((row) => row.state === 'checked').length + (roster?.guests ?? []).filter((row) => row.state === 'checked').length}
        />
      </div>
    </main>
  );
}
