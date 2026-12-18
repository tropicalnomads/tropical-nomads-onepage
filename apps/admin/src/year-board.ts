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

export function chooseYear(years: readonly number[], requested: number | undefined, nowYear: number): number {
  if (requested !== undefined && years.includes(requested)) {
    return requested;
  }
  if (years.includes(nowYear)) {
    return nowYear;
  }
  return years[0] ?? nowYear;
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
