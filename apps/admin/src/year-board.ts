export interface YearPartyFact {
  id: string;
  year: number;
  phase: 'draft' | 'published' | 'ended';
}

export interface YearSaleFact {
  partyId: string;
  status: 'pending_provider' | 'confirmed';
  currency: string;
  purpose: 'tickets' | 'shop';
  amount: number;
  tickets: number;
}

export interface YearCounts {
  parties: number;
  draft: number;
  published: number;
  ended: number;
  ticketsSold: number;
  salesEur: number;
  checkedIn: number;
}

export interface EventActivity {
  ticketsSold?: number;
  checkedIn?: number;
  attendance?: number;
  externalTicketing?: boolean;
  salesEurCents?: number;
}

export function summarizeEventActivity(rows: readonly {
  external: boolean;
  cancelled?: boolean;
  phase: YearPartyFact['phase'];
  activity?: EventActivity;
}[]) {
  let ticketsSold = 0;
  let attendance = 0;
  let salesEurCents = 0;
  let externalTickets = 0;
  let externalSalesEurCents = 0;
  let attendanceEvents = 0;
  let reportedPastEvents = 0;
  let pastTickets = 0;
  for (const row of rows) {
    if (row.external || row.cancelled || !row.activity) continue;
    const data = row.activity;
    ticketsSold += data.ticketsSold ?? 0;
    salesEurCents += data.salesEurCents ?? 0;
    if (data.externalTicketing) {
      externalTickets += data.ticketsSold ?? 0;
      externalSalesEurCents += data.salesEurCents ?? 0;
    }
    const recorded = data.attendance ?? data.checkedIn;
    if (recorded !== undefined) {
      attendance += recorded;
      attendanceEvents += 1;
    }
    if (row.phase === 'ended' && data.ticketsSold !== undefined) {
      pastTickets += data.ticketsSold;
      reportedPastEvents += 1;
    }
  }
  return {
    ticketsSold, salesEurCents, externalTickets, externalSalesEurCents, attendanceEvents, attendance, reportedPastEvents,
    averageTickets: reportedPastEvents ? pastTickets / reportedPastEvents : undefined,
  };
}

export interface CrowdSource {
  id: string;
  dateStart: string;
  city: string;
  ticketing?: 'platform' | 'external';
  ticketsSold?: number;
  attendance?: number;
}

/** Spreadsheet counts fill an event until someone chooses its ticketing source. */
export function withRecordedCrowd<T extends CrowdSource>(
  production: T,
  sheet: readonly CrowdSource[],
): T & Pick<CrowdSource, 'ticketing' | 'ticketsSold' | 'attendance'> {
  if (production.ticketing !== undefined || production.ticketsSold !== undefined || production.attendance !== undefined) {
    return production;
  }
  const day = production.dateStart.slice(0, 10);
  const city = production.city.trim().toLowerCase();
  const match =
    sheet.find((show) => show.id === production.id) ??
    sheet.find(
      (show) =>
        show.dateStart.slice(0, 10) === day &&
        show.city.trim().toLowerCase() === city &&
        (show.ticketsSold !== undefined || show.attendance !== undefined),
    );
  if (match === undefined || (match.ticketsSold === undefined && match.attendance === undefined)) {
    return production;
  }
  return {
    ...production,
    ticketing: 'external',
    ...(match.ticketsSold === undefined ? {} : { ticketsSold: match.ticketsSold }),
    ...(match.attendance === undefined ? {} : { attendance: match.attendance }),
  };
}

export function eventActivity(
  sales: readonly YearSaleFact[],
  checkedInPartyIds: readonly string[],
): ReadonlyMap<string, EventActivity> {
  const activity = new Map<string, EventActivity>();
  for (const sale of sales) {
    if (sale.status === 'confirmed' && sale.purpose === 'tickets') {
      const current = activity.get(sale.partyId) ?? {};
      activity.set(sale.partyId, {
        ...current,
        ticketsSold: (current.ticketsSold ?? 0) + sale.tickets,
        ...(sale.currency === 'EUR' ? { salesEurCents: (current.salesEurCents ?? 0) + Math.round(sale.amount * 100) } : {}),
      });
    }
  }
  for (const partyId of checkedInPartyIds) {
    const current = activity.get(partyId) ?? {};
    activity.set(partyId, { ...current, checkedIn: (current.checkedIn ?? 0) + 1 });
  }
  return activity;
}

const phases = ['draft', 'published', 'ended'] as const;

export function startYear(dateStart: string): number | undefined {
  const match = /^(\d{4})-\d{2}-\d{2}/.exec(dateStart.trim());
  const year = match?.[1];
  if (year === undefined) {
    return undefined;
  }
  const value = Number(year);
  if (!Number.isInteger(value) || value < 2000 || value > 9999) {
    return undefined;
  }
  return value;
}

export function yearsOf(years: readonly number[]): number[] {
  return [...new Set(years)].sort((left, right) => right - left);
}

export function requestedYear(value: string | string[] | undefined): number | undefined {
  const text = Array.isArray(value) ? value[0] : value;
  if (text === undefined || !/^\d{4}$/.test(text)) {
    return undefined;
  }
  return Number(text);
}

export function chooseYear(years: readonly number[], requested: number | undefined, preferredYear: number): number {
  if (requested !== undefined && years.includes(requested)) {
    return requested;
  }
  if (years.includes(preferredYear)) {
    return preferredYear;
  }
  return years[0] ?? preferredYear;
}

export function showsInYear<T extends { dateStart: string }>(shows: readonly T[], year: number): T[] {
  return shows.filter((show) => startYear(show.dateStart) === year);
}

export function summarizeYear(
  year: number,
  parties: readonly YearPartyFact[],
  sales: readonly YearSaleFact[],
  checkedInPartyIds: readonly string[],
): YearCounts {
  const inYear = parties.filter((party) => party.year === year);
  const ids = new Set(inYear.map((party) => party.id));
  const counts: YearCounts = {
    parties: inYear.length,
    draft: 0,
    published: 0,
    ended: 0,
    ticketsSold: 0,
    salesEur: 0,
    checkedIn: checkedInPartyIds.filter((partyId) => ids.has(partyId)).length,
  };
  for (const party of inYear) {
    switch (party.phase) {
      case 'draft':
      case 'published':
      case 'ended':
        counts[party.phase] += 1;
        break;
      default: {
        const unexpected: never = party.phase;
        return unexpected;
      }
    }
  }
  for (const sale of sales) {
    if (!ids.has(sale.partyId) || sale.status !== 'confirmed' || sale.currency !== 'EUR' || sale.purpose !== 'tickets') {
      continue;
    }
    counts.ticketsSold += sale.tickets;
    counts.salesEur += sale.amount;
  }
  for (const phase of phases) {
    if (counts[phase] < 0) {
      counts[phase] = 0;
    }
  }
  return counts;
}
