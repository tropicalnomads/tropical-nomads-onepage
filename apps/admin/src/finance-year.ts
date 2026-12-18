import {
  costCategories,
  productionCurrencies,
  scenarioTotals,
  settleShow,
  type CostCategory,
  type Production,
  type ProductionCurrency,
  type ProductionStatus,
} from 'tropical-nomads-shared';
import { startYear } from './year-board.ts';

export type FinanceScope = 'held' | 'all';
export const financeViews = ['overview', 'parties', 'cities', 'costs'] as const;
export type FinanceView = (typeof financeViews)[number];

export interface FinanceTicketOrder {
  status: string;
  purpose: string;
  lines: readonly { kind: string; partyId?: string; quantity: number }[];
}

export interface FinanceShowInput {
  production: Production;
  href: string;
  orderHeads: number;
}

export interface FinanceSpotlight {
  id: string;
  title: string;
  resultCents: number;
  href: string;
}

export interface FinanceParty {
  id: string;
  title: string;
  dateStart: string;
  city: string;
  currency: ProductionCurrency;
  held: boolean;
  heads: number;
  revenueCents: number;
  expenseCents: number;
  resultCents: number;
  runningCents: number;
  faceCents: number | undefined;
  href: string;
}

export interface FinanceCity {
  city: string;
  shows: number;
  heads: number;
  revenueCents: number;
  expenseCents: number;
  resultCents: number;
}

export interface FinanceCategoryParty {
  id: string;
  title: string;
  cents: number;
  href: string;
}

export interface FinanceCategory {
  category: CostCategory;
  cents: number;
  share: number;
  top: FinanceCategoryParty;
  parties: readonly FinanceCategoryParty[];
}

export interface FinanceUncategorized {
  cents: number;
  share: number;
  top: FinanceCategoryParty;
  parties: readonly FinanceCategoryParty[];
}

export interface FinanceBook {
  currency: ProductionCurrency;
  revenueCents: number;
  expenseCents: number;
  resultCents: number;
  shows: number;
  heads: number;
  margin: number | undefined;
  averageTicketCents: number | undefined;
  best: FinanceSpotlight | undefined;
  worst: FinanceSpotlight | undefined;
  parties: readonly FinanceParty[];
  cities: readonly FinanceCity[];
  categories: readonly FinanceCategory[];
  uncategorized: FinanceUncategorized | undefined;
}

export interface FinanceYear {
  year: number;
  scope: FinanceScope;
  upcomingCount: number;
  euro: FinanceBook;
  others: readonly FinanceBook[];
}

interface DraftParty {
  id: string;
  title: string;
  dateStart: string;
  city: string;
  currency: ProductionCurrency;
  held: boolean;
  heads: number;
  revenueCents: number;
  expenseCents: number;
  resultCents: number;
  faceCents: number | undefined;
  href: string;
  categoryCents: ReadonlyMap<CostCategory, number>;
  uncategorizedCents: number;
  order: number;
}

export function financeScope(value: string | string[] | undefined): FinanceScope {
  const text = Array.isArray(value) ? value[0] : value;
  return text === 'all' ? 'all' : 'held';
}

export function financeCity(value: string | string[] | undefined): string | undefined {
  const text = (Array.isArray(value) ? value[0] : value)?.trim();
  if (text === undefined || text === '') {
    return undefined;
  }
  return text;
}

export function financeView(value: string | string[] | undefined, city?: string): FinanceView {
  const text = Array.isArray(value) ? value[0] : value;
  return financeViews.find((view) => view === text) ?? (city ? 'parties' : 'overview');
}

export function financeHref(year: number, scope: FinanceScope, city?: string, view?: FinanceView): string {
  const params = new URLSearchParams();
  params.set('year', String(year));
  switch (scope) {
    case 'held':
      break;
    case 'all':
      params.set('scope', 'all');
      break;
    default: {
      const unexpected: never = scope;
      return unexpected;
    }
  }
  if (city !== undefined && city !== '') {
    params.set('city', city);
  }
  if (view !== undefined && view !== financeView(undefined, city)) {
    params.set('view', view);
  }
  return `/finances?${params.toString()}`;
}

export function ticketHeadsByParty(orders: readonly FinanceTicketOrder[]): ReadonlyMap<string, number> {
  const heads = new Map<string, number>();
  for (const order of orders) {
    if (order.status !== 'confirmed' || order.purpose !== 'tickets') {
      continue;
    }
    for (const line of order.lines) {
      if (line.kind !== 'ticket' || line.partyId === undefined || line.partyId === '') {
        continue;
      }
      if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
        continue;
      }
      heads.set(line.partyId, (heads.get(line.partyId) ?? 0) + line.quantity);
    }
  }
  return heads;
}

export function buildFinanceYear(input: {
  year: number;
  now: Date;
  scope: FinanceScope;
  shows: readonly FinanceShowInput[];
}): FinanceYear {
  const drafts: DraftParty[] = [];
  let upcomingCount = 0;
  for (const show of input.shows) {
    const production = show.production;
    if (startYear(production.dateStart) !== input.year || !Number.isFinite(Date.parse(production.dateStart))) {
      continue;
    }
    if (isCancelled(production.status)) {
      continue;
    }
    const held = Date.parse(production.dateStart) <= input.now.getTime();
    if (!held) {
      upcomingCount += 1;
    }
    if (!includeShow(held, input.scope)) {
      continue;
    }
    drafts.push(draftParty(show, held, drafts.length));
  }
  drafts.sort((left, right) => compareShows(left, right));
  for (let index = 0; index < drafts.length; index += 1) {
    const party = drafts[index];
    if (party !== undefined) {
      party.order = index;
    }
  }
  return {
    year: input.year,
    scope: input.scope,
    upcomingCount,
    euro: bookFor(drafts, 'EUR'),
    others: productionCurrencies.flatMap((currency) => {
      switch (currency) {
        case 'EUR':
          return [];
        case 'GBP': {
          const book = bookFor(drafts, 'GBP');
          return book.shows === 0 ? [] : [book];
        }
        default: {
          const unexpected: never = currency;
          return unexpected;
        }
      }
    }),
  };
}

function includeShow(held: boolean, scope: FinanceScope): boolean {
  switch (scope) {
    case 'held':
      return held;
    case 'all':
      return true;
    default: {
      const unexpected: never = scope;
      return unexpected;
    }
  }
}

function isCancelled(status: ProductionStatus): boolean {
  switch (status) {
    case 'cancelled':
      return true;
    case 'planning':
    case 'booked':
    case 'done':
      return false;
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function compareShows(left: Pick<DraftParty, 'dateStart' | 'id'>, right: Pick<DraftParty, 'dateStart' | 'id'>): number {
  const delta = Date.parse(left.dateStart) - Date.parse(right.dateStart);
  if (delta !== 0) {
    return delta;
  }
  if (left.id < right.id) {
    return -1;
  }
  if (left.id > right.id) {
    return 1;
  }
  return 0;
}

function draftParty(show: FinanceShowInput, held: boolean, order: number): DraftParty {
  const production = show.production;
  const settled = settleShow(production);
  const attendance = headcount(production, show.orderHeads);
  const categoryCents = new Map<CostCategory, number>();
  let categorized = 0;
  for (const category of settled.categories) {
    if (category.realCents === 0) {
      continue;
    }
    categoryCents.set(category.category, category.realCents);
    categorized += category.realCents;
  }
  return {
    id: production.id,
    title: production.title,
    dateStart: production.dateStart,
    city: production.city.trim(),
    currency: production.currency,
    held,
    heads: attendance.heads,
    revenueCents: settled.realInCents,
    expenseCents: settled.realOutCents,
    resultCents: settled.realResultCents,
    faceCents: attendance.faceCents,
    href: show.href,
    categoryCents,
    uncategorizedCents: settled.realOutCents - categorized,
    order,
  };
}

/** Actual ticket scenarios win, then confirmed orders, then tickets recorded from an external seller. */
function headcount(production: Production, orderHeads: number): { heads: number; faceCents: number | undefined } {
  let heads = 0;
  let faceCents = 0;
  for (const scenario of production.scenarios) {
    switch (scenario.kind) {
      case 'actual': {
        const totals = scenarioTotals(scenario);
        heads += totals.heads;
        faceCents += totals.cents;
        break;
      }
      case 'projection':
        break;
      default: {
        const unexpected: never = scenario.kind;
        return unexpected;
      }
    }
  }
  if (heads > 0) {
    return { heads, faceCents: faceCents > 0 ? faceCents : undefined };
  }
  const orders = Number.isInteger(orderHeads) && orderHeads > 0 ? orderHeads : 0;
  if (orders > 0) {
    return { heads: orders, faceCents: undefined };
  }
  const recorded = production.ticketsSold;
  if (recorded !== undefined && recorded > 0) {
    return { heads: recorded, faceCents: undefined };
  }
  return { heads: 0, faceCents: undefined };
}

function bookFor(drafts: readonly DraftParty[], currency: ProductionCurrency): FinanceBook {
  const shows = drafts.filter((party) => party.currency === currency);
  let runningCents = 0;
  const parties: FinanceParty[] = shows.map((party) => {
    runningCents += party.resultCents;
    return {
      id: party.id,
      title: party.title,
      dateStart: party.dateStart,
      city: party.city,
      currency: party.currency,
      held: party.held,
      heads: party.heads,
      revenueCents: party.revenueCents,
      expenseCents: party.expenseCents,
      resultCents: party.resultCents,
      runningCents,
      faceCents: party.faceCents,
      href: party.href,
    };
  });
  const revenueCents = parties.reduce((sum, party) => sum + party.revenueCents, 0);
  const expenseCents = parties.reduce((sum, party) => sum + party.expenseCents, 0);
  const resultCents = parties.reduce((sum, party) => sum + party.resultCents, 0);
  const heads = parties.reduce((sum, party) => sum + party.heads, 0);
  const ends = extremes(parties);
  const grouped = groupSpend(shows, expenseCents);
  return {
    currency,
    revenueCents,
    expenseCents,
    resultCents,
    shows: parties.length,
    heads,
    margin: revenueCents === 0 ? undefined : resultCents / revenueCents,
    averageTicketCents: heads === 0 ? undefined : Math.round(revenueCents / heads),
    best: ends.best,
    worst: ends.worst,
    parties,
    cities: groupCities(parties),
    categories: grouped.categories,
    uncategorized: grouped.uncategorized,
  };
}

function extremes(parties: readonly FinanceParty[]): { best: FinanceSpotlight | undefined; worst: FinanceSpotlight | undefined } {
  const first = parties[0];
  const last = parties[parties.length - 1];
  if (first === undefined || last === undefined || parties.length < 2) {
    return { best: undefined, worst: undefined };
  }
  let best = first;
  let worst = last;
  for (const party of parties) {
    if (party.resultCents > best.resultCents) {
      best = party;
    }
    if (party.resultCents < worst.resultCents) {
      worst = party;
    }
  }
  return { best: spotlight(best), worst: spotlight(worst) };
}

function spotlight(party: FinanceParty): FinanceSpotlight {
  return { id: party.id, title: party.title, resultCents: party.resultCents, href: party.href };
}

function groupCities(parties: readonly FinanceParty[]): FinanceCity[] {
  const cities = new Map<string, FinanceCity>();
  for (const party of parties) {
    const key = party.city.toLowerCase();
    const current = cities.get(key) ?? { city: party.city, shows: 0, heads: 0, revenueCents: 0, expenseCents: 0, resultCents: 0 };
    current.shows += 1;
    current.heads += party.heads;
    current.revenueCents += party.revenueCents;
    current.expenseCents += party.expenseCents;
    current.resultCents += party.resultCents;
    cities.set(key, current);
  }
  return [...cities.values()].sort((left, right) => left.resultCents - right.resultCents || right.shows - left.shows || left.city.localeCompare(right.city));
}

function groupSpend(shows: readonly DraftParty[], expenseCents: number): { categories: FinanceCategory[]; uncategorized: FinanceUncategorized | undefined } {
  const buckets = new Map<CostCategory, SpendParty[]>();
  const uncategorized: SpendParty[] = [];
  for (const show of shows) {
    for (const [category, cents] of show.categoryCents) {
      if (cents === 0) {
        continue;
      }
      const bucket = buckets.get(category) ?? [];
      bucket.push(spendParty(show, cents));
      buckets.set(category, bucket);
    }
    if (show.uncategorizedCents !== 0) {
      uncategorized.push(spendParty(show, show.uncategorizedCents));
    }
  }
  const categories = [...buckets.entries()].flatMap(([category, parties]) => {
    const ranked = rankSpend(parties);
    const top = ranked[0];
    if (top === undefined) {
      return [];
    }
    const cents = ranked.reduce((sum, party) => sum + party.cents, 0);
    if (cents === 0) {
      return [];
    }
    return [{ category, cents, share: shareOf(cents, expenseCents), top: listed(top), parties: ranked.map(listed) }];
  });
  categories.sort((left, right) => right.cents - left.cents || costCategories.indexOf(left.category) - costCategories.indexOf(right.category));
  const rankedUncategorized = rankSpend(uncategorized);
  const top = rankedUncategorized[0];
  const uncategorizedCents = rankedUncategorized.reduce((sum, party) => sum + party.cents, 0);
  return {
    categories,
    uncategorized: top === undefined ? undefined : {
      cents: uncategorizedCents,
      share: shareOf(uncategorizedCents, expenseCents),
      top: listed(top),
      parties: rankedUncategorized.map(listed),
    },
  };
}

interface SpendParty {
  id: string;
  title: string;
  cents: number;
  href: string;
  order: number;
}

function spendParty(show: DraftParty, cents: number): SpendParty {
  return { id: show.id, title: show.title, cents, href: show.href, order: show.order };
}

function rankSpend(parties: readonly SpendParty[]): SpendParty[] {
  return [...parties].sort((left, right) => right.cents - left.cents || left.order - right.order);
}

function listed(party: SpendParty): FinanceCategoryParty {
  return { id: party.id, title: party.title, cents: party.cents, href: party.href };
}

function shareOf(cents: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return cents / total;
}
