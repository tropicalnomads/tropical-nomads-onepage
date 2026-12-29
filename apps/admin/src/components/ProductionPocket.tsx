'use client';

import {
  costCategories,
  formatMoney,
  scenarioTotals,
  settleShow,
  type CostCategory,
  type Locale,
  type Production,
  type ShowSettlement,
} from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { ProductionMutationForm, MutationSubmit } from './AdminMutationForm';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

const sections = ['night', 'money', 'tasks', 'lineup', 'tickets'] as const;
export type ProductionSection = (typeof sections)[number];

const fieldClass = 'mt-1 w-full rounded-2xl border border-white/15 bg-black/20 px-3 py-3 text-base text-ozora-cream';
const buttonClass = 'rounded-full bg-ozora-yellow px-4 py-3 text-sm font-bold text-ozora-ink';
const ghostClass = 'rounded-full border border-white/15 px-4 py-3 text-sm font-bold text-ozora-cream';

const copy = {
  en: {
    night: 'Night',
    money: 'Money',
    tasks: 'Tasks',
    lineup: 'Lineup',
    tickets: 'Tickets',
    site: 'Public page',
    result: 'Result',
    forecast: 'Forecast',
    real: 'Real',
    budget: 'Budget',
    goal: 'Ticket goal',
    out: 'Out',
    inn: 'In',
    short: 'Still short',
    settled: 'Settled',
    launch: 'Add',
    cost: 'Cost',
    income: 'Cash in',
    transfer: 'Transfer',
    who: 'Who',
    to: 'To',
    what: 'What',
    when: 'When',
    category: 'Category',
    channel: 'Channel',
    invoice: 'Has invoice',
    save: 'Save',
    remove: 'Remove',
    conflict: 'Someone else saved this event. The latest version is open. Add the line again.',
    invalid: 'That was not saved. Check the amount and try again.',
    openTasks: 'Open tasks',
    noTasks: 'Nothing open.',
    run: 'Run of show',
    from: 'From',
    destination: 'To',
    addRun: 'Add a ride',
    door: 'Door cash',
    amount: 'Amount',
    note: 'Note',
    owner: 'Owner',
    status: 'Status',
    due: 'Due',
    addTask: 'Add a task',
    pay: 'Turn into a cost',
    stage: 'Stage',
    addStage: 'Add a stage',
    addSlot: 'Add a slot',
    artist: 'Artist',
    genre: 'Genre',
    country: 'Country',
    time: 'Time',
    logistics: 'Logistics',
    kit: 'Kit',
    posted: 'Post',
    travel: 'Travel',
    person: 'Person',
    arrives: 'Arrives',
    leaves: 'Leaves',
    stay: 'Stay',
    addTravel: 'Add travel',
    duplicate: 'Duplicate event',
    duplicateHelp: 'Copies the budget, stage names, and ticket names. Costs, artists, and the airport run stay behind.',
    debrief: 'After the event',
    addNote: 'Add a note',
    lots: 'Lots',
    scenario: 'Scenario',
    addScenario: 'Add a scenario',
    price: 'Price',
    withFee: 'Price with fee',
    quantity: 'Quantity',
    free: 'Free',
    addLot: 'Add a lot',
    prefill: 'Fill quantities from ticket sales',
    heads: 'Heads',
    link: 'Attach this event to the public page',
    wallet: 'Add a person',
    details: 'Event details',
    mark: 'Mark',
    brand: 'Brand',
    city: 'City',
    venue: 'Venue',
    title: 'Title',
    channels: { cash: 'Cash', eventbrite: 'Eventbrite', sumup: 'SumUp', revolut: 'Revolut', list: 'Guest list' },
    categories: {
      food: 'Food',
      art: 'Art',
      audiovisual: 'Audiovisual',
      decor: 'Decor',
      lineup: 'Lineup',
      marketing: 'Marketing',
      operations: 'Operations',
      transport: 'Transport',
      venue: 'Venue',
      accommodation: 'Stay',
    } satisfies Record<CostCategory, string>,
    statuses: { planning: 'Planning', booked: 'Booked', done: 'Done', cancelled: 'Cancelled' },
    taskStatuses: { open: 'Open', doing: 'Doing', to_pay: 'To pay', done: 'Done' },
    tones: { positive: 'Positive', negative: 'Negative', proposal: 'Proposal', note: 'Note' },
    brands: { 'tropical-groove': 'Tropical Groove', 'tropical-nomads': 'Tropical Nomads', other: 'Other' },
  },
  pt: {
    night: 'Noite',
    money: 'Dinheiro',
    tasks: 'Tarefas',
    lineup: 'Lineup',
    tickets: 'Bilhetes',
    site: 'Página pública',
    result: 'Resultado',
    forecast: 'Previsão',
    real: 'Real',
    budget: 'Budget',
    goal: 'Meta de bilhetes',
    out: 'Saídas',
    inn: 'Caixa',
    short: 'Ainda a receber',
    settled: 'Acertado',
    launch: 'Lançar',
    cost: 'Custo',
    income: 'Entrada',
    transfer: 'Acerto',
    who: 'Quem',
    to: 'Para',
    what: 'O quê',
    when: 'Quando',
    category: 'Categoria',
    channel: 'Canal',
    invoice: 'Tem nota',
    save: 'Guardar',
    remove: 'Apagar',
    conflict: 'Alguém gravou este evento. A versão nova está aberta. Lança a linha outra vez.',
    invalid: 'Não gravou. Confere o valor e tenta de novo.',
    openTasks: 'Tarefas abertas',
    noTasks: 'Nada aberto.',
    run: 'Deslocações',
    from: 'De',
    destination: 'Para',
    addRun: 'Adicionar deslocação',
    door: 'Caixa da porta',
    amount: 'Valor',
    note: 'Nota',
    owner: 'Dono',
    status: 'Estado',
    due: 'Prazo',
    addTask: 'Adicionar tarefa',
    pay: 'Virar custo',
    stage: 'Palco',
    addStage: 'Adicionar palco',
    addSlot: 'Adicionar horário',
    artist: 'Artista',
    genre: 'Estilo',
    country: 'País',
    time: 'Hora',
    logistics: 'Log',
    kit: 'Kit',
    posted: 'Post',
    travel: 'Viagem',
    person: 'Pessoa',
    arrives: 'Chegada',
    leaves: 'Saída',
    stay: 'Onde dorme',
    addTravel: 'Adicionar viagem',
    duplicate: 'Duplicar evento',
    duplicateHelp: 'Copia o budget, os nomes dos palcos e os nomes dos lotes. Custos, artistas e o aeroporto ficam para trás.',
    debrief: 'Depois do evento',
    addNote: 'Adicionar nota',
    lots: 'Lotes',
    scenario: 'Cenário',
    addScenario: 'Adicionar cenário',
    price: 'Preço',
    withFee: 'Preço com taxa',
    quantity: 'Quantidade',
    free: 'Grátis',
    addLot: 'Adicionar lote',
    prefill: 'Preencher quantidades com as vendas',
    heads: 'Público',
    link: 'Ligar este evento à página pública',
    wallet: 'Adicionar pessoa',
    details: 'Dados do evento',
    mark: 'Marca',
    brand: 'Marca do evento',
    city: 'Cidade',
    venue: 'Venue',
    title: 'Nome',
    channels: { cash: 'Dinheiro', eventbrite: 'Eventbrite', sumup: 'SumUp', revolut: 'Revolut', list: 'Lista' },
    categories: {
      food: 'Alimentação',
      art: 'Artes',
      audiovisual: 'Audiovisual',
      decor: 'Decora',
      lineup: 'Lineup',
      marketing: 'Marketing',
      operations: 'Operação',
      transport: 'Transporte',
      venue: 'Venue',
      accommodation: 'Acomodação',
    } satisfies Record<CostCategory, string>,
    statuses: { planning: 'A planear', booked: 'Bookada', done: 'Feita', cancelled: 'Cancelada' },
    taskStatuses: { open: 'Aberta', doing: 'A fazer', to_pay: 'A pagar', done: 'Feita' },
    tones: { positive: 'Positivo', negative: 'Negativo', proposal: 'Proposta', note: 'Nota' },
    brands: { 'tropical-groove': 'Tropical Groove', 'tropical-nomads': 'Tropical Nomads', other: 'Outra' },
  },
} as const;

type PocketCopy = (typeof copy)[Locale];

function Hidden({ production, section, intent }: { production: Production; section: ProductionSection; intent: string }) {
  return (
    <>
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={production.id} />
      <input type="hidden" name="version" value={String(production.version)} />
      <input type="hidden" name="section" value={section} />
    </>
  );
}

function Label({ children }: { children: string }) {
  return <span className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{children}</span>;
}

export function ProductionPocket({
  production,
  section,
  notice,
  linkPartyId,
}: {
  production: Production;
  section: ProductionSection;
  notice?: string;
  linkPartyId?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const settled = settleShow(production);
  const short = settled.wallets.filter((wallet) => wallet.balanceCents < 0);
  return (
    <main className="px-4 pb-36 pt-6">
      <div className="mx-auto max-w-lg">
        <p className="text-xs font-bold uppercase tracking-wide text-ozora-turquoise">{text.statuses[production.status]}</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-ozora-cream">{production.title}</h1>
        <p className="mt-2 text-sm text-ozora-cream/70">
          {production.dateStart.slice(0, 10)}
          {production.city !== '' ? ` · ${production.city}` : ''}
          {production.venueName !== '' ? ` · ${production.venueName}` : ''}
        </p>
        <p className="mt-4 font-display text-4xl font-bold text-ozora-cream">{formatMoney(settled.realResultCents, production.currency)}</p>
        <p className="text-sm text-ozora-cream/60">
          {text.result} · {text.forecast} {formatMoney(settled.forecastResultCents, production.currency)}
        </p>
        {short.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-2">
            {short.map((wallet) => (
              <li key={wallet.walletId} className="rounded-2xl bg-ozora-yellow/15 px-4 py-3 text-sm font-bold text-ozora-yellow">
                {wallet.name} {formatMoney(wallet.balanceCents, production.currency)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm font-bold text-ozora-turquoise">{text.settled}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {production.partyId ? (
            <AdminLink href={`/admin/events/${production.partyId}`} className={ghostClass}>
              {text.site}
            </AdminLink>
          ) : null}
          {linkPartyId ? (
            <ProductionMutationForm>
              <Hidden production={production} section={section} intent="link-party" />
              <input type="hidden" name="partyId" value={linkPartyId} />
              <MutationSubmit className={ghostClass}>
                {text.link}
              </MutationSubmit>
            </ProductionMutationForm>
          ) : null}
        </div>
        {notice === 'conflict' ? <p className="mt-4 rounded-2xl bg-ozora-yellow/15 px-4 py-3 text-sm text-ozora-yellow">{text.conflict}</p> : null}
        {notice === 'invalid' ? <p className="mt-4 rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-200">{text.invalid}</p> : null}
        <div className="mt-8">
          {section === 'night' ? <Night production={production} text={text} settled={settled} /> : null}
          {section === 'money' ? <Money production={production} text={text} settled={settled} /> : null}
          {section === 'tasks' ? <Tasks production={production} text={text} /> : null}
          {section === 'lineup' ? <Lineup production={production} text={text} /> : null}
          {section === 'tickets' ? <Tickets production={production} text={text} /> : null}
        </div>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ozora-navy/95 px-2 py-2 backdrop-blur-md" aria-label={production.title}>
        <ul className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {sections.map((item) => {
            const selected = item === section;
            return (
              <li key={item}>
                <AdminLink
                  href={`/production/${production.id}?section=${item}`}
                  aria-current={selected ? 'page' : undefined}
                  className={`block rounded-2xl px-1 py-2 text-center text-xs font-bold ${selected ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/75'}`}
                >
                  {text[item]}
                </AdminLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}

function Night({
  production,
  text,
  settled,
}: {
  production: Production;
  text: PocketCopy;
  settled: ShowSettlement;
}) {
  const open = production.tasks.filter((task) => task.status !== 'done');
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.run}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {production.runs.map((run) => (
            <li key={run.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
              <span>
                {run.at} {run.origin} → {run.destination}
              </span>
              <ProductionMutationForm>
                <Hidden production={production} section="night" intent="remove-run" />
                <input type="hidden" name="runId" value={run.id} />
                <MutationSubmit className="text-xs font-bold text-ozora-cream/60">
                  {text.remove}
                </MutationSubmit>
              </ProductionMutationForm>
            </li>
          ))}
        </ul>
        <ProductionMutationForm className="mt-3 grid gap-3">
          <Hidden production={production} section="night" intent="add-run" />
          <label>
            <Label>{text.time}</Label>
            <input name="at" className={fieldClass} />
          </label>
          <label>
            <Label>{text.from}</Label>
            <input name="origin" required className={fieldClass} />
          </label>
          <label>
            <Label>{text.destination}</Label>
            <input name="destination" required className={fieldClass} />
          </label>
          <MutationSubmit className={buttonClass}>
            {text.addRun}
          </MutationSubmit>
        </ProductionMutationForm>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.door}</h2>
        <p className="mt-1 text-sm text-ozora-cream/60">
          {text.inn} {formatMoney(settled.realInCents, production.currency)}
        </p>
        <ProductionMutationForm className="mt-3 grid gap-3">
          <Hidden production={production} section="night" intent="add-line" />
          <input type="hidden" name="kind" value="inflow" />
          <input type="hidden" name="channel" value="cash" />
          <label>
            <Label>{text.who}</Label>
            <WalletSelect production={production} />
          </label>
          <label>
            <Label>{text.amount}</Label>
            <input name="actual" inputMode="decimal" required className={fieldClass} />
          </label>
          <label>
            <Label>{text.what}</Label>
            <input name="description" className={fieldClass} />
          </label>
          <MutationSubmit className={buttonClass}>
            {text.launch}
          </MutationSubmit>
        </ProductionMutationForm>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.openTasks}</h2>
        {open.length === 0 ? <p className="mt-2 text-sm text-ozora-cream/60">{text.noTasks}</p> : null}
        <ul className="mt-3 flex flex-col gap-2">
          {open.map((task) => (
            <li key={task.id} className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
              <span className="font-bold">{task.title}</span>
              <span className="mt-1 block text-ozora-cream/60">
                {production.wallets.find((wallet) => wallet.id === task.ownerWalletId)?.name} · {text.taskStatuses[task.status]}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <StageList production={production} />
    </div>
  );
}

function Money({ production, text, settled }: { production: Production; text: PocketCopy; settled: ShowSettlement }) {
  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-2 gap-3">
        <Figure label={text.out} value={formatMoney(settled.realOutCents, production.currency)} hint={formatMoney(settled.forecastOutCents, production.currency)} />
        <Figure label={text.inn} value={formatMoney(settled.realInCents, production.currency)} hint={formatMoney(settled.forecastInCents, production.currency)} />
      </section>
      <ul className="flex flex-col gap-2">
        {settled.wallets.map((wallet) => (
          <li key={wallet.walletId} className="flex items-center justify-between rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
            <span>{wallet.name}</span>
            <span className="font-bold">{formatMoney(wallet.balanceCents, production.currency)}</span>
          </li>
        ))}
      </ul>
      {settled.categories.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {settled.categories.map((category) => (
            <li key={category.category} className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
              <span className="font-bold">{text.categories[category.category]}</span>
              <span className="mt-1 block text-ozora-cream/60">
                {text.forecast} {formatMoney(category.forecastCents, production.currency)} · {text.real}{' '}
                {formatMoney(category.realCents, production.currency)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <ProductionMutationForm className="grid gap-3 rounded-[2rem] border border-white/10 p-4">
        <Hidden production={production} section="money" intent="add-line" />
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.launch}</h2>
        <label>
          <Label>{text.what}</Label>
          <NativeSelect name="kind" className={fieldClass} defaultValue="outflow">
            <option value="outflow">{text.cost}</option>
            <option value="inflow">{text.income}</option>
            <option value="transfer">{text.transfer}</option>
          </NativeSelect>
        </label>
        <label>
          <Label>{text.who}</Label>
          <WalletSelect production={production} />
        </label>
        <label>
          <Label>{text.to}</Label>
          <WalletSelect production={production} name="counterWalletId" />
        </label>
        <label>
          <Label>{text.category}</Label>
          <NativeSelect name="category" className={fieldClass} defaultValue="operations">
            {costCategories.map((category) => (
              <option key={category} value={category}>
                {text.categories[category]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          <Label>{text.channel}</Label>
          <NativeSelect name="channel" className={fieldClass} defaultValue="cash">
            {Object.entries(text.channels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          <Label>{text.forecast}</Label>
          <input name="forecast" inputMode="decimal" className={fieldClass} />
        </label>
        <label>
          <Label>{text.real}</Label>
          <input name="actual" inputMode="decimal" className={fieldClass} />
        </label>
        <label>
          <Label>{text.what}</Label>
          <input name="description" className={fieldClass} />
        </label>
        <label>
          <Label>{text.when}</Label>
          <input name="at" type="date" className={fieldClass} />
        </label>
        <label className="flex items-center gap-2 text-sm text-ozora-cream">
          <input type="checkbox" name="hasInvoice" />
          {text.invoice}
        </label>
        <MutationSubmit className={buttonClass}>
          {text.launch}
        </MutationSubmit>
      </ProductionMutationForm>
      <ul className="flex flex-col gap-2">
        {production.lines.map((line) => (
          <li key={line.id} className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
            <span className="font-bold">{line.description || line.kind}</span>
            <span className="mt-1 block text-ozora-cream/60">
              {production.wallets.find((wallet) => wallet.id === line.walletId)?.name}
              {line.actualCents !== undefined ? ` · ${formatMoney(line.actualCents, production.currency)}` : ''}
              {line.forecastCents !== undefined ? ` · ${text.forecast} ${formatMoney(line.forecastCents, production.currency)}` : ''}
            </span>
            <ProductionMutationForm className="mt-2">
              <Hidden production={production} section="money" intent="remove-line" />
              <input type="hidden" name="lineId" value={line.id} />
              <MutationSubmit className="text-xs font-bold text-ozora-cream/60">
                {text.remove}
              </MutationSubmit>
            </ProductionMutationForm>
          </li>
        ))}
      </ul>
      <details className="rounded-[2rem] border border-white/10 p-4">
        <summary className="cursor-pointer font-bold text-ozora-cream">{text.details}</summary>
        <ProductionMutationForm className="mt-4 grid gap-3">
          <Hidden production={production} section="money" intent="header" />
          <label>
            <Label>{text.title}</Label>
            <input name="title" defaultValue={production.title} required className={fieldClass} />
          </label>
          <label>
            <Label>{text.when}</Label>
            <input name="dateStart" type="date" defaultValue={production.dateStart.slice(0, 10)} required className={fieldClass} />
          </label>
          <label>
            <Label>{text.city}</Label>
            <input name="city" defaultValue={production.city} className={fieldClass} />
          </label>
          <label>
            <Label>{text.venue}</Label>
            <input name="venueName" defaultValue={production.venueName} className={fieldClass} />
          </label>
          <label>
            <Label>{text.brand}</Label>
            <NativeSelect name="brand" defaultValue={production.brand} className={fieldClass}>
              {Object.entries(text.brands).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            <Label>{text.status}</Label>
            <NativeSelect name="status" defaultValue={production.status} className={fieldClass}>
              {Object.entries(text.statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            <Label>{text.budget}</Label>
            <input name="budget" inputMode="decimal" defaultValue={(production.budgetCents / 100).toFixed(2)} className={fieldClass} />
          </label>
          <label>
            <Label>{text.goal}</Label>
            <input name="ticketGoal" inputMode="numeric" defaultValue={String(production.ticketGoal)} className={fieldClass} />
          </label>
          <label>
            <Label>{text.mark}</Label>
            <NativeSelect name="mark" defaultValue={production.mark} className={fieldClass}>
              <option value=""> </option>
              <option value="A">A</option>
              <option value="C">C</option>
              <option value="S">S</option>
            </NativeSelect>
          </label>
          <label>
            <span className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">EUR / GBP</span>
            <NativeSelect name="currency" defaultValue={production.currency} className={fieldClass}>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </NativeSelect>
          </label>
          <label>
            <Label>{text.note}</Label>
            <textarea name="note" defaultValue={production.note} rows={3} className={fieldClass} />
          </label>
          <MutationSubmit className={buttonClass}>
            {text.save}
          </MutationSubmit>
        </ProductionMutationForm>
      </details>
      <ProductionMutationForm className="flex gap-2">
        <Hidden production={production} section="money" intent="add-wallet" />
        <input name="name" placeholder={text.wallet} className={fieldClass} />
        <MutationSubmit className={buttonClass}>
          {text.save}
        </MutationSubmit>
      </ProductionMutationForm>
    </div>
  );
}

function Tasks({ production, text }: { production: Production; text: PocketCopy }) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {production.tasks.map((task) => (
          <li key={task.id} className="rounded-[2rem] border border-white/10 p-4">
            <ProductionMutationForm className="grid gap-3">
              <Hidden production={production} section="tasks" intent="set-task" />
              <input type="hidden" name="taskId" value={task.id} />
              <input name="title" defaultValue={task.title} required className={fieldClass} />
              <textarea name="notes" defaultValue={task.notes} rows={2} className={fieldClass} />
              <WalletSelect production={production} name="ownerWalletId" selected={task.ownerWalletId} />
              <NativeSelect name="status" defaultValue={task.status} className={fieldClass}>
                {Object.entries(text.taskStatuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <input name="dueOn" type="date" defaultValue={task.dueOn ?? ''} className={fieldClass} />
              <MutationSubmit className={ghostClass}>
                {text.save}
              </MutationSubmit>
            </ProductionMutationForm>
            {task.status === 'to_pay' && task.lineId === undefined ? (
              <ProductionMutationForm className="mt-3 grid gap-3">
                <Hidden production={production} section="tasks" intent="launch-task" />
                <input type="hidden" name="taskId" value={task.id} />
                <NativeSelect name="category" defaultValue="operations" className={fieldClass}>
                  {costCategories.map((category) => (
                    <option key={category} value={category}>
                      {text.categories[category]}
                    </option>
                  ))}
                </NativeSelect>
                <input name="actual" inputMode="decimal" required placeholder={text.real} className={fieldClass} />
                <input name="forecast" inputMode="decimal" placeholder={text.forecast} className={fieldClass} />
                <MutationSubmit className={buttonClass}>
                  {text.pay}
                </MutationSubmit>
              </ProductionMutationForm>
            ) : null}
          </li>
        ))}
      </ul>
      <ProductionMutationForm className="grid gap-3">
        <Hidden production={production} section="tasks" intent="add-task" />
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.addTask}</h2>
        <input name="title" required className={fieldClass} />
        <textarea name="notes" rows={2} className={fieldClass} />
        <WalletSelect production={production} name="ownerWalletId" />
        <NativeSelect name="status" defaultValue="open" className={fieldClass}>
          {Object.entries(text.taskStatuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <input name="dueOn" type="date" className={fieldClass} />
        <MutationSubmit className={buttonClass}>
          {text.addTask}
        </MutationSubmit>
      </ProductionMutationForm>
    </div>
  );
}

function Lineup({ production, text }: { production: Production; text: PocketCopy }) {
  return (
    <div className="flex flex-col gap-6">
      <ProductionMutationForm>
        <Hidden production={production} section="lineup" intent="duplicate" />
        <MutationSubmit className={buttonClass}>
          {text.duplicate}
        </MutationSubmit>
        <p className="mt-2 text-sm text-ozora-cream/60">{text.duplicateHelp}</p>
      </ProductionMutationForm>
      {production.stages.map((stage) => (
        <section key={stage.id} className="rounded-[2rem] border border-white/10 p-4">
          <h2 className="font-display text-2xl font-bold text-ozora-cream">{stage.name}</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {stage.slots.map((slot) => (
              <li key={slot.id}>
                <ProductionMutationForm className="grid gap-2">
                  <Hidden production={production} section="lineup" intent="save-slot" />
                  <input type="hidden" name="stageId" value={stage.id} />
                  <input type="hidden" name="slotId" value={slot.id} />
                  <input name="startsAt" defaultValue={slot.startsAt} className={fieldClass} />
                  <input name="artistName" defaultValue={slot.artistName} className={fieldClass} />
                  <input name="genre" defaultValue={slot.genre} className={fieldClass} />
                  <input name="country" defaultValue={slot.country} className={fieldClass} />
                  <label className="text-sm text-ozora-cream">
                    <input type="checkbox" name="logistics" defaultChecked={slot.logistics} /> {text.logistics}
                  </label>
                  <label className="text-sm text-ozora-cream">
                    <input type="checkbox" name="kit" defaultChecked={slot.kit} /> {text.kit}
                  </label>
                  <label className="text-sm text-ozora-cream">
                    <input type="checkbox" name="posted" defaultChecked={slot.posted} /> {text.posted}
                  </label>
                  <MutationSubmit className={ghostClass}>
                    {text.save}
                  </MutationSubmit>
                </ProductionMutationForm>
                <ProductionMutationForm>
                  <Hidden production={production} section="lineup" intent="remove-slot" />
                  <input type="hidden" name="stageId" value={stage.id} />
                  <input type="hidden" name="slotId" value={slot.id} />
                  <MutationSubmit className="mt-2 text-xs font-bold text-ozora-cream/60">
                    {text.remove}
                  </MutationSubmit>
                </ProductionMutationForm>
              </li>
            ))}
          </ul>
          <ProductionMutationForm className="mt-3 grid gap-2">
            <Hidden production={production} section="lineup" intent="add-slot" />
            <input type="hidden" name="stageId" value={stage.id} />
            <input name="startsAt" placeholder={text.time} className={fieldClass} />
            <input name="artistName" placeholder={text.artist} className={fieldClass} />
            <input name="genre" placeholder={text.genre} className={fieldClass} />
            <input name="country" placeholder={text.country} className={fieldClass} />
            <MutationSubmit className={ghostClass}>
              {text.addSlot}
            </MutationSubmit>
          </ProductionMutationForm>
        </section>
      ))}
      <ProductionMutationForm className="flex gap-2">
        <Hidden production={production} section="lineup" intent="add-stage" />
        <input name="name" required placeholder={text.stage} className={fieldClass} />
        <MutationSubmit className={buttonClass}>
          {text.addStage}
        </MutationSubmit>
      </ProductionMutationForm>
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.travel}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {production.travel.map((leg) => (
            <li key={leg.id} className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
              <span className="font-bold">{leg.person}</span>
              <span className="mt-1 block text-ozora-cream/60">
                {leg.arrivesAt} {leg.fromPlace} → {leg.departsAt} {leg.toPlace}
                {leg.stay !== '' ? ` · ${leg.stay}` : ''}
              </span>
              <ProductionMutationForm>
                <Hidden production={production} section="lineup" intent="remove-travel" />
                <input type="hidden" name="travelId" value={leg.id} />
                <MutationSubmit className="mt-2 text-xs font-bold text-ozora-cream/60">
                  {text.remove}
                </MutationSubmit>
              </ProductionMutationForm>
            </li>
          ))}
        </ul>
        <ProductionMutationForm className="mt-3 grid gap-2">
          <Hidden production={production} section="lineup" intent="add-travel" />
          <input name="person" required placeholder={text.person} className={fieldClass} />
          <input name="arrivesAt" placeholder={text.arrives} className={fieldClass} />
          <input name="departsAt" placeholder={text.leaves} className={fieldClass} />
          <input name="fromPlace" placeholder={text.from} className={fieldClass} />
          <input name="toPlace" placeholder={text.destination} className={fieldClass} />
          <input name="stay" placeholder={text.stay} className={fieldClass} />
          <MutationSubmit className={buttonClass}>
            {text.addTravel}
          </MutationSubmit>
        </ProductionMutationForm>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.debrief}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {production.debrief.map((note) => (
            <li key={note.id} className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
              <span className="font-bold">{text.tones[note.tone]}</span>
              <span className="mt-1 block">{note.body}</span>
            </li>
          ))}
        </ul>
        <ProductionMutationForm className="mt-3 grid gap-2">
          <Hidden production={production} section="lineup" intent="add-debrief" />
          <NativeSelect name="tone" defaultValue="note" className={fieldClass}>
            {Object.entries(text.tones).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <textarea name="body" required rows={3} className={fieldClass} />
          <MutationSubmit className={buttonClass}>
            {text.addNote}
          </MutationSubmit>
        </ProductionMutationForm>
      </section>
    </div>
  );
}

function Tickets({ production, text }: { production: Production; text: PocketCopy }) {
  return (
    <div className="flex flex-col gap-6">
      {production.partyId ? (
        <ProductionMutationForm>
          <Hidden production={production} section="tickets" intent="prefill" />
          <MutationSubmit className={ghostClass}>
            {text.prefill}
          </MutationSubmit>
        </ProductionMutationForm>
      ) : null}
      {production.scenarios.map((scenario) => {
        const totals = scenarioTotals(scenario);
        return (
          <section key={scenario.id} className="rounded-[2rem] border border-white/10 p-4">
            <h2 className="font-display text-2xl font-bold text-ozora-cream">{scenario.name}</h2>
            <p className="mt-1 text-sm text-ozora-cream/60">
              {text.heads} {totals.heads} · {formatMoney(totals.cents, production.currency)}
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {scenario.lots.map((lot) => (
                <li key={lot.id} className="flex items-start justify-between gap-3 text-sm text-ozora-cream">
                  <span>
                    {lot.name} · {lot.free ? text.free : formatMoney(lot.priceCents, production.currency)} · {lot.quantity}
                  </span>
                  <ProductionMutationForm>
                    <Hidden production={production} section="tickets" intent="remove-lot" />
                    <input type="hidden" name="scenarioId" value={scenario.id} />
                    <input type="hidden" name="lotId" value={lot.id} />
                    <MutationSubmit className="text-xs font-bold text-ozora-cream/60">
                      {text.remove}
                    </MutationSubmit>
                  </ProductionMutationForm>
                </li>
              ))}
            </ul>
            <ProductionMutationForm className="mt-3 grid gap-2">
              <Hidden production={production} section="tickets" intent="add-lot" />
              <input type="hidden" name="scenarioId" value={scenario.id} />
              <input name="name" required placeholder={text.lots} className={fieldClass} />
              <input name="price" inputMode="decimal" placeholder={text.price} className={fieldClass} />
              <input name="priceWithFee" inputMode="decimal" placeholder={text.withFee} className={fieldClass} />
              <input name="quantity" inputMode="numeric" placeholder={text.quantity} className={fieldClass} />
              <label className="text-sm text-ozora-cream">
                <input type="checkbox" name="free" /> {text.free}
              </label>
              <MutationSubmit className={ghostClass}>
                {text.addLot}
              </MutationSubmit>
            </ProductionMutationForm>
          </section>
        );
      })}
      <ProductionMutationForm className="grid gap-2">
        <Hidden production={production} section="tickets" intent="add-scenario" />
        <input name="name" required placeholder={text.scenario} className={fieldClass} />
        <NativeSelect name="kind" defaultValue="projection" className={fieldClass}>
          <option value="projection">{text.forecast}</option>
          <option value="actual">{text.real}</option>
        </NativeSelect>
        <MutationSubmit className={buttonClass}>
          {text.addScenario}
        </MutationSubmit>
      </ProductionMutationForm>
    </div>
  );
}

function StageList({ production }: { production: Production }) {
  if (production.stages.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-4">
      {production.stages.map((stage) => (
        <li key={stage.id}>
          <h2 className="font-display text-xl font-bold text-ozora-cream">{stage.name}</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-ozora-cream/80">
            {stage.slots.map((slot) => (
              <li key={slot.id}>
                {slot.startsAt} {slot.artistName}
                {slot.genre !== '' ? ` · ${slot.genre}` : ''}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-ozora-navy/55 px-4 py-4">
      <p className="text-xs uppercase tracking-wide text-ozora-cream/60">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold text-ozora-cream">{value}</p>
      <p className="text-xs text-ozora-cream/50">{hint}</p>
    </div>
  );
}

function WalletSelect({ production, name = 'walletId', selected }: { production: Production; name?: string; selected?: string }) {
  return (
    <NativeSelect name={name} defaultValue={selected ?? production.wallets[0]?.id} className={fieldClass}>
      {production.wallets.map((wallet) => (
        <option key={wallet.id} value={wallet.id}>
          {wallet.name}
        </option>
      ))}
    </NativeSelect>
  );
}
