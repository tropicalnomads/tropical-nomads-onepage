import { redirect } from 'next/navigation';
import { visibleEvents } from 'tropical-nomads-api/check-in';
import { checkInPartyIds } from 'tropical-nomads-api/tickets';
import { loadCalendarEvents } from '@web/events/load';
import { loadSnapshot } from '@web/remote-store';
import { DeniedScreen } from '../src/components/DeniedScreen';
import { PortariaHome } from '../src/components/PortariaHome';
import { WorkspaceHome } from '../src/components/WorkspaceHome';
import { readStaff, type Staff } from '../src/staff';
import { requestedYear } from '../src/year-board';

export const dynamic = 'force-dynamic';

async function doorHome(staff: Staff) {
  const [snapshot, cards] = await Promise.all([loadSnapshot(), loadCalendarEvents()]);
  const partyIds = checkInPartyIds(snapshot.parties, snapshot.tickets);
  const allowed = new Set(visibleEvents(staff, snapshot.invites, partyIds));
  const events = cards
    .filter((card) => allowed.has(card.id))
    .map((card) => ({
      id: card.id,
      title: card.title,
      dateStart: card.dateStart,
      ...(card.dateEnd ? { dateEnd: card.dateEnd } : {}),
      ...(card.timezone ? { timezone: card.timezone } : {}),
      place: [card.venueName, card.city].filter((part) => part !== undefined && part !== '').join(', '),
    }));
  return <PortariaHome events={events} />;
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ year?: string | string[] }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied') {
    return <DeniedScreen />;
  }
  if (staff.role === 'door') {
    return await doorHome(staff);
  }
  if (staff.role === 'designer') {
    redirect('/social');
  }
  const params = await searchParams;
  const year = requestedYear(params.year);
  if (year !== undefined) {
    redirect(`/events?year=${year}`);
  }
  return <WorkspaceHome />;
}
