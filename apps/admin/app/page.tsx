import { redirect } from 'next/navigation';
import { visibleEvents } from 'tropical-nomads-api/check-in';
import type { AdminOrderView } from 'tropical-nomads-api/orders';
import { eventBoardDetails, eventPhase, eventTicketSummary } from '@web/admin/event-board';
import { loadAdminEventList } from '@web/admin/actions';
import { loadCalendarEvents } from '@web/events/load';
import { loadAllOrders } from '@web/orders/load';
import { loadSnapshot } from '@web/remote-store';
import { DeniedScreen } from '../src/components/DeniedScreen';
import { PortariaHome } from '../src/components/PortariaHome';
import { YearHome, type YearPartyRow } from '../src/components/YearHome';
import { readStaff, type Staff } from '../src/staff';
import { chooseYear, startYear, summarizeYear, yearsOf, type YearSaleFact } from '../src/year-board';

export const dynamic = 'force-dynamic';

function requestedYear(value: string | string[] | undefined): number | undefined {
  const text = Array.isArray(value) ? value[0] : value;
  if (text === undefined || !/^\d{4}$/.test(text)) {
    return undefined;
  }
  return Number(text);
}

function ticketSales(orders: readonly AdminOrderView[]): YearSaleFact[] {
  const facts: YearSaleFact[] = [];
  for (const order of orders) {
    const lines = order.lines.filter((line) => line.kind === 'ticket' && typeof line.partyId === 'string' && line.partyId !== '');
    const partyIds = [...new Set(lines.map((line) => line.partyId))];
    const partyId = partyIds.length === 1 ? partyIds[0] : undefined;
    if (partyId === undefined) {
      continue;
    }
    facts.push({
      partyId,
      status: order.status,
      currency: order.currency,
      purpose: order.purpose,
      amount: order.amount,
      tickets: lines.reduce((sum, line) => sum + line.quantity, 0),
    });
  }
  return facts;
}

async function doorHome(staff: Staff) {
  const [snapshot, cards] = await Promise.all([loadSnapshot(), loadCalendarEvents()]);
  const partyIds = snapshot.parties.map((party) => party.id).filter((id) => id !== '');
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
  const params = await searchParams;
  const now = new Date();
  const [parties, orders, snapshot] = await Promise.all([loadAdminEventList(), loadAllOrders(), loadSnapshot()]);
  const facts = parties.flatMap((party) => {
    if (party.event.external === true) {
      return [];
    }
    const year = startYear(party.event.dateStart);
    return year === undefined ? [] : [{ id: party.id, year, phase: eventPhase(party, now) }];
  });
  const years = yearsOf(
    parties.flatMap((party) => {
      const year = startYear(party.event.dateStart);
      return year === undefined ? [] : [year];
    }),
  );
  const year = chooseYear(years, requestedYear(params.year), now.getUTCFullYear());
  const shownYears = years.length === 0 ? [year] : years;
  const totals = summarizeYear(
    year,
    facts,
    ticketSales(orders),
    snapshot.checkIns.filter((checkIn) => checkIn.result === 'accepted').map((checkIn) => checkIn.partyId),
  );
  const lists = new Map<string, string[]>();
  for (const list of snapshot.guestLists) {
    const names = lists.get(list.partyId) ?? [];
    names.push(list.name);
    lists.set(list.partyId, names);
  }
  const rows: YearPartyRow[] = parties.flatMap((party) => {
    if (startYear(party.event.dateStart) !== year) {
      return [];
    }
    const details = eventBoardDetails(party, 'en', now);
    const summary = eventTicketSummary(party.event.offers);
    const tickets = summary === undefined ? '' : `${summary.typeCount} · €${summary.lowestEuro}`;
    return [
      {
        id: party.id,
        title: party.event.title,
        dateStart: party.event.dateStart,
        ...(party.event.dateEnd ? { dateEnd: party.event.dateEnd } : {}),
        ...(party.event.timezone ? { timezone: party.event.timezone } : {}),
        place: details.place,
        lineup: details.lineup,
        phase: details.phase,
        tickets,
        lists: (lists.get(party.id) ?? []).join(', '),
        external: party.event.external === true,
      },
    ];
  });
  return <YearHome years={shownYears} year={year} totals={totals} rows={rows} />;
}
