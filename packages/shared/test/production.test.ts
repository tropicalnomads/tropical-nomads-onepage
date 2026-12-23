import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  duplicateShow,
  emptyProduction,
  formatMoney,
  parseMoneyToCents,
  prefillActualQuantities,
  productionFromOverview,
  productionsFromWorkbook,
  linkCrewWallets,
  seedWallets,
  settleShow,
  ticketsToCover,
  type Production,
} from '../src/index.ts';

const now = '2026-11-20T12:00:00.000Z';

function show(): Production {
  return emptyProduction({
    id: 'show-1',
    title: 'Tropical Groove',
    dateStart: '2026-11-20',
    city: 'Dublin',
    venueName: 'Soundhouse',
    currency: 'EUR',
    brand: 'tropical-groove',
    now,
  });
}

describe('crew wallets', () => {
  it('links Julio and Shiva to their accounts and leaves Gui open', () => {
    const linked = linkCrewWallets(seedWallets(), [
      { sub: 'julio-sub', email: 'juliolpiva@hotmail.com', username: 'juliolpiva', status: 'active' },
      { sub: 'shiva-sub', email: 'shivaionmusic@gmail.com', username: 'shivaionmusic', status: 'active' },
      { sub: 'gui-sub', email: 'gui@example.com', username: 'gui', status: 'active' },
    ]);
    assert.equal(linked.find((wallet) => wallet.id === 'julio')?.userSub, 'julio-sub');
    assert.equal(linked.find((wallet) => wallet.id === 'shiva')?.userSub, 'shiva-sub');
    assert.equal(linked.find((wallet) => wallet.id === 'gui')?.userSub, undefined);
    assert.equal(linked.find((wallet) => wallet.id === 'psygroove')?.userSub, undefined);
  });
});

describe('production money', () => {
  it('round-trips euro cents and keeps a blank real amount out of the real column', () => {
    assert.equal(parseMoneyToCents('€1.066,21'), 106621);
    assert.equal(parseMoneyToCents('17,78'), 1778);
    assert.equal(parseMoneyToCents('17.78'), 1778);
    assert.equal(formatMoney(106621, 'EUR'), '€1.066,21');
    assert.equal(parseMoneyToCents(formatMoney(-23222, 'EUR')), -23222);
    const production = show();
    production.lines = [
      {
        id: 'forecast-only',
        kind: 'outflow',
        walletId: 'julio',
        category: 'food',
        forecastCents: 5000,
        description: 'Almoço',
        at: '',
        hasInvoice: false,
        source: 'app',
      },
      {
        id: 'cash',
        kind: 'inflow',
        walletId: 'psygroove',
        channel: 'cash',
        actualCents: 10000,
        description: 'Caixa',
        at: '',
        hasInvoice: false,
        source: 'app',
      },
    ];
    const settled = settleShow(production);
    assert.equal(settled.forecastOutCents, 5000);
    assert.equal(settled.realOutCents, 0);
    assert.equal(settled.realResultCents, 10000);
    assert.equal(settled.forecastResultCents, 5000);
  });

  it('keeps a transfer out of the show result and moves who is short', () => {
    const production = show();
    production.lines = [
      {
        id: 'in',
        kind: 'inflow',
        walletId: 'psygroove',
        channel: 'eventbrite',
        actualCents: 10000,
        description: 'Bilhetes',
        at: '',
        hasInvoice: false,
        source: 'app',
      },
      {
        id: 'out',
        kind: 'outflow',
        walletId: 'julio',
        category: 'venue',
        actualCents: 4000,
        forecastCents: 4000,
        description: 'Venue',
        at: '',
        hasInvoice: true,
        source: 'app',
      },
      {
        id: 'move',
        kind: 'transfer',
        walletId: 'julio',
        counterWalletId: 'gui',
        actualCents: 2000,
        description: 'Acerto',
        at: '',
        hasInvoice: false,
        source: 'app',
      },
    ];
    const settled = settleShow(production);
    assert.equal(settled.realResultCents, 6000);
    assert.equal(settled.wallets.find((wallet) => wallet.walletId === 'julio')?.balanceCents, -6000);
    assert.equal(settled.wallets.find((wallet) => wallet.walletId === 'gui')?.balanceCents, 2000);
    assert.equal(settled.wallets.find((wallet) => wallet.walletId === 'psygroove')?.balanceCents, 10000);
  });

  it('copies the ladder and the stage names without the last show’s artists or costs', () => {
    const production = show();
    production.budgetCents = 300000;
    production.stages = [{ id: 'stage-1', name: 'Terrace', slots: [{ id: 'slot-1', startsAt: '19:00', artistName: 'Octo', genre: 'Prog', country: 'BR', logistics: true, kit: true, posted: false }] }];
    production.lines = [
      {
        id: 'cost',
        kind: 'outflow',
        walletId: 'gui',
        category: 'food',
        actualCents: 1778,
        description: 'Bebidas',
        at: '',
        hasInvoice: false,
        source: 'app',
      },
    ];
    production.scenarios = [
      {
        id: 'real',
        name: 'Real',
        kind: 'actual',
        lots: [{ id: 'lot-1', name: 'Early', priceCents: 1500, priceWithFeeCents: 1695, quantity: 4, free: false }],
      },
    ];
    production.runs = [{ id: 'run-1', at: '12:10', origin: 'Aeroporto', destination: 'Hotel' }];
    const copy = duplicateShow(production, 'show-2', now);
    assert.equal(copy.partyId, undefined);
    assert.equal(copy.lines.length, 0);
    assert.equal(copy.runs.length, 0);
    assert.equal(copy.budgetCents, 300000);
    assert.equal(copy.stages[0]?.name, 'Terrace');
    assert.equal(copy.stages[0]?.slots.length, 0);
    assert.equal(copy.scenarios[0]?.lots[0]?.name, 'Early');
    assert.equal(copy.scenarios[0]?.lots[0]?.quantity, 0);
    assert.equal(copy.scenarios[0]?.lots[0]?.priceCents, 1500);
  });

  it('fills actual lot quantities from sold ticket names', () => {
    const production = show();
    production.scenarios[0]?.lots.push({ id: 'lot-1', name: 'Early', priceCents: 1500, priceWithFeeCents: 1695, quantity: 0, free: false });
    const filled = prefillActualQuantities(production, { early: 12 });
    assert.equal(filled.scenarios[0]?.lots[0]?.quantity, 12);
  });

  it('keeps Gui short €232,22 on Dublin 20.11 and ignores a typed summary when the tab has lines', () => {
    const dublin = productionFromOverview(
      {
        id: 'sheet-2026-11-20-dublin',
        mark: 'S',
        dateStart: '2026-11-20',
        title: 'Tropical Groove',
        city: 'Dublin',
        venueName: 'Soundhouse',
        lineup: 'Kobot',
        investCents: 316586,
        returnCents: 290200,
        splits: [
          { walletId: 'psygroove', cents: 0 },
          { walletId: 'julio', cents: 0 },
          { walletId: 'shiva', cents: 5000 },
          { walletId: 'gui', cents: -23222 },
        ],
        status: 'done',
        note: '',
      },
      now,
    );
    const settled = settleShow(dublin);
    assert.equal(settled.realResultCents, -26386);
    assert.equal(settled.wallets.find((wallet) => wallet.walletId === 'gui')?.balanceCents, -23222);
    const csv = `## Parties
,Trafego,Data,Mes,D Semana,Link,Evento,Venue,,Bookada,Lineup,Paid,Total,Invest,Return,Profit,Balance,,PsyGroove,Júlio,Shiva,Gui
,S,20/11/2026,nov.,Sex,,Tropical Groove,Dublin,Soundhouse,SIM,Kobot,134,160,"€3.165,86","€2.902,00","-€263,86","-€8.251,52",,"€0,00","€0,00","€50,00","-€232,22"

## DUBLIN 20.11.2026
,20.11.2026
,TROPICAL GROOVE
,BUDGET,"€3.000,00"
,TICKET GOAL,150
,,,,,,GUI,20.11.2026,"€10,00","€10,00",Bebidas,ALIMENTAÇÃO
,,,,,,GUI,20.11.2026,DINHEIRO,"€3,00",,Caixa
,,,,,GUI,"€999,00","€999,00","€999,00"
`;
    const imported = productionsFromWorkbook(csv, now);
    const detail = imported.find((item) => item.dateStart === '2026-11-20');
    assert.ok(detail);
    assert.equal(detail.title, 'Tropical Groove');
    assert.equal(detail.source, 'sheet');
    assert.equal(detail.budgetCents, 300000);
    assert.equal(detail.ticketGoal, 150);
    assert.equal(detail.ticketing, 'external');
    assert.equal(detail.ticketsSold, 134);
    assert.equal(detail.attendance, 160);
    const fromLines = settleShow(detail);
    assert.equal(fromLines.wallets.find((wallet) => wallet.walletId === 'gui')?.balanceCents, -700);
    assert.equal(fromLines.realResultCents, -700);
  });

  it('reads a party tab timetable, tasks, lots, and keeps a pagamento off the result', () => {
    const csv = `## Parties
,Trafego,Data,Mes,D Semana,Link,Evento,Venue,,Bookada,Lineup,Paid,Total,Invest,Return,Profit,Balance,,PsyGroove,Júlio,Shiva,Gui
,A,46249.0,ago.,Sab,,Bom Shanka Label Night,Londres,Bar a Bar,SIM,-,132,157,3105.00,3392.29,-540.7224,-4999.75,,0,-540.72,0,0

## DUBLIN 24.10.2026
,46319.0
,TROPICAL GROOVE
,Terrace
,0.7916666666666666,Octo (BR),,✅,✅,,Prog
,0.0,After June (BR),,✅,,,Full-on
,0.041666666666666664,FIM
,Soundhouse
,00h00,FNX (BR),,,,Night
,BUDGET,3000.0
,TICKET GOAL,150.0
,,,,,,PsyGroove acc,46319.0,EVEBTBRITE,2559,Tickets
,,,,,,JÚLIO,46322.0,REVOLUT,979.20,Pagamento
,,,,,,GUI,46319.0,31.01,31.01,Lidl,ALIMENTAÇÃO
,Status,Nome,Descrição,Notes
,TO PAY,Gui,Pagar a venue
,DONE,Júlio,Fazer artes
,CONSOLIDADO
,Lote,,Preço,+ Tax,Qtd
,Free + Crew,,0,0,20
,Lista 18€,,18,18,8
,PAID,156,3405.50
`;
    const imported = productionsFromWorkbook(csv, now);
    const london = imported.find((item) => item.id === 'sheet-2026-08-15-london');
    assert.ok(london);
    assert.equal(london.city, 'London');
    assert.equal(london.budgetCents, 0);
    assert.equal(london.ticketing, 'external');
    assert.equal(london.ticketsSold, 132);
    assert.equal(london.attendance, 157);
    assert.equal(settleShow(london).realResultCents, -54072);
    const dublin = imported.find((item) => item.id === 'sheet-2026-10-24-dublin');
    assert.ok(dublin);
    assert.equal(dublin.budgetCents, 300000);
    assert.equal(dublin.ticketGoal, 150);
    assert.equal(dublin.stages[0]?.name, 'Terrace');
    assert.equal(dublin.stages[0]?.slots[0]?.startsAt, '19:00');
    assert.equal(dublin.stages[0]?.slots[0]?.artistName, 'Octo (BR)');
    assert.equal(dublin.stages[0]?.slots[0]?.logistics, true);
    assert.equal(dublin.stages[0]?.slots[0]?.kit, true);
    assert.equal(dublin.stages[0]?.slots[1]?.startsAt, '00:00');
    assert.equal(dublin.stages[1]?.slots[0]?.artistName, 'FNX (BR)');
    assert.equal(dublin.stages[1]?.slots[0]?.startsAt, '00:00');
    assert.equal(dublin.lines.some((line) => line.kind === 'transfer' && line.counterWalletId === 'julio'), true);
    assert.equal(dublin.lines.some((line) => line.kind === 'inflow' && line.channel === 'eventbrite'), true);
    assert.equal(settleShow(dublin).realResultCents, 255900 - 3101);
    assert.equal(dublin.tasks.find((task) => task.title === 'Pagar a venue')?.status, 'to_pay');
    assert.equal(dublin.tasks.find((task) => task.title === 'Fazer artes')?.status, 'done');
    assert.equal(dublin.scenarios[0]?.lots[0]?.name, 'Free + Crew');
    assert.equal(dublin.scenarios[0]?.lots[0]?.quantity, 20);
    assert.equal(dublin.scenarios[0]?.lots[0]?.free, true);
    assert.equal(dublin.scenarios[0]?.lots[1]?.priceCents, 1800);
  });

  it('counts the tickets that cover a gap and reads arrivals from a party tab', () => {
    assert.equal(ticketsToCover(0, 2000), 0);
    assert.equal(ticketsToCover(-100, 2000), 0);
    assert.equal(ticketsToCover(4500, 2000), 3);
    assert.equal(ticketsToCover(4500, 0), undefined);
    const csv = `## DUBLIN 20.11.2026
,TROPICAL GROOVE
,BUDGET,3000
,,,After June,,19/11 - 21:45,,22/11 - 06:20
,Hora,origem,destino
,12:10,Aeroporto,Easy Hotel
`;
    const imported = productionsFromWorkbook(csv, now);
    const dublin = imported.find((item) => item.dateStart === '2026-11-20');
    assert.ok(dublin);
    assert.equal(dublin.travel[0]?.person, 'After June');
    assert.equal(dublin.travel[0]?.arrivesAt, '2026-11-19T21:45');
    assert.equal(dublin.travel[0]?.departsAt, '2026-11-22T06:20');
    assert.equal(dublin.runs[0]?.at, '12:10');
    assert.equal(dublin.runs[0]?.origin, 'Aeroporto');
    assert.equal(dublin.runs[0]?.destination, 'Easy Hotel');
  });

  it('leaves a summer calling tab out of the shows', () => {
    const imported = productionsFromWorkbook('## SUMMER CALLING 08.05.2027\n,TROPICAL GROOVE\n,BUDGET,1000\n', now);
    assert.equal(imported.some((item) => item.dateStart === '2027-05-08'), false);
  });
});
