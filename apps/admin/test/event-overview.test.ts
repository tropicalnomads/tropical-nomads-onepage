import assert from 'node:assert/strict';
import { it } from 'node:test';
import { emptyProduction, type MoneyLine, type Production } from 'tropical-nomads-shared';
import { doorTakingsDescription } from '../src/door-revenue.ts';
import { eventOverview } from '../src/event-overview.ts';

function show(currency: Production['currency'] = 'EUR') {
  return emptyProduction({
    id: 'show', title: 'Party', dateStart: '2026-12-30', city: 'Lisbon', venueName: 'Hall',
    brand: 'tropical-nomads', currency, now: '2026-12-17T00:00:00Z',
  });
}

function line(input: Pick<MoneyLine, 'id' | 'kind'> & Partial<MoneyLine>): MoneyLine {
  return { walletId: 'julio', description: input.id, at: '', hasInvoice: false, source: 'app', ...input };
}

it('uses confirmed online money and recorded offline receipts once, against actual costs only', () => {
  const production = show();
  production.lines = [
    line({ id: 'imported-ticket-income', kind: 'inflow', channel: 'eventbrite', actualCents: 5000 }),
    line({ id: 'paid-list', kind: 'inflow', channel: 'revolut', actualCents: 1800 }),
    line({ id: 'door', kind: 'inflow', description: doorTakingsDescription, actualCents: 1200 }),
    line({ id: 'anticipated-list', kind: 'inflow', channel: 'list', forecastCents: 3000 }),
    line({ id: 'paid', kind: 'outflow', actualCents: 3200 }),
    line({ id: 'forecast', kind: 'outflow', forecastCents: 6000 }),
    line({ id: 'transfer', kind: 'transfer', actualCents: 500 }),
  ];
  const result = eventOverview(production, { netSales: 50, capacity: 100 });
  assert.equal(result.revenueCents, 8000);
  assert.equal(result.resultCents, 4800);
  assert.equal(result.spentCents, 3200);
  assert.equal(result.forecastCents, 9200);
  assert.equal(result.ticketTarget, 100);
});

it('keeps ledger revenue for standalone and non-euro shows and prioritizes dated open tasks', () => {
  const production = show('GBP');
  production.ticketGoal = 50;
  production.lines = [line({ id: 'received', kind: 'inflow', actualCents: 2000 })];
  production.tasks = [
    { id: 'undated', title: 'Undated', ownerWalletId: 'julio', notes: '', status: 'open' },
    { id: 'done', title: 'Done', ownerWalletId: 'julio', notes: '', status: 'done', dueOn: '2026-12-18' },
    { id: 'later', title: 'Later', ownerWalletId: 'julio', notes: '', status: 'open', dueOn: '2026-12-30' },
    { id: 'pay', title: 'Pay', ownerWalletId: 'julio', notes: '', status: 'to_pay', dueOn: '2026-12-26' },
  ];
  assert.equal(eventOverview(production).revenueCents, 2000);
  const result = eventOverview(production, { netSales: 900, capacity: 100 });
  assert.equal(result.revenueCents, 2000);
  assert.equal(result.revenueUsesLedger, true);
  assert.equal(result.ticketTarget, 50);
  assert.equal(result.needsPayment, 1);
  assert.deepEqual(result.pending.map(({ id }) => id), ['pay', 'later', 'undated']);
});
