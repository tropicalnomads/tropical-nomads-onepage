'use client';

import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus } from 'lucide-react';
import { type ReactNode, useState, useTransition } from 'react';
import {
  costCategories,
  formatMoney,
  moneyChannels,
  settleShow,
  ticketsToCover,
  type CostCategory,
  type Locale,
  type Production,
} from 'tropical-nomads-shared';
import { displayedCountryFlag } from '@web/artists/flag';
import { CountryMark } from '@web/components/ui/CountryMark';
import { useLanguage } from '@web/i18n/provider';
import { artistBookingHref, artistProfileHref, lineupAct, lineupActParts, lineupGenres, type LineupArtist } from '../lineup-artists';
import { productionFormAction } from '../production-actions';
import { ArtistBookingPanel } from './ArtistBookingPanel';

const fieldClass = 'mt-1 w-full rounded-2xl border border-white/15 bg-black/20 px-3 py-2 text-sm text-ozora-cream';
const buttonClass = 'rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink';
const ghostClass = 'rounded-full border border-white/15 px-3 py-2 text-xs font-bold text-ozora-cream';

const text = {
  en: {
    result: 'Result',
    out: 'Money out',
    inn: 'Money in',
    short: 'Still short',
    settled: 'Everyone is settled',
    goal: 'Tickets',
    tasks: 'Open tasks',
    lineup: 'First times',
    none: 'Nothing here yet.',
    up: 'Up',
    down: 'Down',
    save: 'Save',
    remove: 'Remove',
    add: 'Add',
    cost: 'Add a cost',
    transfer: 'Transfer',
    who: 'Who',
    to: 'To',
    what: 'What',
    forecast: 'Forecast',
    real: 'Real',
    category: 'Category',
    income: 'Add money in',
    channel: 'Channel',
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
    statuses: { open: 'Open', doing: 'Doing', to_pay: 'To pay', done: 'Done' },
    pay: 'Turn into a cost',
    addTask: 'Add a task',
    stage: 'Add a stage',
    slot: 'Add a time',
    artist: 'Artist',
    genre: 'Genre',
    time: 'Time',
    budget: 'Budget',
    chart: 'Ticket sales',
    chartEmpty: 'No ticket sales on the site yet.',
    coverForecast: 'Tickets to cover the forecast',
    coverReal: 'Tickets to cover what is already spent',
    covered: 'Covered',
    atPrice: 'At',
    emptyLineup: 'The lineup is empty. Add a stage, then the times.',
    whoPaid: 'Who paid',
    date: 'Date',
    invoice: 'Invoice',
    categoryTotal: 'By category',
    total: 'Total',
    arrive: 'Arrives',
    leave: 'Leaves',
    stayPlace: 'Staying at',
    addStay: 'Add a stay',
    person: 'Person',
    shuttle: 'Shuttle',
    addShuttle: 'Add a ride',
    from: 'From',
    toPlace: 'To',
    calendar: 'Who is in town',
    emptyStay: 'No arrivals yet.',
    yes: 'Yes',
    no: 'No',
  },
  pt: {
    result: 'Resultado',
    out: 'Saídas',
    inn: 'Entradas',
    short: 'Ainda a receber',
    settled: 'Tudo acertado',
    goal: 'Bilhetes',
    tasks: 'Tarefas abertas',
    lineup: 'Primeiros horários',
    none: 'Nada aqui ainda.',
    up: 'Subir',
    down: 'Descer',
    save: 'Guardar',
    remove: 'Apagar',
    add: 'Adicionar',
    cost: 'Lançar custo',
    transfer: 'Transferir',
    who: 'Quem',
    to: 'Para',
    what: 'O quê',
    forecast: 'Previsão',
    real: 'Real',
    category: 'Categoria',
    income: 'Lançar entrada',
    channel: 'Canal',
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
    statuses: { open: 'Aberta', doing: 'A fazer', to_pay: 'A pagar', done: 'Feita' },
    pay: 'Virar custo',
    addTask: 'Adicionar tarefa',
    stage: 'Adicionar palco',
    slot: 'Adicionar horário',
    artist: 'Artista',
    genre: 'Estilo',
    time: 'Hora',
    budget: 'Orçamento',
    chart: 'Venda de bilhetes',
    chartEmpty: 'Ainda não há vendas no site.',
    coverForecast: 'Bilhetes para cobrir a previsão',
    coverReal: 'Bilhetes para cobrir o que já foi gasto',
    covered: 'Coberto',
    atPrice: 'A',
    emptyLineup: 'O lineup está vazio. Adiciona um palco e depois os horários.',
    whoPaid: 'Quem pagou',
    date: 'Data',
    invoice: 'Fatura',
    categoryTotal: 'Por categoria',
    total: 'Total',
    arrive: 'Chega',
    leave: 'Sai',
    stayPlace: 'Onde fica',
    addStay: 'Adicionar estadia',
    person: 'Pessoa',
    shuttle: 'Transporte',
    addShuttle: 'Adicionar boleia',
    from: 'De',
    toPlace: 'Para',
    calendar: 'Quem está na cidade',
    emptyStay: 'Ainda não há chegadas.',
    yes: 'Sim',
    no: 'Não',
  },
} as const;

function copy(language: Locale) {
  return text[language];
}

function Hidden({ production, part, intent, returnTo }: { production: Production; part: string; intent: string; returnTo: string }) {
  return (
    <>
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={production.id} />
      <input type="hidden" name="version" value={String(production.version)} />
      <input type="hidden" name="section" value={part} />
      <input type="hidden" name="returnTo" value={returnTo} />
    </>
  );
}

function WalletSelect({ production, name = 'walletId' }: { production: Production; name?: string }) {
  return (
    <select name={name} defaultValue={production.wallets[0]?.id} className={fieldClass}>
      {production.wallets.map((wallet) => (
        <option key={wallet.id} value={wallet.id}>
          {wallet.name}
        </option>
      ))}
    </select>
  );
}

function SalesChart({ series, label, empty }: { series: readonly { day: string; amount: number }[]; label: string; empty: string }) {
  const quiet = series.length === 0 || series.every((point) => point.amount === 0);
  if (quiet) {
    return <p className="text-sm text-ozora-cream/60">{empty}</p>;
  }
  const width = 640;
  const height = 160;
  const pad = 8;
  const innerW = width - pad * 2;
  const innerH = height - 24;
  const max = series.reduce((peak, point) => Math.max(peak, point.amount), 0);
  const coords = series.map((point, index) => {
    const x = pad + (index * innerW) / Math.max(series.length - 1, 1);
    const y = 8 + (1 - (max === 0 ? 0 : point.amount / max)) * innerH;
    return { x, y };
  });
  const line = coords.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const first = coords[0];
  const last = coords[coords.length - 1];
  const area = first && last ? `${line} L${last.x.toFixed(1)} ${(8 + innerH).toFixed(1)} L${first.x.toFixed(1)} ${(8 + innerH).toFixed(1)} Z` : '';
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full text-ozora-turquoise" role="img" aria-label={label}>
      <path d={area} fill="currentColor" opacity="0.18" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function DashboardPanel({
  production,
  base,
  sold,
  goal,
  series,
}: {
  production: Production;
  base: string;
  sold: number;
  goal: number;
  series: readonly { day: string; amount: number }[];
}) {
  const language = useLanguage().language;
  const label = copy(language);
  const settled = settleShow(production);
  const short = settled.wallets.filter((wallet) => wallet.balanceCents < 0);
  const open = production.tasks.filter((task) => task.status !== 'done').slice(0, 4);
  const first = production.stages[0];
  const ticketGoal = goal || production.ticketGoal;
  const resultClass = settled.realResultCents < 0 ? 'text-ozora-coral' : 'text-ozora-yellow';
  const card = 'rounded-3xl border border-white/10 bg-ozora-navy/55 p-4';
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <a href={`${base}?part=sales`} className={card}>
          <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.inn}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ozora-yellow">{formatMoney(settled.realInCents, production.currency)}</p>
        </a>
        <a href={`${base}?part=costs`} className={card}>
          <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.out}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ozora-coral">{formatMoney(settled.realOutCents, production.currency)}</p>
        </a>
      </div>
      <a href={`${base}?part=balances`} className={card}>
        <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.result}</p>
        <p className={`mt-2 font-display text-4xl font-bold ${resultClass}`}>{formatMoney(settled.realResultCents, production.currency)}</p>
      </a>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href={`${base}?part=costs`} className={card}>
          <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.budget}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ozora-cream">{formatMoney(production.budgetCents, production.currency)}</p>
          <p className="mt-1 text-sm text-ozora-cream/60">
            {label.real} {formatMoney(settled.realOutCents, production.currency)}
          </p>
        </a>
        <a href={`${base}?part=sales`} className={card}>
          <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.goal}</p>
          <p className="mt-2 font-display text-3xl font-bold text-ozora-cream">
            {sold}
            <span className="text-xl text-ozora-cream/50"> / {ticketGoal}</span>
          </p>
          <p className="mt-1 text-sm text-ozora-cream/60">{formatMoney(settled.realInCents, production.currency)}</p>
        </a>
      </div>
      <section className={card}>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.chart}</h2>
        <div className="mt-3">
          <SalesChart series={series} label={label.chart} empty={label.chartEmpty} />
        </div>
      </section>
      <section className="rounded-3xl border border-white/10 p-4">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.short}</h2>
        {short.length === 0 ? <p className="mt-2 text-sm text-ozora-turquoise">{label.settled}</p> : null}
        <ul className="mt-2 flex flex-col gap-1">
          {short.map((wallet) => (
            <li key={wallet.walletId} className="text-sm font-bold text-ozora-yellow">
              {wallet.name} {formatMoney(wallet.balanceCents, production.currency)}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-3xl border border-white/10 p-4">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.lineup}</h2>
        {first ? (
          <ul className="mt-2 text-sm text-ozora-cream/80">
            {first.slots.slice(0, 6).map((slot) => (
              <li key={slot.id}>
                {slot.startsAt} {slot.artistName}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ozora-cream/60">{label.none}</p>
        )}
      </section>
      <section className="rounded-3xl border border-white/10 p-4">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.tasks}</h2>
        {open.length === 0 ? <p className="mt-2 text-sm text-ozora-cream/60">{label.none}</p> : null}
        <ul className="mt-2 text-sm text-ozora-cream/80">
          {open.map((task) => (
            <li key={task.id}>{task.title}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const lineupCopy = {
  en: { schedule: 'Set times', editStage: 'Rename stage', editSlot: 'Edit set', editEnd: 'Set closing time', stageName: 'Stage name', addStage: 'Add stage', addSlot: 'Add set', cancel: 'Cancel', noSlots: 'No sets scheduled yet.', acts: 'Artist / Genre', b2b: 'B2B set', b2bArtist: 'Second artist', end: 'The End', endMissing: 'Closing time not set', drag: 'Drag to another time', move: 'Move set' },
  pt: { schedule: 'Horários dos sets', editStage: 'Renomear palco', editSlot: 'Editar set', editEnd: 'Definir encerramento', stageName: 'Nome do palco', addStage: 'Adicionar palco', addSlot: 'Adicionar set', cancel: 'Cancelar', noSlots: 'Ainda não há sets agendados.', acts: 'Artista / Estilo', b2b: 'Set B2B', b2bArtist: 'Segundo artista', end: 'Fim', endMissing: 'Horário de encerramento não definido', drag: 'Arrastar para outro horário', move: 'Mover set' },
};

const lineupControl = 'inline-flex min-h-10 shrink-0 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-white/15 px-3 text-sm font-semibold text-ozora-cream hover:border-ozora-yellow/50 hover:text-ozora-yellow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow disabled:cursor-default disabled:opacity-30 [&::-webkit-details-marker]:hidden';

function LineupEditor({ label, add, iconOnly, children }: { label: string; add?: boolean; iconOnly?: boolean; children: ReactNode }) {
  const Icon = add ? Plus : Pencil;
  return (
    <details className="group min-w-0" onReset={(event) => {
      const editor = event.currentTarget;
      editor.open = false;
      editor.querySelector('summary')?.focus();
    }}>
      <summary aria-label={label} title={label} className={`${lineupControl} w-fit group-open:border-ozora-yellow/50 group-open:text-ozora-yellow ${iconOnly ? 'absolute right-4 top-1/2 -translate-y-1/2 group-open:top-2 group-open:translate-y-0 sm:right-5' : ''}`}>
        <Icon size={16} aria-hidden="true" />
        <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
      </summary>
      <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3 sm:p-4">
        {children}
      </div>
    </details>
  );
}

function lineupDropIndex(x: number, y: number, stageId: string, slots: readonly { id: string }[]): number {
  const row = document.elementsFromPoint(x, y)
    .map((element) => element.closest('[data-stage-id][data-slot-id]'))
    .find((element): element is HTMLElement => element instanceof HTMLElement && element.dataset.stageId === stageId);
  const slotId = row?.dataset.slotId;
  return slotId ? slots.findIndex((slot) => slot.id === slotId) : -1;
}

function LineupFormActions({ submit }: { submit: string }) {
  const { language } = useLanguage();
  return (
    <div className="col-span-full flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
      <button type="reset" className={`${lineupControl} min-h-9 border-transparent`}>{lineupCopy[language].cancel}</button>
      <button type="submit" className={`${buttonClass} min-h-9`}>{submit}</button>
    </div>
  );
}

function LineupArtistFields({ label, value = '', required }: { label: string; value?: string; required?: boolean }) {
  const { language } = useLanguage();
  const text = lineupCopy[language];
  const [first, ...partners] = value.split(/\s+b2b\s+/i);
  return (
    <>
      <label className="min-w-0 text-xs font-semibold text-ozora-cream/75">
        {label}
        <input name="artistName" defaultValue={first} list="lineup-artists" required={required} className={fieldClass} />
      </label>
      <div className="group/b2b col-span-full space-y-3">
        <label className="inline-flex cursor-pointer items-center gap-2 py-1 text-sm font-semibold text-ozora-cream/85">
          <input name="isB2b" type="checkbox" defaultChecked={partners.length > 0} className="size-4 accent-ozora-yellow" />
          {text.b2b}
        </label>
        <label className="hidden min-w-0 text-xs font-semibold text-ozora-cream/75 group-has-[:checked]/b2b:block">
          {text.b2bArtist}
          <input name="b2bArtist" defaultValue={partners.join(' b2b ')} list="lineup-artists" className={fieldClass} />
        </label>
      </div>
    </>
  );
}

export function LineupPanel({ production, returnTo, artists, closingTime = '', publishedArtists = [], bookingKey, notice }: {
  production: Production; returnTo: string; artists: readonly LineupArtist[]; closingTime?: string;
  publishedArtists?: readonly string[]; bookingKey?: string | undefined; notice?: string | undefined;
}) {
  const language = useLanguage().language;
  const label = copy(language);
  const text = lineupCopy[language];
  const [drag, setDrag] = useState<{ stageId: string; slotId: string; toIndex: number } | null>(null);
  const [pending, startTransition] = useTransition();
  function dropArtist(stageId: string, slotId: string, toIndex: number) {
    const data = new FormData();
    data.set('intent', 'reorder-slot');
    data.set('id', production.id);
    data.set('version', String(production.version));
    data.set('section', 'lineup');
    data.set('returnTo', returnTo);
    data.set('stageId', stageId);
    data.set('slotId', slotId);
    data.set('toIndex', String(toIndex));
    startTransition(() => {
      void productionFormAction(data);
    });
  }
  const artistChoices = [...new Map(artists.map((artist) => [artist.name, artist])).values()];
  const actsOf = (name: string, ids?: readonly string[], primary?: string) =>
    lineupActParts(name, artistChoices).flatMap((part, index) => index % 2 !== 0 ? [] : [
      lineupAct(part, artistChoices, ids?.[index / 2] || (index === 0 ? primary : undefined)),
    ]);
  const lineup = [
    ...production.stages.flatMap((stage) => stage.slots.flatMap((slot) => actsOf(slot.artistName, slot.artistIds, slot.artistId))),
    ...publishedArtists.flatMap((name) => actsOf(name)),
  ];
  const directory = [...new Map([
    ...(production.artistBookings ?? []).filter((booking) => booking.name).map((booking) => [booking.id, { key: booking.id, name: booking.name, profile: undefined }] as const),
    ...lineup.filter((act) => act.name).map((act) => [act.key, act] as const),
  ]).values()];
  const active = directory.find((act) => act.key === bookingKey);
  if (active) {
    return <ArtistBookingPanel production={production} base={returnTo} artist={{
      key: active.key,
      name: active.name,
      ...(active.profile ? {
        profileId: active.profile.id,
        country: active.profile.country,
        ...(displayedCountryFlag(active.profile.isoCountry, active.profile.flag) ? { flag: displayedCountryFlag(active.profile.isoCountry, active.profile.flag) } : {}),
        genres: active.profile.genres,
      } : {}),
    }} notice={notice} />;
  }
  return (
    <div key={production.version} className="flex flex-col gap-5">
      <datalist id="lineup-artists">
        {artistChoices.map((artist) => (
          <option key={artist.name} value={artist.name} />
        ))}
      </datalist>
      <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.schedule}</h2>
      {production.stages.length === 0 ? <p className="text-sm text-ozora-cream/70">{label.emptyLineup}</p> : null}
      <div className={`grid items-start gap-4 ${production.stages.length > 1 ? 'xl:grid-cols-2' : ''}`}>
      {production.stages.map((stage) => {
        const stageEnd = stage.endsAt || closingTime;
        return (
        <section key={stage.id} className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-ozora-navy/45">
          <div className="relative border-b border-white/10 px-4 py-4 sm:px-5">
          <h3 className="flex min-h-10 items-center break-words pr-14 font-display text-lg font-bold text-ozora-cream [overflow-wrap:anywhere]">{stage.name}</h3>
          <LineupEditor label={`${text.editStage}: ${stage.name}`} iconOnly>
          <form action={productionFormAction} className="grid gap-4">
            <Hidden production={production} part="lineup" intent="rename-stage" returnTo={returnTo} />
            <input type="hidden" name="stageId" value={stage.id} />
            <label className="min-w-0 flex-1 text-xs font-semibold text-ozora-cream/75">
              {text.stageName}
              <input name="name" required defaultValue={stage.name} className={fieldClass} />
            </label>
            <LineupFormActions submit={label.save} />
          </form>
          </LineupEditor>
          </div>
          {stage.slots.length ? (
            <div aria-hidden="true" className="grid grid-cols-[1.5rem_3.5rem_1fr] gap-3 bg-black/15 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ozora-cream/65 sm:px-5">
              <span /><span>{label.time}</span><span>{text.acts}</span>
            </div>
          ) : <p className="px-4 py-5 text-sm text-ozora-cream/70">{text.noSlots}</p>}
          <ul className="divide-y divide-white/10">
            {stage.slots.map((slot, index) => {
              const actParts = lineupActParts(slot.artistName, artistChoices);
              const acts = actParts.filter((_, partIndex) => partIndex % 2 === 0)
                .map((part, actIndex) => lineupAct(part, artistChoices, slot.artistIds?.[actIndex] || (actIndex === 0 ? slot.artistId : undefined)));
              const genre = lineupGenres(acts.map((act) => act.profile)) ?? slot.genre;
              const dragged = drag?.slotId === slot.id;
              const targeted = drag?.stageId === stage.id && drag.toIndex === index && !dragged;
              return (
                <li
                  key={slot.id}
                  data-stage-id={stage.id}
                  data-slot-id={slot.id}
                  className={`relative px-4 py-3 sm:px-5 ${dragged ? 'opacity-40' : ''} ${targeted ? 'bg-ozora-yellow/10' : ''}`}
                  style={dragged ? { pointerEvents: 'none' } : undefined}
                >
                  <div className="grid min-h-10 grid-cols-[1.5rem_3.5rem_minmax(0,1fr)] items-center gap-3 pr-14">
                    <button
                      type="button"
                      className="inline-flex h-8 w-6 cursor-grab items-center justify-center text-ozora-cream/55 hover:text-ozora-yellow active:cursor-grabbing disabled:cursor-default"
                      style={{ touchAction: 'none' }}
                      aria-label={`${text.drag}: ${slot.artistName}`}
                      title={text.drag}
                      disabled={pending}
                      onPointerDown={(event) => {
                        if (event.button !== 0 || pending) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setDrag({ stageId: stage.id, slotId: slot.id, toIndex: index });
                      }}
                      onPointerMove={(event) => {
                        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                        const toIndex = lineupDropIndex(event.clientX, event.clientY, stage.id, stage.slots);
                        if (toIndex < 0) return;
                        setDrag({ stageId: stage.id, slotId: slot.id, toIndex });
                      }}
                      onPointerUp={(event) => {
                        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                        event.currentTarget.releasePointerCapture(event.pointerId);
                        const toIndex = lineupDropIndex(event.clientX, event.clientY, stage.id, stage.slots);
                        setDrag(null);
                        if (toIndex >= 0 && toIndex !== index) dropArtist(stage.id, slot.id, toIndex);
                      }}
                      onPointerCancel={() => setDrag(null)}
                    >
                      <GripVertical size={16} aria-hidden="true" />
                    </button>
                    <span className="text-sm font-semibold tabular-nums text-ozora-yellow">{slot.startsAt || '—'}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-semibold text-ozora-cream">
                        {actParts.map((part, partIndex) => {
                          if (partIndex % 2 !== 0) {
                            return <span key={partIndex} className="text-xs font-medium text-ozora-cream/65">{part.trim()}</span>;
                          }
                          const act = acts[partIndex / 2]!;
                          const known = act.profile;
                          const flag = displayedCountryFlag(known?.isoCountry, known?.flag) ?? known?.country;
                          return act.name ? (
                            <a key={partIndex} href={artistProfileHref(act)} className="inline-flex min-w-0 items-center gap-1.5 hover:text-ozora-turquoise hover:underline">
                              <span className="[overflow-wrap:anywhere]">{act.name}</span>
                              {flag ? <CountryMark flag={flag} /> : null}
                            </a>
                          ) : <span key={partIndex}>—</span>;
                        })}
                      </div>
                      {genre && <p className="mt-0.5 break-words text-xs text-ozora-cream/70">{genre}</p>}
                    </div>
                  </div>
                  <LineupEditor label={`${text.editSlot}: ${slot.artistName || slot.startsAt}`} iconOnly>
                  <form action={productionFormAction} className="grid items-end gap-4 sm:grid-cols-[minmax(7rem,1fr)_minmax(0,2fr)]">
                    <Hidden production={production} part="lineup" intent="save-slot" returnTo={returnTo} />
                    <input type="hidden" name="stageId" value={stage.id} />
                    <input type="hidden" name="slotId" value={slot.id} />
                    <input type="hidden" name="logistics" value={slot.logistics ? 'on' : ''} />
                    <input type="hidden" name="kit" value={slot.kit ? 'on' : ''} />
                    <input type="hidden" name="posted" value={slot.posted ? 'on' : ''} />
                    <input type="hidden" name="country" value={slot.country} />
                    <label className="text-xs font-semibold text-ozora-cream/75">
                      {label.time}
                      <input name="startsAt" defaultValue={slot.startsAt} placeholder="19:00" className={fieldClass} />
                    </label>
                    <LineupArtistFields label={label.artist} value={slot.artistName} />
                    <LineupFormActions submit={label.save} />
                  </form>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                    <span className="mr-auto text-xs font-semibold text-ozora-cream/70">{text.move}</span>
                    <form action={productionFormAction}>
                      <Hidden production={production} part="lineup" intent="move-slot" returnTo={returnTo} />
                      <input type="hidden" name="stageId" value={stage.id} />
                      <input type="hidden" name="slotId" value={slot.id} />
                      <input type="hidden" name="direction" value="up" />
                      <button type="submit" disabled={index === 0} className={lineupControl} aria-label={`${label.up}: ${slot.artistName}`} title={label.up}>
                        <ArrowUp size={16} aria-hidden="true" />
                      </button>
                    </form>
                    <form action={productionFormAction}>
                      <Hidden production={production} part="lineup" intent="move-slot" returnTo={returnTo} />
                      <input type="hidden" name="stageId" value={stage.id} />
                      <input type="hidden" name="slotId" value={slot.id} />
                      <input type="hidden" name="direction" value="down" />
                      <button type="submit" disabled={index === stage.slots.length - 1} className={lineupControl} aria-label={`${label.down}: ${slot.artistName}`} title={label.down}>
                        <ArrowDown size={16} aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                  </LineupEditor>
                </li>
              );
            })}
          </ul>
          <div className="relative border-t border-ozora-yellow/25 bg-ozora-yellow/5 px-4 py-3 sm:px-5">
            <div className="grid min-h-10 grid-cols-[1.5rem_3.5rem_minmax(0,1fr)] items-center gap-3 pr-14">
              <span />
              <time className="text-sm font-semibold tabular-nums text-ozora-yellow">{stageEnd || '—'}</time>
              <div className="min-w-0">
                <p className="font-display font-bold text-ozora-cream">{text.end}</p>
                {stageEnd ? null : <p className="text-xs text-ozora-cream/70">{text.endMissing}</p>}
              </div>
            </div>
            <LineupEditor label={`${text.editEnd}: ${stage.name}`} iconOnly>
              <form action={productionFormAction} className="grid gap-4">
                <Hidden production={production} part="lineup" intent="set-stage-end" returnTo={returnTo} />
                <input type="hidden" name="stageId" value={stage.id} />
                <label className="text-xs font-semibold text-ozora-cream/75">
                  {text.end}
                  <input name="endsAt" type="time" defaultValue={stageEnd} className={`${fieldClass} max-w-48 [color-scheme:dark]`} />
                </label>
                <LineupFormActions submit={label.save} />
              </form>
            </LineupEditor>
          </div>
          <div className="border-t border-white/10 p-4 sm:px-5">
          <LineupEditor label={text.addSlot} add>
          <form action={productionFormAction} className="grid items-end gap-4 sm:grid-cols-[minmax(7rem,1fr)_minmax(0,2fr)]">
            <Hidden production={production} part="lineup" intent="add-slot" returnTo={returnTo} />
            <input type="hidden" name="stageId" value={stage.id} />
            <label className="text-xs font-semibold text-ozora-cream/75">
              {label.time}
              <input name="startsAt" type="time" required className={`${fieldClass} [color-scheme:dark]`} />
            </label>
            <LineupArtistFields label={label.artist} required />
            <LineupFormActions submit={text.addSlot} />
          </form>
          </LineupEditor>
          </div>
        </section>
        );
      })}
      </div>
      <LineupEditor label={text.addStage} add>
      <form action={productionFormAction} className="grid gap-4">
        <Hidden production={production} part="lineup" intent="add-stage" returnTo={returnTo} />
        <label className="min-w-0 flex-1 text-xs font-semibold text-ozora-cream/75">
          {text.stageName}
          <input name="name" required className={fieldClass} />
        </label>
        <LineupFormActions submit={text.addStage} />
      </form>
      </LineupEditor>
      {directory.length ? (
        <section className="rounded-2xl border border-white/10 bg-ozora-navy/45 p-4 sm:p-5">
          <h3 className="font-display font-bold text-ozora-cream">{language === 'pt' ? 'Reservas dos artistas' : 'Artist bookings'}</h3>
          <p className="mt-1 text-sm text-ozora-cream/70">{language === 'pt' ? 'Contato, contrato, cachê, arquivos e logística.' : 'Contacts, contracts, fees, files, and travel.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {directory.map((act) => <a key={act.key} className={lineupControl} href={artistProfileHref(act)}>{act.name}</a>)}
          </div>
        </section>
      ) : null}
    </div>
  );
}

const categoryTone: Record<CostCategory, string> = {
  food: 'bg-ozora-coral/20 text-ozora-coral',
  art: 'bg-ozora-yellow/20 text-ozora-yellow',
  audiovisual: 'bg-ozora-turquoise/20 text-ozora-turquoise',
  decor: 'bg-white/10 text-ozora-cream',
  lineup: 'bg-ozora-ink text-ozora-cream',
  marketing: 'bg-ozora-yellow/30 text-ozora-yellow',
  operations: 'bg-ozora-coral/10 text-ozora-cream',
  transport: 'bg-ozora-turquoise/10 text-ozora-turquoise',
  venue: 'bg-ozora-navy text-ozora-cream',
  accommodation: 'bg-white/15 text-ozora-cream',
};

function moneyCellText(cents: number | undefined, currency: Production['currency']): string {
  return cents === undefined ? '—' : formatMoney(cents, currency);
}

export function CostsPanel({ production, returnTo }: { production: Production; returnTo: string }) {
  const language = useLanguage().language;
  const label = copy(language);
  const costs = production.lines.filter((line) => line.kind === 'outflow');
  const totals = costCategories.map((category) => {
    const rows = costs.filter((line) => line.category === category);
    return {
      category,
      forecast: rows.reduce((sum, line) => sum + (line.forecastCents ?? line.actualCents ?? 0), 0),
      real: rows.reduce((sum, line) => sum + (line.actualCents ?? 0), 0),
    };
  });
  const forecastTotal = totals.reduce((sum, row) => sum + row.forecast, 0);
  const realTotal = totals.reduce((sum, row) => sum + row.real, 0);
  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-x-auto rounded-3xl border border-white/10">
        <table className="w-full min-w-[46rem] text-left text-sm text-ozora-cream">
          <thead className="text-xs uppercase tracking-wide text-ozora-cream/55">
            <tr>
              <th className="px-3 py-3 font-bold">{label.whoPaid}</th>
              <th className="px-3 py-3 font-bold">{label.date}</th>
              <th className="px-3 py-3 font-bold">{label.forecast}</th>
              <th className="px-3 py-3 font-bold">{label.real}</th>
              <th className="px-3 py-3 font-bold">{label.what}</th>
              <th className="px-3 py-3 font-bold">{label.category}</th>
              <th className="px-3 py-3 font-bold">{label.invoice}</th>
              <th className="px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {costs.map((line) => (
              <tr key={line.id} className="border-t border-white/10">
                <td className="px-3 py-3">{production.wallets.find((wallet) => wallet.id === line.walletId)?.name}</td>
                <td className="px-3 py-3 whitespace-nowrap">{line.at || '—'}</td>
                <td className="px-3 py-3 whitespace-nowrap">{moneyCellText(line.forecastCents, production.currency)}</td>
                <td className="px-3 py-3 whitespace-nowrap">{moneyCellText(line.actualCents, production.currency)}</td>
                <td className="px-3 py-3">{line.description}</td>
                <td className="px-3 py-3">
                  <span className={`rounded-full px-2 py-1 text-xs font-bold ${categoryTone[line.category ?? 'operations']}`}>
                    {label.categories[line.category ?? 'operations']}
                  </span>
                </td>
                <td className="px-3 py-3">{line.hasInvoice ? label.yes : label.no}</td>
                <td className="px-3 py-3">
                  <form action={productionFormAction}>
                    <Hidden production={production} part="costs" intent="remove-line" returnTo={returnTo} />
                    <input type="hidden" name="lineId" value={line.id} />
                    <button type="submit" className={ghostClass}>
                      {label.remove}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="overflow-x-auto rounded-3xl border border-white/10">
        <table className="w-full min-w-[28rem] text-left text-sm text-ozora-cream">
          <caption className="px-3 py-3 text-left font-display text-xl font-bold text-ozora-cream">{label.categoryTotal}</caption>
          <thead className="text-xs uppercase tracking-wide text-ozora-cream/55">
            <tr>
              <th className="px-3 py-3 font-bold">{label.category}</th>
              <th className="px-3 py-3 font-bold">{label.forecast}</th>
              <th className="px-3 py-3 font-bold">{label.real}</th>
            </tr>
          </thead>
          <tbody>
            {totals.map((row) => (
              <tr key={row.category} className="border-t border-white/10">
                <td className="px-3 py-3">
                  <span className={`rounded-full px-2 py-1 text-xs font-bold ${categoryTone[row.category]}`}>{label.categories[row.category]}</span>
                </td>
                <td className="px-3 py-3">{formatMoney(row.forecast, production.currency)}</td>
                <td className="px-3 py-3">{formatMoney(row.real, production.currency)}</td>
              </tr>
            ))}
            <tr className="border-t border-white/20 font-bold">
              <td className="px-3 py-3">{label.total}</td>
              <td className="px-3 py-3">{formatMoney(forecastTotal, production.currency)}</td>
              <td className="px-3 py-3">{formatMoney(realTotal, production.currency)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <form action={productionFormAction} className="grid gap-2 rounded-3xl border border-white/10 p-4 sm:grid-cols-2">
        <Hidden production={production} part="costs" intent="add-line" returnTo={returnTo} />
        <input type="hidden" name="kind" value="outflow" />
        <h2 className="font-display text-xl font-bold text-ozora-cream sm:col-span-2">{label.cost}</h2>
        <WalletSelect production={production} />
        <select name="category" defaultValue="operations" className={fieldClass}>
          {costCategories.map((category) => (
            <option key={category} value={category}>
              {label.categories[category]}
            </option>
          ))}
        </select>
        <input name="at" type="date" className={fieldClass} aria-label={label.date} />
        <input name="description" placeholder={label.what} className={fieldClass} />
        <input name="forecast" inputMode="decimal" placeholder={label.forecast} className={fieldClass} />
        <input name="actual" inputMode="decimal" placeholder={label.real} className={fieldClass} />
        <label className="flex items-center gap-2 text-sm text-ozora-cream">
          <input name="hasInvoice" type="checkbox" />
          {label.invoice}
        </label>
        <button type="submit" className={buttonClass}>
          {label.add}
        </button>
      </form>
    </div>
  );
}

export function BalancesPanel({ production, returnTo }: { production: Production; returnTo: string }) {
  const language = useLanguage().language;
  const label = copy(language);
  const settled = settleShow(production);
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-2 sm:grid-cols-2">
        {settled.wallets.map((wallet) => (
          <li key={wallet.walletId} className="rounded-3xl border border-white/10 p-4">
            <p className="text-sm text-ozora-cream/60">{wallet.name}</p>
            <p className={`mt-1 font-display text-2xl font-bold ${wallet.balanceCents < 0 ? 'text-ozora-yellow' : 'text-ozora-cream'}`}>
              {formatMoney(wallet.balanceCents, production.currency)}
            </p>
          </li>
        ))}
      </ul>
      <form action={productionFormAction} className="grid gap-2 rounded-3xl border border-white/10 p-4">
        <Hidden production={production} part="balances" intent="add-line" returnTo={returnTo} />
        <input type="hidden" name="kind" value="transfer" />
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.transfer}</h2>
        <label className="text-xs font-bold uppercase text-ozora-cream/55">
          {label.who}
          <WalletSelect production={production} />
        </label>
        <label className="text-xs font-bold uppercase text-ozora-cream/55">
          {label.to}
          <WalletSelect production={production} name="counterWalletId" />
        </label>
        <input name="actual" inputMode="decimal" required placeholder={label.real} className={fieldClass} />
        <input name="description" placeholder={label.what} className={fieldClass} />
        <button type="submit" className={buttonClass}>
          {label.add}
        </button>
      </form>
    </div>
  );
}

export function TasksPanel({ production, returnTo }: { production: Production; returnTo: string }) {
  const language = useLanguage().language;
  const label = copy(language);
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {production.tasks.map((task) => (
          <li key={task.id} className="rounded-3xl border border-white/10 p-4">
            <p className="font-bold text-ozora-cream">{task.title}</p>
            <p className="text-sm text-ozora-cream/60">
              {production.wallets.find((wallet) => wallet.id === task.ownerWalletId)?.name} · {label.statuses[task.status]}
            </p>
            {task.status === 'to_pay' && task.lineId === undefined ? (
              <form action={productionFormAction} className="mt-3 flex flex-wrap gap-2">
                <Hidden production={production} part="tasks" intent="launch-task" returnTo={returnTo} />
                <input type="hidden" name="taskId" value={task.id} />
                <select name="category" defaultValue="operations" className={fieldClass}>
                  {costCategories.map((category) => (
                    <option key={category} value={category}>
                      {label.categories[category]}
                    </option>
                  ))}
                </select>
                <input name="actual" inputMode="decimal" required placeholder={label.real} className={fieldClass} />
                <button type="submit" className={buttonClass}>
                  {label.pay}
                </button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
      <form action={productionFormAction} className="grid gap-2">
        <Hidden production={production} part="tasks" intent="add-task" returnTo={returnTo} />
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.addTask}</h2>
        <input name="title" required className={fieldClass} />
        <WalletSelect production={production} name="ownerWalletId" />
        <select name="status" defaultValue="open" className={fieldClass}>
          {Object.entries(label.statuses).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonClass}>
          {label.add}
        </button>
      </form>
    </div>
  );
}

export function SalesInflows({
  production,
  returnTo,
  priceCents,
  priceName,
}: {
  production: Production;
  returnTo: string;
  priceCents?: number;
  priceName?: string;
}) {
  const language = useLanguage().language;
  const label = copy(language);
  const inflows = production.lines.filter((line) => line.kind === 'inflow');
  const settled = settleShow(production);
  const forecastNeed = priceCents === undefined ? undefined : ticketsToCover(settled.forecastOutCents - settled.realInCents, priceCents);
  const realNeed = priceCents === undefined ? undefined : ticketsToCover(settled.realOutCents - settled.realInCents, priceCents);
  const coverText = (count: number | undefined) => {
    if (count === undefined || priceCents === undefined) {
      return '—';
    }
    if (count === 0) {
      return label.covered;
    }
    return `${count} · ${label.atPrice} ${formatMoney(priceCents, production.currency)}${priceName ? ` (${priceName})` : ''}`;
  };
  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-3xl border border-white/10 bg-ozora-navy/55 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.coverForecast}</p>
          <p className="mt-2 font-display text-2xl font-bold text-ozora-yellow">{coverText(forecastNeed)}</p>
          <p className="mt-1 text-sm text-ozora-cream/60">{formatMoney(settled.forecastOutCents, production.currency)}</p>
        </section>
        <section className="rounded-3xl border border-white/10 bg-ozora-navy/55 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-ozora-cream/55">{label.coverReal}</p>
          <p className="mt-2 font-display text-2xl font-bold text-ozora-cream">{coverText(realNeed)}</p>
          <p className="mt-1 text-sm text-ozora-cream/60">{formatMoney(settled.realOutCents, production.currency)}</p>
        </section>
      </div>
      <form action={productionFormAction} className="grid gap-2 rounded-3xl border border-white/10 p-4">
        <Hidden production={production} part="sales" intent="add-line" returnTo={returnTo} />
        <input type="hidden" name="kind" value="inflow" />
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.income}</h2>
        <WalletSelect production={production} />
        <select name="channel" defaultValue="eventbrite" className={fieldClass}>
          {moneyChannels.map((channel) => (
            <option key={channel} value={channel}>
              {label.channels[channel]}
            </option>
          ))}
        </select>
        <input name="actual" inputMode="decimal" required placeholder={label.real} className={fieldClass} />
        <input name="description" placeholder={label.what} className={fieldClass} />
        <button type="submit" className={buttonClass}>
          {label.add}
        </button>
      </form>
      <ul className="flex flex-col gap-2">
        {inflows.map((line) => (
          <li key={line.id} className="flex items-center justify-between rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
            <span>
              {line.description || (line.channel ? label.channels[line.channel] : '')}
              {line.actualCents !== undefined ? ` · ${formatMoney(line.actualCents, production.currency)}` : ''}
            </span>
            <form action={productionFormAction}>
              <Hidden production={production} part="sales" intent="remove-line" returnTo={returnTo} />
              <input type="hidden" name="lineId" value={line.id} />
              <button type="submit" className={ghostClass}>
                {label.remove}
              </button>
            </form>
          </li>
        ))}
      </ul>
      {production.scenarios.map((scenario) => (
        <section key={scenario.id} className="rounded-3xl border border-white/10 p-4">
          <h2 className="font-display text-xl font-bold text-ozora-cream">{scenario.name}</h2>
          <ul className="mt-2 text-sm text-ozora-cream/80">
            {scenario.lots.map((lot) => (
              <li key={lot.id}>
                {lot.name} · {lot.quantity} · {formatMoney(lot.priceCents, production.currency)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function stayDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value.trim());
  if (!match) {
    return undefined;
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4] ?? 0), Number(match[5] ?? 0)));
}

function dayStamp(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysBetween(start: Date, end: Date): string[] {
  const days: string[] = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  while (cursor.getTime() <= last.getTime() && days.length < 21) {
    days.push(dayStamp(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function shortDay(value: string, language: 'en' | 'pt'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return value;
  }
  return new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-IE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))),
  );
}

export function LogisticsPanel({ production, returnTo, partyDate }: { production: Production; returnTo: string; partyDate: string }) {
  const language = useLanguage().language;
  const label = copy(language);
  const artistTravel = (production.artistBookings ?? []).filter((booking) => booking.arrivesAt || booking.departsAt || booking.stay || booking.logistics);
  const calendarRows = [
    ...production.travel.map((leg) => ({ ...leg, key: `travel:${leg.id}`, href: undefined })),
    ...artistTravel.map((booking) => ({
      ...booking,
      key: `booking:${booking.id}`,
      person: booking.name || booking.id,
      href: artistBookingHref(returnTo, booking.id),
    })),
  ].filter((leg) => leg.arrivesAt || leg.departsAt);
  const stamps = calendarRows.flatMap((leg) => [stayDate(leg.arrivesAt), stayDate(leg.departsAt)]).filter((item): item is Date => item !== undefined);
  const party = stayDate(partyDate);
  if (party) {
    stamps.push(party);
  }
  const first = stamps.reduce<Date | undefined>((earliest, date) => (earliest === undefined || date < earliest ? date : earliest), undefined);
  const last = stamps.reduce<Date | undefined>((latest, date) => (latest === undefined || date > latest ? date : latest), undefined);
  const days = first && last ? daysBetween(first, last) : [];
  const partyKey = party ? dayStamp(party) : partyDate.slice(0, 10);
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.calendar}</h2>
        {days.length === 0 ? <p className="mt-2 text-sm text-ozora-cream/60">{label.emptyStay}</p> : null}
        {days.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-separate border-spacing-1 text-sm text-ozora-cream">
              <thead>
                <tr>
                  <th className="w-32" />
                  {days.map((day) => (
                    <th key={day} className={`px-1 py-2 text-xs font-bold ${day === partyKey ? 'text-ozora-yellow' : 'text-ozora-cream/55'}`}>
                      {shortDay(day, language)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {calendarRows.map((leg) => {
                  const arrival = stayDate(leg.arrivesAt);
                  const departure = stayDate(leg.departsAt);
                  const arrive = arrival ?? departure;
                  const leave = departure ?? arrival;
                  return (
                    <tr key={leg.key}>
                      <th className="pr-2 text-left text-sm font-bold">{leg.href ? <a href={leg.href} className="text-ozora-turquoise hover:underline">{leg.person}</a> : leg.person}</th>
                      {days.map((day) => {
                        const here = arrive && leave ? day >= dayStamp(arrive) && day <= dayStamp(leave) : false;
                        return <td key={day} className={`h-8 rounded-md ${here ? 'bg-ozora-yellow' : 'bg-white/5'} ${day === partyKey ? 'ring-1 ring-ozora-turquoise' : ''}`} />;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      {artistTravel.length ? (
        <section>
          <h2 className="font-display text-xl font-bold text-ozora-cream">{language === 'pt' ? 'Logística dos artistas' : 'Artist travel'}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {artistTravel.map((booking) => (
              <li key={booking.id} className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
                <a className="font-semibold text-ozora-turquoise hover:underline" href={artistBookingHref(returnTo, booking.id)}>{booking.name || booking.id}</a>
                <p className="text-ozora-cream/70">{[booking.arrivesAt.replace('T', ' '), booking.departsAt.replace('T', ' ')].filter(Boolean).join(' → ')}{booking.stay ? ` · ${booking.stay}` : ''}</p>
                {booking.logistics ? <p className="mt-1 whitespace-pre-wrap text-ozora-cream/80">{booking.logistics}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ul className="flex flex-col gap-2">
        {production.travel.map((leg) => (
          <li key={leg.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
            <span>
              <span className="font-bold">{leg.person}</span>
              <span className="block text-ozora-cream/60">
                {leg.arrivesAt} → {leg.departsAt}
                {leg.stay !== '' ? ` · ${leg.stay}` : ''}
              </span>
            </span>
            <form action={productionFormAction}>
              <Hidden production={production} part="logistics" intent="remove-travel" returnTo={returnTo} />
              <input type="hidden" name="travelId" value={leg.id} />
              <button type="submit" className={ghostClass}>
                {label.remove}
              </button>
            </form>
          </li>
        ))}
      </ul>
      <form action={productionFormAction} className="grid gap-2 rounded-3xl border border-white/10 p-4 sm:grid-cols-2">
        <Hidden production={production} part="logistics" intent="add-travel" returnTo={returnTo} />
        <h2 className="font-display text-xl font-bold text-ozora-cream sm:col-span-2">{label.addStay}</h2>
        <input name="person" required placeholder={label.person} className={fieldClass} />
        <input name="stay" placeholder={label.stayPlace} className={fieldClass} />
        <label className="text-xs font-bold uppercase text-ozora-cream/55">
          {label.arrive}
          <input name="arrivesAt" type="datetime-local" required className={fieldClass} />
        </label>
        <label className="text-xs font-bold uppercase text-ozora-cream/55">
          {label.leave}
          <input name="departsAt" type="datetime-local" required className={fieldClass} />
        </label>
        <button type="submit" className={buttonClass}>
          {label.add}
        </button>
      </form>
      <section>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{label.shuttle}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {production.runs.map((run) => (
            <li key={run.id} className="flex items-center justify-between rounded-2xl border border-white/10 px-4 py-3 text-sm text-ozora-cream">
              <span>
                {run.at} · {run.origin} → {run.destination}
              </span>
              <form action={productionFormAction}>
                <Hidden production={production} part="logistics" intent="remove-run" returnTo={returnTo} />
                <input type="hidden" name="runId" value={run.id} />
                <button type="submit" className={ghostClass}>
                  {label.remove}
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
      <form action={productionFormAction} className="grid gap-2 rounded-3xl border border-white/10 p-4 sm:grid-cols-3">
        <Hidden production={production} part="logistics" intent="add-run" returnTo={returnTo} />
        <h2 className="font-display text-xl font-bold text-ozora-cream sm:col-span-3">{label.addShuttle}</h2>
        <input name="at" placeholder={label.time} className={fieldClass} />
        <input name="origin" required placeholder={label.from} className={fieldClass} />
        <input name="destination" required placeholder={label.toPlace} className={fieldClass} />
        <button type="submit" className={buttonClass}>
          {label.add}
        </button>
      </form>
    </div>
  );
}
