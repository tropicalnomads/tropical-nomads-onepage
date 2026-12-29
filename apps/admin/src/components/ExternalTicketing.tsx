'use client';

import type { TicketingSource } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { ProductionMutationForm } from './AdminMutationForm';
import { field, labelClass, OperationNotice, OperationSubmit } from './OperationsFields';

const copy = {
  en: {
    title: 'Where the tickets were sold',
    description: 'Events sold on this site use the orders already recorded. Eventbrite and other sellers need the tickets sold, the people who went, and the money that came in.',
    platform: 'This site',
    external: 'External ticketing',
    tickets: 'Tickets sold',
    went: 'People who went',
    money: 'Money in',
    moneyHelp: 'This is the ticket money already recorded for the event.',
    save: 'Save attendance',
  },
  pt: {
    title: 'Onde os ingressos foram vendidos',
    description: 'Eventos vendidos neste site usam os pedidos já registrados. A Eventbrite e outras bilheterias precisam dos ingressos vendidos, das pessoas que foram e do dinheiro que entrou.',
    platform: 'Este site',
    external: 'Bilheteria externa',
    tickets: 'Ingressos vendidos',
    went: 'Pessoas que foram',
    money: 'Dinheiro que entrou',
    moneyHelp: 'Este é o dinheiro dos ingressos já registrado neste evento.',
    save: 'Guardar público',
  },
} as const;

export function ExternalTicketing({
  productionId,
  version,
  returnTo,
  ticketing,
  ticketsSold,
  attendance,
  money,
  notice,
}: {
  productionId: string;
  version: number;
  returnTo: string;
  ticketing: TicketingSource;
  ticketsSold?: number;
  attendance?: number;
  money?: string;
  notice?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  return (
    <section className="rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-5 md:p-7">
      <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.title}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-ozora-cream/60">{text.description}</p>
      <ProductionMutationForm className="mt-5 grid gap-4">
        <OperationNotice notice={notice} />
        <input type="hidden" name="intent" value="crowd" />
        <input type="hidden" name="id" value={productionId} />
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="section" value="sales" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">{text.title}</legend>
          {(['platform', 'external'] as const).map((source) => (
            <label key={source} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm font-semibold text-ozora-cream has-[:checked]:border-ozora-turquoise/40 has-[:checked]:bg-ozora-turquoise/10">
              <input type="radio" name="ticketing" value={source} defaultChecked={ticketing === source} className="accent-ozora-turquoise" />
              {text[source]}
            </label>
          ))}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            {text.tickets}
            <input name="ticketsSold" inputMode="numeric" defaultValue={ticketsSold === undefined ? '' : String(ticketsSold)} className={field} />
          </label>
          <label className={labelClass}>
            {text.went}
            <input name="attendance" inputMode="numeric" defaultValue={attendance === undefined ? '' : String(attendance)} className={field} />
          </label>
        </div>
        {money ? (
          <p className="text-sm text-ozora-cream/70">
            <span className="font-semibold text-ozora-cream">{text.money}</span> {money}
            <span className="mt-1 block text-ozora-cream/50">{text.moneyHelp}</span>
          </p>
        ) : null}
        <footer className="tn-form-actions flex justify-end"><OperationSubmit>{text.save}</OperationSubmit></footer>
      </ProductionMutationForm>
    </section>
  );
}
