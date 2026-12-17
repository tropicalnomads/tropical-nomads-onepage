import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emptyProduction, type MoneyLine, type Production } from 'tropical-nomads-shared';
import { doorBreakEvenInput } from '../src/door-break-even-input.ts';

const now = '2026-11-20T12:00:00.000Z';

function show(currency: Production['currency'], partyId?: string): Production {
  return emptyProduction({
    id: 'show-1',
    title: 'Night',
    dateStart: '2026-11-20',
    city: 'Lisbon',
    venueName: 'Hall',
    currency,
    brand: 'tropical-nomads',
    now,
    ...(partyId === undefined ? {} : { partyId }),
  });
}

function line(input: Pick<MoneyLine, 'id' | 'kind'> & Partial<MoneyLine>): MoneyLine {
  return {
    walletId: 'julio',
    description: input.id,
    at: '',
    hasInvoice: false,
    source: 'app',
    ...input,
  };
}

describe('door break-even input', () => {
  it('uses confirmed online cents for a linked euro show and ignores ledger inflows', () => {
    const production = show('EUR', 'party-1');
    production.lines = [
      line({ id: 'door-cash', kind: 'inflow', actualCents: 4000 }),
      line({ id: 'forecast-in', kind: 'inflow', forecastCents: 9000 }),
      line({ id: 'spent', kind: 'outflow', actualCents: 2500 }),
      line({ id: 'forecast-out', kind: 'outflow', forecastCents: 8000 }),
      line({ id: 'move', kind: 'transfer', actualCents: 3000 }),
    ];
    production.scenarios[0]?.lots.push({
      id: 'guess',
      name: 'Guess',
      priceCents: 9900,
      priceWithFeeCents: 9900,
      quantity: 40,
      free: false,
    });

    const input = doorBreakEvenInput(production, {
      netSales: 19.99,
      tiers: [
        { status: 'scheduled', amount: 30 },
        { status: 'on-sale', amount: 0 },
        { status: 'on-sale', amount: 0.004 },
        { status: 'sold-out', amount: 40 },
        { status: 'on-sale', amount: 12.5 },
        { status: 'on-sale', amount: 18 },
      ],
    });

    assert.deepEqual(input, {
      currency: 'EUR',
      spentCents: 2500,
      hasRecordedSpend: true,
      revenueCents: 1999,
      revenueSource: 'online',
      suggestedPriceCents: 1250,
    });
  });

  it('keeps a linked euro show on online revenue when nothing has sold and no tier is open', () => {
    const production = show('EUR', 'party-1');
    production.lines = [line({ id: 'cash', kind: 'inflow', actualCents: 5000 })];

    assert.deepEqual(doorBreakEvenInput(production), {
      currency: 'EUR',
      spentCents: 0,
      hasRecordedSpend: false,
      revenueCents: 0,
      revenueSource: 'online',
    });
    assert.deepEqual(doorBreakEvenInput(production, { netSales: 0, tiers: [{ status: 'ended', amount: 15 }] }), {
      currency: 'EUR',
      spentCents: 0,
      hasRecordedSpend: false,
      revenueCents: 0,
      revenueSource: 'online',
    });
  });

  it('counts a zero actual outflow as recorded spend and sums only actual costs', () => {
    const production = show('EUR', 'party-1');
    production.lines = [
      line({ id: 'zero', kind: 'outflow', actualCents: 0 }),
      line({ id: 'paid', kind: 'outflow', actualCents: 1000 }),
      line({ id: 'later', kind: 'outflow', forecastCents: 5000 }),
    ];

    const input = doorBreakEvenInput(production, { netSales: 10 });
    assert.equal(input.spentCents, 1000);
    assert.equal(input.hasRecordedSpend, true);
    assert.equal(input.revenueCents, 1000);
  });

  it('does not treat inflow or transfer amounts as recorded spend', () => {
    const production = show('GBP');
    production.lines = [
      line({ id: 'cash', kind: 'inflow', actualCents: 0 }),
      line({ id: 'move', kind: 'transfer', actualCents: 0 }),
      line({ id: 'forecast', kind: 'outflow', forecastCents: 1500 }),
    ];

    const input = doorBreakEvenInput(production);
    assert.equal(input.hasRecordedSpend, false);
    assert.equal(input.spentCents, 0);
    assert.equal(input.revenueCents, 0);
    assert.equal(input.revenueSource, 'ledger');
  });

  it('falls back to recorded ledger inflows for a linked non-euro show', () => {
    const production = show('GBP', 'party-1');
    production.lines = [
      line({ id: 'cash', kind: 'inflow', actualCents: 2500 }),
      line({ id: 'forecast-in', kind: 'inflow', forecastCents: 7000 }),
      line({ id: 'venue', kind: 'outflow', actualCents: 9000 }),
    ];

    const input = doorBreakEvenInput(production, {
      netSales: 50,
      tiers: [{ status: 'on-sale', amount: 15 }],
    });
    assert.deepEqual(input, {
      currency: 'GBP',
      spentCents: 9000,
      hasRecordedSpend: true,
      revenueCents: 2500,
      revenueSource: 'ledger',
    });
  });

  it('falls back to the ledger for a standalone show and does not guess a door price', () => {
    const linkedByBlank = show('EUR', '   ');
    const standalone = show('EUR');
    for (const production of [linkedByBlank, standalone]) {
      production.lines = [line({ id: 'cash', kind: 'inflow', actualCents: 2000 })];
      production.scenarios[0]?.lots.push({
        id: 'guess',
        name: 'Guess',
        priceCents: 1800,
        priceWithFeeCents: 1800,
        quantity: 10,
        free: false,
      });
      assert.deepEqual(
        doorBreakEvenInput(production, {
          netSales: 80,
          tiers: [{ status: 'on-sale', amount: 15 }],
        }),
        {
          currency: 'EUR',
          spentCents: 0,
          hasRecordedSpend: false,
          revenueCents: 2000,
          revenueSource: 'ledger',
        },
      );
    }
  });

  it('turns a non-finite online total into zero cents', () => {
    const production = show('EUR', 'party-1');
    const input = doorBreakEvenInput(production, { netSales: Number.POSITIVE_INFINITY });
    assert.equal(input.revenueCents, 0);
    assert.equal(input.revenueSource, 'online');
  });
});
