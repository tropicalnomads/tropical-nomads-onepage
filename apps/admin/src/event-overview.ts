import { settleShow, type Production } from 'tropical-nomads-shared';
import { recordedSalesReceipts } from './door-revenue.ts';

export function eventOverview(production: Production, online?: { netSales: number; capacity: number; sold?: number }, checkedIn?: number) {
  const settlement = settleShow(production);
  const externalTicketing = production.ticketing === 'external';
  const receipts = online ? recordedSalesReceipts(production.lines) : undefined;
  const confirmedCents = online ? Math.round(online.netSales * 100) : undefined;
  const revenueUsesLedger = externalTicketing || production.currency !== 'EUR' || !online;
  const revenueCents = !revenueUsesLedger && confirmedCents !== undefined && receipts
    ? confirmedCents + receipts.doorRevenueCents + receipts.listRevenueCents
    : settlement.realInCents;
  const ticketsSold = externalTicketing ? production.ticketsSold : online?.sold;
  const ticketSalesCents = externalTicketing
    ? production.lines.some((line) => line.kind === 'inflow' && line.actualCents !== undefined) ? settlement.realInCents : undefined
    : confirmedCents;
  const pending = production.tasks.filter((task) => task.status !== 'done').sort((a, b) => {
    if (!a.dueOn) return b.dueOn ? 1 : 0;
    return b.dueOn ? a.dueOn.localeCompare(b.dueOn) : -1;
  });
  const needsPayment = pending.filter((task) => task.status === 'to_pay').length;
  const ticketTarget = production.ticketGoal > 0 ? production.ticketGoal : externalTicketing ? 0 : online?.capacity ?? 0;

  return {
    revenueCents,
    resultCents: revenueCents - settlement.realOutCents,
    spentCents: settlement.realOutCents,
    forecastCents: settlement.forecastOutCents,
    ticketTarget,
    externalTicketing,
    ticketsSold,
    ticketSalesCents,
    attendance: production.attendance ?? (externalTicketing ? undefined : checkedIn),
    attendanceFromCheckIns: !externalTicketing && production.attendance === undefined && checkedIn !== undefined,
    averageTicketCents: ticketsSold && ticketSalesCents !== undefined && (externalTicketing || production.currency === 'EUR')
      ? Math.round(ticketSalesCents / ticketsSold) : undefined,
    pending,
    needsPayment,
    setCount: production.stages.reduce((count, stage) => count + stage.slots.length, 0),
    walletsToReimburse: settlement.wallets.filter((wallet) => wallet.balanceCents < 0).length,
    revenueUsesLedger,
  };
}
