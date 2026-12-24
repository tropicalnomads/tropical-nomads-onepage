'use client';

import { useId } from 'react';
import { useFormStatus } from 'react-dom';
import { formatMoney, type Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { doorTakingsDescription } from '../door-revenue';
import { productionFormAction } from '../production-actions';
import { NativeSelect } from '@web/components/ui/NativeSelect';

const channels = ['cash', 'sumup', 'revolut'] as const;

const copy = {
  en: {
    phase: 'After the event',
    title: 'Door takings',
    description: 'Reconcile ticket payments collected at the door by payment method and receiving wallet.',
    total: 'Total collected',
    date: 'Date',
    method: 'Payment method',
    wallet: 'Receiving wallet',
    chooseWallet: 'Select a wallet',
    amount: 'Amount received',
    add: 'Record takings',
    remove: 'Remove',
    removeEntry: 'Remove door takings entry',
    empty: 'No door takings recorded yet.',
    noWallets: 'Add a wallet in Costs before recording door takings.',
    noDate: 'No date',
    noMethod: 'Unknown method',
    noAmount: 'No amount recorded',
    saved: 'Door takings updated.',
    invalid: 'Could not save the change. Check the details and try again.',
    conflict: 'This event changed while you were editing. Review the latest takings and try again.',
    methods: { cash: 'Cash', sumup: 'SumUp', revolut: 'Revolut', eventbrite: 'Eventbrite', list: 'Guest list' },
  },
  pt: {
    phase: 'Depois do evento',
    title: 'Receita da porta',
    description: 'Confira e registre os pagamentos de ingressos recebidos na porta por forma de pagamento e carteira.',
    total: 'Total recebido',
    date: 'Data',
    method: 'Forma de pagamento',
    wallet: 'Carteira que recebeu',
    chooseWallet: 'Selecione uma carteira',
    amount: 'Valor recebido',
    add: 'Registrar receita',
    remove: 'Remover',
    removeEntry: 'Remover lançamento da porta',
    empty: 'Nenhuma receita registrada na porta.',
    noWallets: 'Adicione uma carteira em Custos antes de registrar a receita da porta.',
    noDate: 'Sem data',
    noMethod: 'Forma de pagamento desconhecida',
    noAmount: 'Sem valor registrado',
    saved: 'Receita da porta atualizada.',
    invalid: 'Não foi possível salvar. Confira os dados e tente novamente.',
    conflict: 'O evento foi alterado enquanto você editava. Confira os lançamentos atualizados e tente novamente.',
    methods: { cash: 'Dinheiro', sumup: 'SumUp', revolut: 'Revolut', eventbrite: 'Eventbrite', list: 'Lista de convidados' },
  },
} as const;

const fieldClass = 'mt-1 block w-full min-w-0 rounded-xl border border-white/15 bg-ozora-navy px-3 py-2 text-base text-ozora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow';
const labelClass = 'min-w-0 text-xs font-semibold text-ozora-cream/75';

interface DoorTakingsProps {
  production: Production;
  base: string;
  eventDate: string;
  notice?: string | undefined;
}

function ActionFields({ production, base, intent }: Pick<DoorTakingsProps, 'production' | 'base'> & {
  intent: 'add-line' | 'remove-line';
}) {
  return (
    <>
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="section" value="door" />
      <input type="hidden" name="returnTo" value={base} />
      <input type="hidden" name="id" value={production.id} />
      <input type="hidden" name="version" value={production.version} />
    </>
  );
}

function SubmitButton({ label, className, descriptionId }: {
  label: string;
  className: string;
  descriptionId?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-describedby={descriptionId}
      className={`${className} rounded-lg px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow disabled:opacity-50`}
    >
      {label}
    </button>
  );
}

export function DoorTakings({ production, base, notice, eventDate }: DoorTakingsProps) {
  const { language } = useLanguage();
  const t = copy[language];
  const titleId = useId();
  const entries = production.lines.filter((line) => line.kind === 'inflow' && line.description === doorTakingsDescription);
  const total = entries.reduce((sum, line) => sum + (line.actualCents ?? 0), 0);
  const walletNames = new Map(production.wallets.map((wallet) => [wallet.id, wallet.name]));
  const dateFormat = new Intl.DateTimeFormat(language === 'pt' ? 'pt-BR' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const feedback = notice === 'saved' || notice === 'invalid' || notice === 'conflict' ? t[notice] : undefined;

  return (
    <section aria-labelledby={titleId} className="overflow-clip rounded-[2rem] border border-white/10 bg-ozora-navy/55">
      <header className="flex flex-wrap items-start justify-between gap-3 p-5 md:px-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-ozora-yellow">{t.phase}</p>
          <h2 id={titleId} className="mt-1 font-display text-xl font-bold text-ozora-cream">{t.title}</h2>
          <p className="mt-1 text-sm text-ozora-cream/65">{t.description}</p>
        </div>
        <dl className="rounded-xl border border-ozora-turquoise/20 bg-ozora-turquoise/[0.07] px-3 py-2">
          <dt className="text-xs font-semibold text-ozora-cream/75">{t.total}</dt>
          <dd className="font-display text-xl font-bold tabular-nums text-ozora-turquoise">{formatMoney(total, production.currency)}</dd>
        </dl>
      </header>

      {feedback ? (
        <p
          role={notice === 'saved' ? 'status' : 'alert'}
          className={`mx-5 mb-4 rounded-xl border border-current/20 px-3 py-2 text-sm md:mx-6 ${notice === 'saved' ? 'text-ozora-turquoise' : 'text-ozora-coral'}`}
        >
          {feedback}
        </p>
      ) : null}

      {production.wallets.length ? (
        <form action={productionFormAction} aria-labelledby={titleId} className="grid items-end gap-3 px-5 pb-5 sm:grid-cols-2 md:px-6 xl:grid-cols-4">
          <ActionFields production={production} base={base} intent="add-line" />
          <input type="hidden" name="kind" value="inflow" />
          <input type="hidden" name="description" value={doorTakingsDescription} />
          <label className={labelClass}>
            {t.wallet}
            <NativeSelect name="walletId" required defaultValue={production.wallets.length === 1 ? production.wallets[0]?.id : ''} className={fieldClass}>
              <option value="" disabled>{t.chooseWallet}</option>
              {production.wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
            </NativeSelect>
          </label>
          <label className={labelClass}>
            {t.method}
            <NativeSelect name="channel" defaultValue="cash" className={fieldClass}>
              {channels.map((channel) => <option key={channel} value={channel}>{t.methods[channel]}</option>)}
            </NativeSelect>
          </label>
          <label className={labelClass}>
            {t.date}
            <input name="at" type="date" defaultValue={eventDate} required className={fieldClass} />
          </label>
          <label className={labelClass}>
            {t.amount} ({production.currency})
            <input name="actual" inputMode="decimal" required className={fieldClass} />
          </label>
          <footer className="tn-form-actions col-span-full flex justify-end">
            <SubmitButton label={t.add} className="bg-ozora-yellow text-sm text-ozora-navy hover:bg-ozora-yellow/90" />
          </footer>
        </form>
      ) : (
        <p className="px-5 pb-5 text-sm text-ozora-cream/75 md:px-6">{t.noWallets}</p>
      )}

      {entries.length === 0 ? (
        <p className="border-t border-white/10 px-5 py-4 text-sm text-ozora-cream/65 md:px-6">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-white/10 border-t border-white/10">
          {entries.map((line, index) => {
            const day = line.at.slice(0, 10);
            const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
            const entryId = `${titleId}-entry-${index}`;
            return (
              <li key={line.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 md:px-6">
                <div id={entryId} className="min-w-0 break-words">
                  <p className="text-sm font-bold tabular-nums text-ozora-cream">
                    {line.actualCents === undefined ? t.noAmount : formatMoney(line.actualCents, production.currency)}
                  </p>
                  <p className="text-xs leading-5 text-ozora-cream/70">
                    {Number.isFinite(parsedDate) ? <time dateTime={day}>{dateFormat.format(parsedDate)}</time> : (line.at || t.noDate)}
                    {' · '}{line.channel ? t.methods[line.channel] : t.noMethod}
                    {' · '}{walletNames.get(line.walletId) ?? line.walletId}
                  </p>
                </div>
                <form action={productionFormAction} aria-label={t.removeEntry}>
                  <ActionFields production={production} base={base} intent="remove-line" />
                  <input type="hidden" name="lineId" value={line.id} />
                  <SubmitButton label={t.remove} descriptionId={entryId} className="text-xs text-ozora-coral hover:bg-ozora-coral/10" />
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
