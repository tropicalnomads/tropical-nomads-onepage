'use client';

import { useId, useState } from 'react';
import { formatMoney, ticketsToCover, type Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';

export interface DoorBreakEvenProps {
  currency: Production['currency'];
  spentCents: number;
  hasRecordedSpend: boolean;
  revenueCents: number;
  revenueSource: 'online' | 'ledger';
  listRevenueCents?: number;
  doorRevenueCents?: number;
  suggestedPriceCents?: number | undefined;
}

const copy = {
  en: {
    eyebrow: 'Door break-even',
    title: 'What needs to sell at the door?',
    description: 'Uses actual recorded spending and confirmed revenue only.',
    spending: 'Actual spending',
    spendingMissing: 'Not recorded',
    onlineRevenue: 'Confirmed online revenue',
    received: 'Revenue received',
    listRevenue: 'Recorded Revolut / list receipts',
    doorRevenue: 'Recorded door takings',
    ledgerRevenue: 'Recorded event revenue',
    uncovered: 'Still uncovered',
    cannotCalculate: 'Record spending to calculate',
    price: 'Door ticket price',
    suggested: 'Adjustable estimate',
    priceHint: 'Enter a positive amount with up to 2 decimal places.',
    invalidPrice: 'Enter a valid price greater than zero.',
    result: 'Tickets needed at the door',
    covered: 'Revenue already covers recorded spending.',
    missingSpend: 'Spending has not been recorded yet, so break-even cannot be calculated.',
    missingPrice: 'Enter a valid door price to calculate the ticket target.',
    atPrice: 'at',
    tickets: 'tickets',
  },
  pt: {
    eyebrow: 'Ponto de equilíbrio na porta',
    title: 'Quanto precisa vender na porta?',
    description: 'Usa apenas despesas reais registradas e receitas confirmadas.',
    spending: 'Despesas reais',
    spendingMissing: 'Não registradas',
    onlineRevenue: 'Receita online confirmada',
    received: 'Receita recebida',
    listRevenue: 'Recebimentos registrados de Revolut / listas',
    doorRevenue: 'Receita registrada da porta',
    ledgerRevenue: 'Receita registrada do evento',
    uncovered: 'Valor ainda a cobrir',
    cannotCalculate: 'Registre as despesas para calcular',
    price: 'Preço do ingresso na porta',
    suggested: 'Estimativa ajustável',
    priceHint: 'Digite um valor positivo com até 2 casas decimais.',
    invalidPrice: 'Digite um preço válido maior que zero.',
    result: 'Ingressos necessários na porta',
    covered: 'A receita já cobre as despesas registradas.',
    missingSpend: 'As despesas ainda não foram registradas, então não é possível calcular o ponto de equilíbrio.',
    missingPrice: 'Digite um preço válido para calcular a meta de ingressos.',
    atPrice: 'a',
    tickets: 'ingressos',
  },
} as const;

function priceInputValue(cents: number | undefined): string {
  if (cents === undefined || !Number.isInteger(cents) || cents <= 0) {
    return '';
  }
  return (cents / 100).toFixed(2);
}

function parsePriceCents(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return undefined;
  }

  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : undefined;
}

export function DoorBreakEven({
  currency,
  spentCents,
  hasRecordedSpend,
  revenueCents,
  revenueSource,
  listRevenueCents = 0,
  doorRevenueCents = 0,
  suggestedPriceCents,
}: DoorBreakEvenProps) {
  const { language } = useLanguage();
  const text = copy[language];
  const titleId = useId();
  const priceId = useId();
  const priceHelpId = useId();
  const [priceInput, setPriceInput] = useState(() => priceInputValue(suggestedPriceCents));
  const priceCents = parsePriceCents(priceInput);
  const hasInvalidPrice = priceInput.trim() !== '' && priceCents === undefined;
  const totalRevenue = revenueSource === 'online' ? revenueCents + listRevenueCents + doorRevenueCents : revenueCents;
  const uncoveredCents = Math.max(0, spentCents - totalRevenue);
  const ticketsNeeded = !hasRecordedSpend
    ? undefined
    : uncoveredCents === 0
      ? 0
      : priceCents === undefined
        ? undefined
        : ticketsToCover(uncoveredCents, priceCents);

  let resultDetail: string = text.missingPrice;
  if (!hasRecordedSpend) {
    resultDetail = text.missingSpend;
  } else if (ticketsNeeded === 0) {
    resultDetail = text.covered;
  } else if (ticketsNeeded !== undefined && priceCents !== undefined) {
    resultDetail = `${ticketsNeeded} ${text.tickets} ${text.atPrice} ${formatMoney(priceCents, currency)}`;
  }

  return (
    <section
      aria-labelledby={titleId}
      className="min-w-0 rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,rgba(251,191,36,0.10),rgba(4,12,24,0.78)_58%)] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.14)] sm:p-5 md:p-6"
    >
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-yellow">{text.eyebrow}</p>
        <h2 id={titleId} className="mt-1 font-display text-2xl font-bold tracking-tight text-ozora-cream">
          {text.title}
        </h2>
        <p className="mt-1 text-sm leading-6 text-ozora-cream/55">{text.description}</p>
      </header>

      <dl className="mt-5 grid gap-2 sm:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-black/20 p-3 [overflow-wrap:anywhere] max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-2">
          <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-ozora-cream/45">{text.spending}</dt>
          <dd className="min-w-0 font-display text-lg font-bold tabular-nums text-ozora-cream max-sm:text-right sm:mt-1">
            {hasRecordedSpend ? formatMoney(spentCents, currency) : text.spendingMissing}
          </dd>
        </div>
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-black/20 p-3 [overflow-wrap:anywhere] max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-2">
          <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-ozora-cream/45">
            {revenueSource === 'online' ? text.received : text.ledgerRevenue}
          </dt>
          <dd className="min-w-0 font-display text-lg font-bold tabular-nums text-ozora-turquoise max-sm:text-right sm:mt-1">
            {formatMoney(totalRevenue, currency)}
          </dd>
        </div>
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-black/20 p-3 [overflow-wrap:anywhere] max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-baseline max-sm:gap-x-2">
          <dt className="text-[0.68rem] font-bold uppercase tracking-wide text-ozora-cream/45">{text.uncovered}</dt>
          <dd className="min-w-0 font-display text-lg font-bold tabular-nums text-ozora-coral max-sm:text-right sm:mt-1">
            {hasRecordedSpend ? formatMoney(uncoveredCents, currency) : '—'}
          </dd>
          {!hasRecordedSpend ? <dd className="mt-1 text-xs text-ozora-cream/45 max-sm:col-span-2">{text.cannotCalculate}</dd> : null}
        </div>
      </dl>
      {revenueSource === 'online' ? (
        <dl className="mt-3 grid gap-2 px-1 text-xs text-ozora-cream/70 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-1">
          {([[text.onlineRevenue, revenueCents], [text.listRevenue, listRevenueCents], [text.doorRevenue, doorRevenueCents]] as const).map(([label, amount]) => (
            <div key={label} className="flex min-w-0 flex-wrap gap-x-1.5 [overflow-wrap:anywhere]">
              <dt>{label}:</dt><dd className="font-semibold tabular-nums">{formatMoney(amount, currency)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="mt-4 grid items-stretch gap-3 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-black/20 p-3 [overflow-wrap:anywhere] sm:p-4">
          <label htmlFor={priceId} className="block text-xs font-bold uppercase tracking-wide text-ozora-cream/60">
            {text.price}
          </label>
          {suggestedPriceCents !== undefined ? (
            <p className="mt-1 text-xs text-ozora-cream/45">
              {text.suggested} · {formatMoney(suggestedPriceCents, currency)}
            </p>
          ) : null}
          <div className="mt-2 flex items-center rounded-xl border border-white/15 bg-black/25 focus-within:border-ozora-yellow/60">
            <input
              id={priceId}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={priceInput}
              onChange={(event) => setPriceInput(event.target.value)}
              aria-invalid={hasInvalidPrice}
              aria-describedby={priceHelpId}
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base font-bold tabular-nums text-ozora-cream outline-none max-sm:min-h-11"
            />
            <span className="pr-3 text-xs font-bold text-ozora-cream/45" aria-hidden="true">{currency}</span>
          </div>
          <p id={priceHelpId} className={`mt-2 text-xs ${hasInvalidPrice ? 'text-ozora-coral' : 'text-ozora-cream/45'}`}>
            {hasInvalidPrice ? text.invalidPrice : text.priceHint}
          </p>
        </div>

        <div className="flex min-w-0 flex-col justify-center rounded-2xl border border-ozora-yellow/20 bg-ozora-yellow/[0.07] p-3 [overflow-wrap:anywhere] sm:min-h-40 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-ozora-yellow">{text.result}</p>
          <div aria-live="polite" aria-atomic="true">
            <p className="mt-2 font-display text-4xl font-bold tabular-nums leading-none text-ozora-cream sm:text-5xl md:text-6xl">
              {ticketsNeeded ?? '—'}
            </p>
            <p className="mt-3 text-sm leading-5 text-ozora-cream/60">{resultDetail}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
