import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyLine } from 'tropical-nomads-shared';
import { doorTakingsDescription, recordedSalesReceipts } from '../src/door-revenue.ts';

test('counts actual list receipts and door takings without counting a Revolut door payment twice', () => {
  const line = { id: 'line', kind: 'inflow', walletId: 'wallet', description: 'Receipts', at: '', hasInvoice: false, source: 'app' } as const satisfies MoneyLine;
  assert.deepEqual(recordedSalesReceipts([
    { ...line, channel: 'revolut', actualCents: 5000 },
    { ...line, channel: 'list', actualCents: 2000 },
    { ...line, channel: 'list', forecastCents: 3000 },
    { ...line, channel: 'revolut', description: doorTakingsDescription, actualCents: 4000 },
    { ...line, channel: 'cash', description: doorTakingsDescription, actualCents: 1000 },
    { ...line, channel: 'eventbrite', actualCents: 9000 },
    { ...line, kind: 'transfer', channel: 'revolut', actualCents: 8000 },
  ]), { doorRevenueCents: 5000, listRevenueCents: 7000 });
});
