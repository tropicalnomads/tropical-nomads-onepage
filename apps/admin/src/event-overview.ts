import { settleShow, type Production } from 'tropical-nomads-shared';
import { recordedSalesReceipts } from './door-revenue.ts';

export function eventOverview(production: Production, online?: { netSales: number; capacity: number }) {
  const settlement = settleShow(production);
  const receipts = online ? recordedSalesReceipts(production.lines) : undefined;
  const confirmedCents = online ? Math.round(online.netSales * 100) : undefined;
  const revenueCents = production.currency === 'EUR' && confirmedCents !== undefined && receipts
    ? confirmedCents + receipts.doorRevenueCents + receipts.listRevenueCents
    : settlement.realInCents;
  const pending = production.tasks.filter((task) => task.status !== 'done').sort((a, b) => {
    if (!a.dueOn) return b.dueOn ? 1 : 0;
    return b.dueOn ? a.dueOn.localeCompare(b.dueOn) : -1;
  });
  const needsPayment = pending.filter((task) => task.status === 'to_pay').length;
  const ticketTarget = production.ticketGoal > 0 ? production.ticketGoal : online?.capacity ?? 0;

  return {
    revenueCents,
    resultCents: revenueCents - settlement.realOutCents,
    spentCents: settlement.realOutCents,
    forecastCents: settlement.forecastOutCents,
    ticketTarget,
    pending,
    needsPayment,
    setCount: production.stages.reduce((count, stage) => count + stage.slots.length, 0),
    walletsToReimburse: settlement.wallets.filter((wallet) => wallet.balanceCents < 0).length,
    revenueUsesLedger: production.currency !== 'EUR' || !online,
  };
}
