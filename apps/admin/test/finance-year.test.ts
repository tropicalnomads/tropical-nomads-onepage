import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emptyProduction, type MoneyLine, type Production, type ProductionCurrency } from 'tropical-nomads-shared';
import {
  buildFinanceYear,
  financeCity,
  financeHref,
  financeScope,
  financeView,
  ticketHeadsByParty,
  type FinanceShowInput,
} from '../src/finance-year.ts';

const now = new Date('2026-07-01T12:00:00.000Z');

function show(input: {
  id: string;
  dateStart: string;
  city?: string;
  currency?: ProductionCurrency;
  title?: string;
  status?: Production['status'];
  partyId?: string;
}): Production {
  const production = emptyProduction({
    id: input.id,
    title: input.title ?? input.id,
    dateStart: input.dateStart,
    city: input.city ?? 'Dublin',
    venueName: 'Hall',
    currency: input.currency ?? 'EUR',
    brand: 'tropical-nomads',
    now: '2026-01-01T00:00:00.000Z',
    ...(input.partyId === undefined ? {} : { partyId: input.partyId }),
  });
  if (input.status !== undefined) {
    production.status = input.status;
  }
  return production;
}

function line(input: Pick<MoneyLine, 'id' | 'kind'> & Partial<MoneyLine>): MoneyLine {
  return { walletId: 'julio', description: input.id, at: '', hasInvoice: false, source: 'app', ...input };
}

function entry(production: Production, orderHeads = 0): FinanceShowInput {
  return { production, href: `/production/${production.id}?part=costs`, orderHeads };
}

describe('finance year', () => {
  it('keeps one running total for held euro shows and leaves the rest out', () => {
    const march = show({ id: 'march', title: 'March', dateStart: '2026-03-13', city: 'Dublin' });
    march.lines = [
      line({ id: 'in', kind: 'inflow', actualCents: 5000 }),
      line({ id: 'out', kind: 'outflow', category: 'lineup', actualCents: 2000 }),
      line({ id: 'forecast', kind: 'outflow', category: 'venue', forecastCents: 9000 }),
      line({ id: 'move', kind: 'transfer', actualCents: 500, counterWalletId: 'gui' }),
    ];
    const august = show({ id: 'august', title: 'August', dateStart: '2026-08-01', city: 'Berlin' });
    august.lines = [
      line({ id: 'in', kind: 'inflow', actualCents: 1000 }),
      line({ id: 'out', kind: 'outflow', category: 'venue', actualCents: 4000 }),
    ];
    const cancelled = show({ id: 'gone', dateStart: '2026-04-01', status: 'cancelled' });
    cancelled.lines = [line({ id: 'in', kind: 'inflow', actualCents: 99999 })];
    const older = show({ id: 'older', dateStart: '2025-05-01' });
    older.lines = [line({ id: 'in', kind: 'inflow', actualCents: 100 })];
    const shows = [entry(august), entry(march, 9), entry(cancelled), entry(older)];

    const held = buildFinanceYear({ year: 2026, now, scope: 'held', shows });
    assert.equal(held.upcomingCount, 1);
    assert.equal(held.euro.shows, 1);
    assert.equal(held.euro.revenueCents, 5000);
    assert.equal(held.euro.expenseCents, 2000);
    assert.equal(held.euro.resultCents, 3000);
    assert.equal(held.euro.margin, 0.6);
    assert.equal(held.euro.heads, 9);
    assert.equal(held.euro.averageTicketCents, 556);
    assert.equal(held.euro.best, undefined);
    assert.equal(held.euro.parties[0]?.faceCents, undefined);
    assert.equal(held.others.length, 0);

    const all = buildFinanceYear({ year: 2026, now, scope: 'all', shows });
    assert.deepEqual(all.euro.parties.map((party) => party.id), ['march', 'august']);
    assert.deepEqual(all.euro.parties.map((party) => party.runningCents), [3000, 0]);
    assert.equal(all.euro.parties[1]?.held, false);
    assert.equal(all.euro.resultCents, 0);
    assert.equal(all.euro.best?.id, 'march');
    assert.equal(all.euro.worst?.id, 'august');
    assert.equal(all.euro.best?.href, '/production/march?part=costs');
  });

  it('does not add pounds into the euro result', () => {
    const euro = show({ id: 'euro', dateStart: '2026-03-01', city: 'Dublin' });
    euro.lines = [line({ id: 'in', kind: 'inflow', actualCents: 100 })];
    const pounds = show({ id: 'pounds', dateStart: '2026-04-01', city: 'London', currency: 'GBP' });
    pounds.lines = [line({ id: 'in', kind: 'inflow', actualCents: 50 })];
    const report = buildFinanceYear({ year: 2026, now, scope: 'held', shows: [entry(euro), entry(pounds)] });
    assert.equal(report.euro.resultCents, 100);
    assert.equal(report.euro.cities.length, 1);
    assert.equal(report.others.length, 1);
    assert.equal(report.others[0]?.currency, 'GBP');
    assert.equal(report.others[0]?.resultCents, 50);
    assert.equal(report.others[0]?.cities[0]?.city, 'London');
  });

  it('prefers actual ticket heads and does not add orders on top', () => {
    const production = show({ id: 'counted', dateStart: '2026-05-01', partyId: 'party-1' });
    production.scenarios = [
      {
        id: 'real',
        name: 'Real',
        kind: 'actual',
        lots: [
          { id: 'paid', name: 'First', priceCents: 1500, priceWithFeeCents: 1600, quantity: 10, free: false },
          { id: 'guest', name: 'Guest', priceCents: 0, priceWithFeeCents: 0, quantity: 2, free: true },
        ],
      },
      {
        id: 'plan',
        name: 'Plan',
        kind: 'projection',
        lots: [{ id: 'guess', name: 'Guess', priceCents: 2000, priceWithFeeCents: 2000, quantity: 80, free: false }],
      },
    ];
    const report = buildFinanceYear({ year: 2026, now, scope: 'held', shows: [entry(production, 99)] });
    const party = report.euro.parties[0];
    assert.equal(party?.heads, 12);
    assert.equal(party?.faceCents, 15000);
    assert.equal(report.euro.heads, 12);
  });

  it('uses confirmed ticket orders only when the actual scenario has no heads', () => {
    const production = show({ id: 'orders', dateStart: '2026-05-02', partyId: 'party-2' });
    production.scenarios = [
      { id: 'real', name: 'Real', kind: 'actual', lots: [] },
      {
        id: 'plan',
        name: 'Plan',
        kind: 'projection',
        lots: [{ id: 'guess', name: 'Guess', priceCents: 2000, priceWithFeeCents: 2000, quantity: 40, free: false }],
      },
    ];
    const heads = ticketHeadsByParty([
      { status: 'confirmed', purpose: 'tickets', lines: [{ kind: 'ticket', partyId: 'party-2', quantity: 4 }, { kind: 'ticket', partyId: 'party-2', quantity: 2 }] },
      { status: 'pending_provider', purpose: 'tickets', lines: [{ kind: 'ticket', partyId: 'party-2', quantity: 8 }] },
      { status: 'confirmed', purpose: 'shop', lines: [{ kind: 'shop', quantity: 3 }] },
      { status: 'confirmed', purpose: 'tickets', lines: [{ kind: 'ticket', quantity: 5 }, { kind: 'ticket', partyId: 'party-2', quantity: 0 }] },
    ]);
    const report = buildFinanceYear({
      year: 2026,
      now,
      scope: 'held',
      shows: [{ production, href: '/admin/events/party-2?part=costs', orderHeads: heads.get('party-2') ?? 0 }],
    });
    assert.equal(heads.get('party-2'), 6);
    assert.equal(report.euro.parties[0]?.heads, 6);
    assert.equal(report.euro.parties[0]?.faceCents, undefined);
  });

  it('uses recorded external tickets when the event has no scenario heads or orders', () => {
    const production = show({ id: 'eventbrite', dateStart: '2026-05-20', partyId: 'party-3' });
    production.ticketing = 'external';
    production.ticketsSold = 134;
    const report = buildFinanceYear({
      year: 2026,
      now,
      scope: 'held',
      shows: [{ production, href: '/admin/events/party-3?part=sales', orderHeads: 0 }],
    });
    assert.equal(report.euro.parties[0]?.heads, 134);
    assert.equal(report.euro.parties[0]?.faceCents, undefined);
  });

  it('ranks cities and real cost categories without a second total', () => {
    const first = show({ id: 'first', title: 'First', dateStart: '2026-03-01', city: 'Dublin' });
    first.lines = [line({ id: 'venue', kind: 'outflow', category: 'venue', actualCents: 8000 })];
    const second = show({ id: 'second', title: 'Second', dateStart: '2026-04-01', city: 'dublin' });
    second.lines = [
      line({ id: 'venue', kind: 'outflow', category: 'venue', actualCents: 2000 }),
      line({ id: 'lineup', kind: 'outflow', category: 'lineup', actualCents: 2000 }),
      line({ id: 'loose', kind: 'outflow', actualCents: 1000 }),
    ];
    const berlin = show({ id: 'berlin', title: 'Berlin', dateStart: '2026-05-01', city: 'Berlin' });
    berlin.lines = [
      line({ id: 'in', kind: 'inflow', actualCents: 500 }),
      line({ id: 'out', kind: 'outflow', category: 'venue', actualCents: 100 }),
    ];
    const report = buildFinanceYear({ year: 2026, now, scope: 'held', shows: [entry(second), entry(berlin), entry(first)] });
    assert.deepEqual(report.euro.cities.map((city) => [city.city, city.shows, city.resultCents]), [
      ['Dublin', 2, -13000],
      ['Berlin', 1, 400],
    ]);
    assert.deepEqual(report.euro.cities.map((city) => [city.revenueCents, city.expenseCents]), [[0, 13000], [500, 100]]);
    assert.deepEqual(report.euro.categories.map((category) => [category.category, category.cents, category.top.id]), [
      ['venue', 10100, 'first'],
      ['lineup', 2000, 'second'],
    ]);
    assert.equal(report.euro.categories[0]?.share, 10100 / 13100);
    assert.equal(report.euro.categories[0]?.top.href, '/production/first?part=costs');
    assert.equal(report.euro.uncategorized?.cents, 1000);
    assert.equal(report.euro.uncategorized?.top.id, 'second');
    assert.equal(report.euro.resultCents, report.euro.revenueCents - report.euro.expenseCents);
  });

  it('picks different shows when every result is the same', () => {
    const early = show({ id: 'early', dateStart: '2026-03-01' });
    const later = show({ id: 'later', dateStart: '2026-04-01' });
    const report = buildFinanceYear({ year: 2026, now, scope: 'held', shows: [entry(later), entry(early)] });
    assert.equal(report.euro.best?.id, 'early');
    assert.equal(report.euro.worst?.id, 'later');
  });

  it('reads the year page query', () => {
    assert.equal(financeScope(undefined), 'held');
    assert.equal(financeScope('all'), 'all');
    assert.equal(financeScope(['all']), 'all');
    assert.equal(financeScope('nope'), 'held');
    assert.equal(financeCity('  Dublin '), 'Dublin');
    assert.equal(financeCity(['Berlin']), 'Berlin');
    assert.equal(financeCity('   '), undefined);
    assert.equal(financeCity(undefined), undefined);
    assert.equal(financeHref(2026, 'held'), '/finances?year=2026');
    assert.equal(financeHref(2026, 'all', 'Dublin'), '/finances?year=2026&scope=all&city=Dublin');
    assert.equal(financeHref(2026, 'held', ''), '/finances?year=2026');
    assert.equal(financeView(undefined, 'Dublin'), 'parties');
    assert.equal(financeView('invalid'), 'overview');
    assert.equal(financeView(['costs'], 'Dublin'), 'costs');
    assert.equal(financeHref(2026, 'held', undefined, 'cities'), '/finances?year=2026&view=cities');
    assert.equal(financeHref(2026, 'all', 'Dublin', 'parties'), '/finances?year=2026&scope=all&city=Dublin');
  });
});
