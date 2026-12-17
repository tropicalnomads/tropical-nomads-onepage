import type { MoneyLine } from 'tropical-nomads-shared';

export const doorTakingsDescription = 'Door ticket takings';

export function recordedSalesReceipts(lines: readonly MoneyLine[]) {
  let doorRevenueCents = 0;
  let listRevenueCents = 0;
  for (const line of lines) {
    if (line.kind !== 'inflow' || line.actualCents === undefined) continue;
    if (line.description === doorTakingsDescription) {
      doorRevenueCents += line.actualCents;
    } else if (line.channel === 'revolut' || line.channel === 'list') {
      listRevenueCents += line.actualCents;
    }
  }
  return { doorRevenueCents, listRevenueCents };
}
