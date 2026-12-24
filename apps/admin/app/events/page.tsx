import { redirect } from 'next/navigation';
import { eventBoardDetails, eventPhase } from '@web/admin/event-board';
import { eventFlyerSrc } from '@web/admin/event-image';
import { loadAdminEventList } from '@web/admin/actions';
import { loadAllOrders } from '@web/orders/load';
import { loadSnapshot } from '@web/remote-store';
import { formatMoney, settleShow, type Production } from 'tropical-nomads-shared';
import type { AdminOrderView } from 'tropical-nomads-api/orders';
import { YearHome, type YearPartyRow } from '../../src/components/YearHome';
import { loadProductionList, syncSheetShowNames } from '../../src/production-actions';
import { namedParties, showPlans } from '../../src/show-names';
import { readStaff } from '../../src/staff';
import { sheetOverview } from 'tropical-nomads-api/sheet-overview';
import { upcomingSpotlight } from '../../src/upcoming';
import { chooseYear, eventActivity, requestedYear, startYear, summarizeEventActivity, summarizeYear, withRecordedCrowd, yearsOf, type EventActivity, type YearSaleFact } from '../../src/year-board';

export const dynamic = 'force-dynamic';

function cityOf(venue: unknown): string {
  if (typeof venue !== 'object' || venue === null || Array.isArray(venue)) {
    return '';
  }
  const city = (venue as { city?: unknown }).city;
  return typeof city === 'string' ? city : '';
}

function moneyOf(production: Production): YearPartyRow['finance'] {
  const actual = production.lines.filter((line) => line.actualCents !== undefined);
  const hasIncome = actual.some((line) => line.kind === 'inflow');
  const hasCosts = actual.some((line) => line.kind === 'outflow');
  if (!hasIncome && !hasCosts) {
    return undefined;
  }
  const settled = settleShow(production);
  return {
    currency: production.currency,
    resultCents: settled.realResultCents,
    ...(hasIncome ? { incomeCents: settled.realInCents } : {}),
    ...(hasCosts ? { costCents: settled.realOutCents } : {}),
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

function eventMetrics(production: Production | undefined, platform: EventActivity | undefined, finance: YearPartyRow['finance']): EventActivity | undefined {
  if (production?.ticketing === 'external') {
    return {
      externalTicketing: true,
      ...(production.ticketsSold === undefined ? {} : { ticketsSold: production.ticketsSold }),
      ...(production.attendance === undefined ? {} : { attendance: production.attendance }),
      ...(finance?.currency === 'EUR' && finance.incomeCents !== undefined ? { salesEurCents: finance.incomeCents } : {}),
    };
  }
  if (platform === undefined && production?.ticketsSold === undefined && production?.attendance === undefined) {
    return undefined;
  }
  return {
    ...(platform?.ticketsSold === undefined
      ? production?.ticketsSold === undefined
        ? {}
        : { ticketsSold: production.ticketsSold }
      : { ticketsSold: platform.ticketsSold }),
    ...platform,
    ...(production?.attendance === undefined ? {} : { attendance: production.attendance }),
  };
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
  if (typeof staff !== 'string' && staff.role === 'designer') {
    redirect('/social');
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
  const productions = (await syncSheetShowNames(loadedProductions, namedParties(parties))).map((production) => withRecordedCrowd(production, sheetOverview));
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
  const sales = ticketSales(orders);
  const checkIns = snapshot.checkIns.filter((checkIn) => checkIn.result === 'accepted').map((checkIn) => checkIn.partyId);
  const activity = eventActivity(sales, checkIns);
  const catalog: YearPartyRow[] = parties.map((party) => {
    const details = eventBoardDetails(party, 'en', now);
    const city = cityOf(party.event.venue);
    const production = party.event.external === true ? undefined : matchProduction(productions, party.id, party.event.dateStart, city);
    const finance = production === undefined ? undefined : moneyOf(production);
    const metrics = party.event.external === true ? undefined : eventMetrics(production, activity.get(party.id), finance);
    const flyerSrc = eventFlyerSrc(party.event.images);
    return {
      id: party.id,
      title: party.event.title,
      dateStart: party.event.dateStart,
      ...(party.event.dateEnd ? { dateEnd: party.event.dateEnd } : {}),
      ...(party.event.timezone ? { timezone: party.event.timezone } : {}),
      place: details.place,
      phase: details.phase,
      external: party.event.external === true,
      ...(production?.status === 'cancelled' ? { cancelled: true } : {}),
      ...(flyerSrc === undefined ? {} : { flyerSrc }),
      ...(metrics === undefined ? {} : { activity: metrics }),
      ...(finance === undefined ? {} : { finance }),
    };
  });
  const nextYear = startYear(upcomingSpotlight(catalog, now)?.next.show.dateStart ?? '');
  const year = chooseYear(years, requestedYear(params.year), nextYear ?? now.getUTCFullYear());
  const shownYears = years.length === 0 ? [year] : years;
  const totals = summarizeYear(year, facts, sales, checkIns);
  const rows = catalog.filter((row) => startYear(row.dateStart) === year);
  const loose: YearPartyRow[] = productions.flatMap((production) => {
    const plan = plans.get(production.id);
    if (startYear(production.dateStart) !== year || plan?.listed !== true) {
      return [];
    }
    const finance = moneyOf(production);
    const metrics = eventMetrics(production, undefined, finance);
    return [
      {
        id: production.id,
        title: plan.title,
        dateStart: production.dateStart,
        place: [production.venueName, production.city].filter((part) => part !== '').join(', '),
        phase: 'ended',
        external: false,
        ...(metrics === undefined ? {} : { activity: metrics }),
        ...(production.status === 'cancelled' ? { cancelled: true } : {}),
        productionHref: `/production/${production.id}`,
        ...(finance === undefined ? {} : { finance }),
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
      performance={summarizeEventActivity([...rows, ...loose])}
      rows={rows}
      schedule={catalog}
      now={now.toISOString()}
      loose={loose}
      {...(yearResult !== undefined ? { yearResult, yearResultCents } : {})}
    />
  );
}
