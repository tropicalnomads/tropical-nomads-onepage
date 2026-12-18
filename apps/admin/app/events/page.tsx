import { redirect } from 'next/navigation';
import { eventBoardDetails, eventPhase, eventTicketSummary } from '@web/admin/event-board';
import { loadAdminEventList } from '@web/admin/actions';
import { loadAllOrders } from '@web/orders/load';
import { loadSnapshot } from '@web/remote-store';
import { formatMoney, settleShow, type Production } from 'tropical-nomads-shared';
import type { AdminOrderView } from 'tropical-nomads-api/orders';
import { YearHome, type YearPartyRow } from '../../src/components/YearHome';
import { loadProductionList, syncSheetShowNames } from '../../src/production-actions';
import { namedParties, showPlans } from '../../src/show-names';
import { readStaff } from '../../src/staff';
import { chooseYear, requestedYear, startYear, summarizeYear, yearsOf, type YearSaleFact } from '../../src/year-board';

export const dynamic = 'force-dynamic';

function cityOf(venue: unknown): string {
  if (typeof venue !== 'object' || venue === null || Array.isArray(venue)) {
    return '';
  }
  const city = (venue as { city?: unknown }).city;
  return typeof city === 'string' ? city : '';
}

function moneyOf(production: Production): { result: string; resultCents: number; short: string } {
  const settled = settleShow(production);
  return {
    result: formatMoney(settled.realResultCents, production.currency),
    resultCents: settled.realResultCents,
    short: settled.wallets
      .filter((wallet) => wallet.balanceCents < 0)
      .map((wallet) => `${wallet.name} ${formatMoney(wallet.balanceCents, production.currency)}`)
      .join(' · '),
  };
}

function matchProduction(productions: readonly Production[], partyId: string, dateStart: string, city: string): Production | undefined {
  const linked = productions.find((item) => item.partyId === partyId);
  if (linked) {
    return linked;
  }
  return productions.find(
    (item) => item.partyId === undefined && item.dateStart.slice(0, 10) === dateStart.slice(0, 10) && item.city.toLowerCase() === city.toLowerCase(),
  );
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

export default async function EventsOverviewPage({ searchParams }: { searchParams: Promise<{ year?: string | string[] }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const params = await searchParams;
  const now = new Date();
  const [parties, orders, snapshot, loadedProductions] = await Promise.all([
    loadAdminEventList(),
    loadAllOrders(),
    loadSnapshot(),
    loadProductionList(),
  ]);
  const productions = await syncSheetShowNames(loadedProductions, namedParties(parties));
  const plans = new Map(showPlans(productions, parties).map((plan) => [plan.id, plan]));
  const facts = parties.flatMap((party) => {
    if (party.event.external === true) {
      return [];
    }
    const year = startYear(party.event.dateStart);
    return year === undefined ? [] : [{ id: party.id, year, phase: eventPhase(party, now) }];
  });
  const years = yearsOf([
    ...parties.flatMap((party) => {
      const year = startYear(party.event.dateStart);
      return year === undefined ? [] : [year];
    }),
    ...productions.flatMap((production) => {
      const year = startYear(production.dateStart);
      return year === undefined ? [] : [year];
    }),
  ]);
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
  const catalog: YearPartyRow[] = parties.flatMap((party) => {
    const details = eventBoardDetails(party, 'en', now);
    const summary = eventTicketSummary(party.event.offers);
    const tickets = summary === undefined ? '' : `${summary.typeCount} · €${summary.lowestEuro}`;
    const city = cityOf(party.event.venue);
    const production = party.event.external === true ? undefined : matchProduction(productions, party.id, party.event.dateStart, city);
    const shared = {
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
    };
    if (production === undefined) {
      return [shared];
    }
    const money = moneyOf(production);
    return [
      {
        ...shared,
        productionHref: `/production/${production.id}`,
        result: money.result,
        resultCents: money.resultCents,
        ...(money.short ? { short: money.short } : {}),
      },
    ];
  });
  const rows = catalog.filter((row) => startYear(row.dateStart) === year);
  const loose: YearPartyRow[] = productions.flatMap((production) => {
    const plan = plans.get(production.id);
    if (startYear(production.dateStart) !== year || plan?.listed !== true) {
      return [];
    }
    const money = moneyOf(production);
    return [
      {
        id: production.id,
        title: plan.title,
        dateStart: production.dateStart,
        place: [production.venueName, production.city].filter((part) => part !== '').join(', '),
        lineup: '',
        phase: 'ended',
        tickets: '',
        lists: '',
        external: false,
        ...(production.status === 'cancelled' ? { cancelled: true } : {}),
        productionHref: `/production/${production.id}`,
        result: money.result,
        resultCents: money.resultCents,
        ...(money.short ? { short: money.short } : {}),
      },
    ];
  });
  const yearResultCents = productions.reduce((sum, production) => {
    if (production.currency !== 'EUR' || startYear(production.dateStart) !== year) {
      return sum;
    }
    return sum + settleShow(production).realResultCents;
  }, 0);
  const yearResult = productions.some((production) => production.currency === 'EUR' && startYear(production.dateStart) === year)
    ? formatMoney(yearResultCents, 'EUR')
    : undefined;
  return (
    <YearHome
      years={shownYears}
      year={year}
      totals={totals}
      rows={rows}
      schedule={catalog}
      now={now.toISOString()}
      loose={loose}
      {...(yearResult !== undefined ? { yearResult, yearResultCents } : {})}
    />
  );
}
