'use client';

import { ArrowRight, ArrowRightLeft, Wallet } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { settleShow, type Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { readTransfer, recordedTransfers, settlementTransfers, type TransferResult } from '../balance-transfers';
import { saveTransfer } from '../production-actions';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { useMutationLock } from './AdminMutationForm';
import { PendingLabel } from './AdminPending';

const copy = {
  en: {
    eyebrow: 'Event finances', title: 'Balances & transfers', intro: 'See who received event money, who paid expenses, and how to reimburse them.',
    wallets: 'Wallet positions', received: 'Event money received', paid: 'Expenses paid', in: 'Transfers in', out: 'Transfers out',
    holding: 'Net held', owed: 'Net to reimburse', even: 'Balanced', noWallets: 'No wallets are configured.',
    suggestions: 'Suggested reimbursements', suggestionHelp: 'These match available funds to expenses paid from pocket. Record a transfer only after it happens.',
    noSuggestions: 'No wallet-to-wallet reimbursements are available with the recorded funds.',
    left: 'Event funds left after suggested reimbursements', short: 'Expenses not covered by recorded event funds',
    use: 'Prefill transfer', record: 'Record a transfer', recordHelp: 'Moves money between wallets without changing the event’s revenue or expenses.',
    from: 'From wallet', to: 'To wallet', select: 'Select a wallet', amount: 'Amount', amountHint: 'Use a decimal point or comma, with up to two decimal places.',
    date: 'Transfer date (optional)', note: 'Reference or note (optional)', save: 'Record transfer', saving: 'Recording…',
    history: 'Transfer history', empty: 'No wallet transfers recorded yet.', noDate: 'No date recorded', unknown: 'Unknown wallet',
    chooseWallets: 'Select a sender and a recipient.', sameWallet: 'Choose two different wallets.', notEnoughWallets: 'At least two wallets are needed to record a transfer.',
    invalidAmount: 'Enter an amount above zero, with up to two decimal places and no thousands separators.', invalidDate: 'Enter a valid transfer date.',
    saved: 'Transfer recorded.', conflict: 'The event changed. Check the refreshed balances and history before trying again.',
    failed: 'Could not confirm the transfer. Check the history before trying again.',
  },
  pt: {
    eyebrow: 'Finanças do evento', title: 'Saldos e transferências', intro: 'Vê quem recebeu dinheiro do evento, quem pagou despesas e como reembolsar essas pessoas.',
    wallets: 'Saldos por carteira', received: 'Receitas do evento recebidas', paid: 'Despesas pagas', in: 'Transferências recebidas', out: 'Transferências enviadas',
    holding: 'Saldo em carteira', owed: 'Total a reembolsar', even: 'Sem saldo pendente', noWallets: 'Não há carteiras configuradas.',
    suggestions: 'Reembolsos sugeridos', suggestionHelp: 'Estas sugestões usam os fundos disponíveis para reembolsar despesas pagas do próprio bolso. Só regista uma transferência depois de a fazeres.',
    noSuggestions: 'Os fundos registados não permitem reembolsos entre carteiras neste momento.',
    left: 'Fundos do evento após os reembolsos sugeridos', short: 'Despesas não cobertas pelos fundos registados',
    use: 'Preencher transferência', record: 'Registar transferência', recordHelp: 'Move dinheiro entre carteiras sem alterar as receitas ou despesas do evento.',
    from: 'Carteira de origem', to: 'Carteira de destino', select: 'Seleciona uma carteira', amount: 'Valor', amountHint: 'Usa ponto ou vírgula e até duas casas decimais.',
    date: 'Data da transferência (opcional)', note: 'Referência ou nota (opcional)', save: 'Registar transferência', saving: 'A registar…',
    history: 'Histórico de transferências', empty: 'Ainda não há transferências entre carteiras.', noDate: 'Sem data registada', unknown: 'Carteira desconhecida',
    chooseWallets: 'Seleciona a origem e o destino.', sameWallet: 'Seleciona duas carteiras diferentes.', notEnoughWallets: 'São necessárias pelo menos duas carteiras para registar uma transferência.',
    invalidAmount: 'Indica um valor positivo, com até duas casas decimais e sem separadores de milhares.', invalidDate: 'Indica uma data de transferência válida.',
    saved: 'Transferência registada.', conflict: 'O evento foi alterado. Confirma os saldos e o histórico atualizados antes de tentares novamente.',
    failed: 'Não foi possível confirmar a transferência. Verifica o histórico antes de tentares novamente.',
  },
} as const;

const panel = 'min-w-0 rounded-3xl border border-white/10 bg-ozora-navy/35 p-3 sm:p-5';
const heading = 'font-display text-xl font-bold text-ozora-cream';
const muted = 'text-sm text-ozora-cream/70';
const field = 'mt-1 block w-full min-w-0 max-w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2.5 text-base text-ozora-cream [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-turquoise max-sm:min-h-11 max-sm:py-2 sm:text-sm';
const initial = { from: '', to: '', amount: '' };

export function BalancesPanel({ production, walletAccounts = {} }: { production: Production; walletAccounts?: Readonly<Record<string, string>> }) {
  const { language } = useLanguage();
  const text = copy[language];
  const locale = language === 'pt' ? 'pt-PT' : production.currency === 'GBP' ? 'en-GB' : 'en-IE';
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: production.currency });
  const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const money = (cents: number) => formatter.format(cents / 100);
  const { wallets } = settleShow(production);
  const names = new Map(wallets.map((wallet) => [wallet.walletId, wallet.name]));
  const { transfers, stillHeld, stillUncovered } = settlementTransfers(wallets);
  const history = recordedTransfers(production.lines);
  const [values, setValues] = useState(initial);
  const [notice, setNotice] = useState<TransferResult>();
  const amountInput = useRef<HTMLInputElement>(null);
  const { active, lock, run } = useMutationLock<'transfer'>();
  const pending = active !== null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = readTransfer(data);
    setNotice(parsed.error);
    if (parsed.error) return;
    void run('transfer', async () => {
      try {
        const result = await saveTransfer(production.id, production.version, data);
        if (result === 'saved') {
          form.reset();
          setValues(initial);
        }
        setNotice(result);
      } catch {
        setNotice('failed');
      }
    });
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <header className={panel}>
        <p className="text-xs font-bold uppercase tracking-widest text-ozora-turquoise">{text.eyebrow}</p>
        <h2 className="mt-1 font-display text-2xl font-bold text-ozora-cream">{text.title}</h2>
        <p className={`mt-1 ${muted}`}>{text.intro}</p>
      </header>

      <section>
        <h3 className={heading}>{text.wallets}</h3>
        {wallets.length === 0 ? <p className={`mt-2 ${muted}`}>{text.noWallets}</p> : null}
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {wallets.map((wallet) => (
            <li key={wallet.walletId} className={panel}>
              <p className="flex items-start gap-2 font-bold text-ozora-cream">
                <Wallet aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-ozora-turquoise" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{wallet.name}{walletAccounts[wallet.walletId] ? ` · ${walletAccounts[wallet.walletId]}` : ''}</span>
              </p>
              <p className={`mt-2 font-display text-2xl font-bold tabular-nums [overflow-wrap:anywhere] ${wallet.balanceCents < 0 ? 'text-ozora-yellow' : 'text-ozora-turquoise'}`}>{money(Math.abs(wallet.balanceCents))}</p>
              <p className={muted}>{wallet.balanceCents < 0 ? text.owed : wallet.balanceCents > 0 ? text.holding : text.even}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
                {([[text.received, wallet.holdingCents], [text.paid, wallet.paidCents], [text.in, wallet.transferInCents], [text.out, wallet.transferOutCents]] as const).map(([label, amount]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-ozora-cream/70">{label}</dt>
                    <dd className="text-sm font-semibold tabular-nums text-ozora-cream [overflow-wrap:anywhere]">{money(amount)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h3 className={heading}>{text.suggestions}</h3>
          <p className={`mt-1 ${muted}`}>{text.suggestionHelp}</p>
          {transfers.length === 0 ? <p className={`mt-4 ${muted}`}>{text.noSuggestions}</p> : (
            <ul className="mt-3 divide-y divide-white/10">
              {transfers.map(({ from, to, cents }) => (
                <li key={`${from}:${to}`} className="grid gap-2 py-3 text-sm text-ozora-cream sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:py-2">
                  <p className="min-w-0 [overflow-wrap:anywhere]"><span className="sr-only">{text.from}: </span>{names.get(from)} <span aria-hidden="true">→</span> <span className="sr-only">{text.to}: </span>{names.get(to)} <strong className="text-ozora-turquoise max-sm:block sm:ml-1">{money(cents)}</strong></p>
                  <button type="button" disabled={pending} className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-bold hover:bg-white/10 disabled:opacity-50 max-sm:min-h-11" onClick={() => {
                    setValues({ from, to, amount: (cents / 100).toFixed(2) });
                    setNotice(undefined);
                    amountInput.current?.focus();
                  }}>{text.use}</button>
                </li>
              ))}
            </ul>
          )}
          {stillHeld > 0 ? <p className={`mt-3 [overflow-wrap:anywhere] ${muted}`}>{text.left}: <strong className="text-ozora-cream">{money(stillHeld)}</strong></p> : null}
          {stillUncovered > 0 ? <p className={`mt-3 [overflow-wrap:anywhere] ${muted}`}>{text.short}: <strong className="text-ozora-yellow">{money(stillUncovered)}</strong></p> : null}
        </section>

        <form onSubmit={submit} className={panel} aria-labelledby="balance-transfer-heading">
          <h3 id="balance-transfer-heading" className={`flex items-center gap-2 ${heading}`}><ArrowRightLeft size={18} aria-hidden="true" className="shrink-0 text-ozora-turquoise" />{text.record}</h3>
          <p className={`mt-1 ${muted}`}>{text.recordHelp}</p>
          {wallets.length < 2 ? <p className={`mt-3 ${muted}`}>{text.notEnoughWallets}</p> : (
            <fieldset disabled={pending} className="mt-4 grid min-w-0 gap-3 text-sm font-semibold text-ozora-cream sm:grid-cols-2">
              <label className="min-w-0">{text.from}
                <NativeSelect required name="walletId" className={field} value={values.from} onChange={(event) => setValues({ ...values, from: event.target.value })}>
                  <option value="">{text.select}</option>
                  {wallets.map((wallet) => <option key={wallet.walletId} value={wallet.walletId} disabled={wallet.walletId === values.to}>{wallet.name}</option>)}
                </NativeSelect>
              </label>
              <label className="min-w-0">{text.to}
                <NativeSelect required name="counterWalletId" className={field} value={values.to} onChange={(event) => setValues({ ...values, to: event.target.value })}>
                  <option value="">{text.select}</option>
                  {wallets.map((wallet) => <option key={wallet.walletId} value={wallet.walletId} disabled={wallet.walletId === values.from}>{wallet.name}</option>)}
                </NativeSelect>
              </label>
              <label className="min-w-0">{text.amount} ({production.currency})
                <input ref={amountInput} id="balance-transfer-amount" aria-describedby="balance-amount-help" required name="actual" inputMode="decimal" className={field} value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} />
                <span id="balance-amount-help" className="mt-1 block text-xs font-normal text-ozora-cream/70">{text.amountHint}</span>
              </label>
              <label className="min-w-0">{text.date}<input name="at" type="date" className={`${field} max-sm:appearance-none`} /></label>
              <label className="min-w-0 sm:col-span-2">{text.note}<input name="description" className={field} /></label>
            </fieldset>
          )}
          {notice ? <p role={notice === 'saved' ? 'status' : 'alert'} className={`mt-3 text-sm ${notice === 'saved' ? 'text-ozora-turquoise' : 'text-ozora-yellow'}`}>{text[notice]}</p> : null}
          {wallets.length >= 2 ? (
            <footer className="tn-form-actions mt-4 grid sm:flex sm:justify-end">
              <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-ozora-yellow px-4 py-2 font-bold text-ozora-ink disabled:opacity-60"><PendingLabel pending={pending} label={text.saving}>{text.save}</PendingLabel></button>
            </footer>
          ) : null}
        </form>
      </div>

      <section className={panel}>
        <h3 className={heading}>{text.history}</h3>
        {history.length === 0 ? <p className={`mt-2 ${muted}`}>{text.empty}</p> : (
          <ul className="mt-2 divide-y divide-white/10">
            {history.map((line) => {
              const date = new Date(`${line.at}T00:00:00Z`);
              return (
                <li key={line.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 text-sm text-ozora-cream">
                  <div className="min-w-0">
                    <p className="font-semibold [overflow-wrap:anywhere]">
                      <span className="sr-only">{text.from}: </span>{names.get(line.walletId) ?? text.unknown}{' '}
                      <ArrowRight size={15} aria-hidden="true" className="inline align-text-bottom text-ozora-turquoise" />{' '}
                      <span className="sr-only">{text.to}: </span>{names.get(line.counterWalletId ?? '') ?? text.unknown}
                    </p>
                    <p className={`mt-1 [overflow-wrap:anywhere] ${muted}`}>{Number.isFinite(date.getTime()) ? dateFormatter.format(date) : line.at || text.noDate}{line.description ? ` · ${line.description}` : ''}</p>
                  </div>
                  <p className="min-w-0 font-bold tabular-nums text-ozora-cream [overflow-wrap:anywhere]">{line.actualCents === undefined ? '—' : money(line.actualCents)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
