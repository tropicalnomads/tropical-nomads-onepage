import { settleShow, type Production } from 'tropical-nomads-shared';

/** Confirmed online sales from the event dashboard. Amounts are major currency units. */
export interface ConfirmedOnlineSales {
  netSales: number;
  tiers?: readonly { status: string; amount: number }[];
}

/** Props for the door break-even calculator, derived without mixing revenue sources. */
export interface DoorBreakEvenInput {
  currency: Production['currency'];
  spentCents: number;
  hasRecordedSpend: boolean;
  revenueCents: number;
  revenueSource: 'online' | 'ledger';
  suggestedPriceCents?: number;
}

function majorUnitsToCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    return 0;
  }
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents < 0) {
    return 0;
  }
  return cents;
}

function positiveOpenTierCents(tiers: ConfirmedOnlineSales['tiers']): number | undefined {
  if (tiers === undefined) {
    return undefined;
  }
  for (const tier of tiers) {
    if (tier.status !== 'on-sale' || !Number.isFinite(tier.amount) || tier.amount <= 0) {
      continue;
    }
    const cents = Math.round(tier.amount * 100);
    if (Number.isSafeInteger(cents) && cents > 0) {
      return cents;
    }
  }
  return undefined;
}

function isLinked(production: Production): boolean {
  return production.partyId !== undefined && production.partyId.trim() !== '';
}

/**
 * Linked EUR shows use confirmed online revenue, in cents, and a positive open-tier price.
 * Standalone and non-EUR shows use recorded ledger inflows only. The two sources are never added together.
 */
export function doorBreakEvenInput(production: Production, online?: ConfirmedOnlineSales): DoorBreakEvenInput {
  const settled = settleShow(production);
  const useOnline = isLinked(production) && production.currency === 'EUR';
  const suggestedPriceCents = useOnline ? positiveOpenTierCents(online?.tiers) : undefined;
  const input: DoorBreakEvenInput = {
    currency: production.currency,
    spentCents: settled.realOutCents,
    hasRecordedSpend: production.lines.some((line) => line.kind === 'outflow' && line.actualCents !== undefined),
    revenueCents: useOnline ? majorUnitsToCents(online?.netSales ?? 0) : settled.realInCents,
    revenueSource: useOnline ? 'online' : 'ledger',
  };
  if (suggestedPriceCents !== undefined) {
    input.suggestedPriceCents = suggestedPriceCents;
  }
  return input;
}
