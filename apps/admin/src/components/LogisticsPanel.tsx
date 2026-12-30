'use client';

import { useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { logisticsKinds, type ArtistLogistics, type Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { artistBookingHref, lineupScheduleNames, type LineupArtist } from '../lineup-artists';
import { buildLogisticsAgenda, logisticsMonthDays, type AgendaEntry, type AgendaKind } from '../logistics-agenda';
import { ProductionMutationForm } from './AdminMutationForm';
import { disclosure, operationField as field, heading, labelClass, muted, OperationFields, OperationNotice, OperationSubmit, surface } from './OperationsFields';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    title: 'Artist logistics', intro: 'Add each arrangement for the artists who need it and assign the person responsible. They get a task.',
    add: 'Add arrangement', artist: 'Artist', arrangement: 'Arrangement', when: 'When', detail: 'Place or notes', responsible: 'Responsible', task: 'Task',
    save: 'Save arrangement', edit: 'Edit', close: 'Close', removeDuty: 'Remove arrangement', keptTask: 'A paid task stays in Tasks.',
    none: 'No artist arrangements yet. Add a pickup, stay, flight or anything else an artist needs.',
    lineupArtist: 'Choose an artist', guest: 'Artist name', noArtists: 'Add the artist to the lineup first, or type a guest name.',
    openTasks: 'Open in Tasks', status: { open: 'Open', doing: 'Doing', to_pay: 'To pay', done: 'Done' },
    agenda: 'Daily agenda', calendar: 'Calendar', all: 'Clear date filter', previous: 'Previous month', next: 'Next month',
    event: 'Event day', unscheduled: 'No calendar date', empty: 'Nothing scheduled for this day.', noDays: 'No dated entries yet.',
    travel: 'Travel & stays', shuttle: 'Shuttle runs', addTravel: 'Add travel or a stay', addRun: 'Add a shuttle run',
    person: 'Person or group', place: 'Accommodation', arrives: 'Arrival', departs: 'Departure', from: 'From', to: 'To',
    at: 'Date and time', remove: 'Remove', noTravel: 'No manual travel or stay records.', noRuns: 'No shuttle runs.',
    bookingHelp: 'Update artist travel in its Lineup booking. Use these forms for manual travel and shuttles.',
    kinds: { arrival: 'Arrival', departure: 'Departure', stay: 'Stay', shuttle: 'Shuttle', duty: 'Arrangement', note: 'Booking notes' },
    duties: { pickup: 'Pickup', dropoff: 'Drop-off', stay: 'Stay', flight: 'Flight', other: 'Other' },
  },
  pt: {
    title: 'Logística dos artistas', intro: 'Adiciona cada necessidade dos artistas e escolhe quem fica responsável. Essa pessoa recebe uma tarefa.',
    add: 'Adicionar logística', artist: 'Artista', arrangement: 'Logística', when: 'Quando', detail: 'Local ou notas', responsible: 'Responsável', task: 'Tarefa',
    save: 'Guardar logística', edit: 'Editar', close: 'Fechar', removeDuty: 'Remover logística', keptTask: 'Uma tarefa já paga permanece em Tarefas.',
    none: 'Ainda não há logística de artistas. Adiciona uma recolha, estadia, voo ou outra necessidade.',
    lineupArtist: 'Escolhe um artista', guest: 'Nome do artista', noArtists: 'Adiciona o artista ao lineup primeiro ou escreve o nome de um convidado.',
    openTasks: 'Abrir em Tarefas', status: { open: 'Em aberto', doing: 'A fazer', to_pay: 'A pagar', done: 'Feito' },
    agenda: 'Agenda diária', calendar: 'Calendário', all: 'Limpar filtro de data', previous: 'Mês anterior', next: 'Mês seguinte',
    event: 'Dia do evento', unscheduled: 'Sem data no calendário', empty: 'Nada agendado para este dia.', noDays: 'Ainda não há registos com data.',
    travel: 'Viagens e estadias', shuttle: 'Transportes', addTravel: 'Adicionar viagem ou estadia', addRun: 'Adicionar transporte',
    person: 'Pessoa ou grupo', place: 'Alojamento', arrives: 'Chegada', departs: 'Partida', from: 'De', to: 'Para',
    at: 'Data e hora', remove: 'Remover', noTravel: 'Sem registos manuais de viagens ou estadias.', noRuns: 'Sem transportes agendados.',
    bookingHelp: 'Atualiza a viagem dos artistas na respetiva reserva do Lineup. Usa estes formulários para viagens e transportes manuais.',
    kinds: { arrival: 'Chegada', departure: 'Partida', stay: 'Estadia', shuttle: 'Transporte', duty: 'Logística', note: 'Notas da reserva' },
    duties: { pickup: 'Recolha', dropoff: 'Entrega', stay: 'Estadia', flight: 'Voo', other: 'Outro' },
  },
} as const;

const kindClass: Record<AgendaKind, string> = {
  arrival: 'text-ozora-turquoise', departure: 'text-ozora-coral', stay: 'text-ozora-cream/75',
  shuttle: 'text-ozora-yellow', duty: 'text-ozora-turquoise', note: 'text-ozora-cream/75',
};

const calendarControl = 'grid min-h-10 min-w-10 shrink-0 place-items-center rounded-xl border border-white/15 text-ozora-cream hover:bg-white/10 max-md:min-h-11 max-md:min-w-11';

type Props = { production: Production; returnTo: string; partyDate: string; notice?: string | undefined; artists?: readonly LineupArtist[] };

function sameName(left: string, right: string) {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

function dayDate(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

function monthOffset(month: string, offset: number) {
  const first = dayDate(`${month}-01`);
  first.setUTCMonth(first.getUTCMonth() + offset);
  return first.toISOString().slice(0, 7);
}

function AgendaEntries({ entries, returnTo }: {
  entries: AgendaEntry[];
  returnTo: string;
}) {
  const t = copy[useLanguage().language];
  if (!entries.length) return <p className={`mt-2 ${muted}`}>{t.empty}</p>;
  return (
    <ul className="mt-2 divide-y divide-white/10">
      {entries.map((entry) => (
        <li key={entry.key} className="grid gap-1 py-2 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-3">
          <div className="min-w-0 break-words text-xs font-semibold">
            <span className={kindClass[entry.kind]}>{t.kinds[entry.kind]}</span>
            {entry.time ? <span className="ml-2 text-ozora-cream/70 sm:ml-0 sm:block">{entry.time}</span> : null}
          </div>
          <div className="min-w-0 break-words text-sm">
            {entry.bookingId ? <AdminLink href={artistBookingHref(returnTo, entry.bookingId)} className="font-bold text-ozora-turquoise hover:underline">{entry.name}</AdminLink> : <span className="font-bold text-ozora-cream">{entry.name}</span>}
            {entry.detail ? <p className="whitespace-pre-wrap text-ozora-cream/70">{entry.detail}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ArrangementForm({ production, returnTo, intent, options, item, onPendingChange }: {
  production: Production;
  returnTo: string;
  intent: 'add-logistics' | 'set-logistics';
  options: readonly string[];
  item?: ArtistLogistics;
  onPendingChange?: (pending: boolean) => void;
}) {
  const t = copy[useLanguage().language];
  const choices = [...new Set([...(item ? [item.artistName] : []), ...options])];
  const [name, setName] = useState(item?.artistName || choices[0] || '');
  const booking = production.artistBookings?.find((entry) => sameName(entry.name, name));
  return (
    <ProductionMutationForm onPendingChange={onPendingChange} className="grid gap-3 sm:grid-cols-2">
      <OperationFields production={production} section="logistics" intent={intent} returnTo={returnTo} />
      {item ? <input type="hidden" name="logisticsId" value={item.id} /> : null}
      <input type="hidden" name="bookingId" value={booking?.id ?? ''} />
      {choices.length ? (
        <label className={labelClass}>{t.artist}
          <NativeSelect name="artistName" required value={name} onChange={(event) => setName(event.target.value)} className={field}>
            {choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
          </NativeSelect>
        </label>
      ) : (
        <label className={`${labelClass} sm:col-span-2`}>{t.guest}<input name="artistName" required defaultValue={item?.artistName} className={field} /></label>
      )}
      <label className={labelClass}>{t.arrangement}
        <NativeSelect name="kind" defaultValue={item?.kind ?? 'pickup'} className={field}>
          {logisticsKinds.map((kind) => <option key={kind} value={kind}>{t.duties[kind]}</option>)}
        </NativeSelect>
      </label>
      <label className={labelClass}>{t.when}<input name="when" type="datetime-local" defaultValue={item?.when} className={field} /></label>
      <label className={labelClass}>{t.responsible}
        <NativeSelect name="ownerWalletId" required defaultValue={item?.ownerWalletId || production.wallets[0]?.id} className={field}>
          {production.wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
        </NativeSelect>
      </label>
      <label className={`${labelClass} sm:col-span-2`}>{t.detail}<textarea name="detail" rows={2} defaultValue={item?.detail} className={field} /></label>
      <footer className="tn-form-actions col-span-full flex justify-end"><OperationSubmit compactMobile>{t.save}</OperationSubmit></footer>
    </ProductionMutationForm>
  );
}

export function LogisticsPanel({ production, returnTo, partyDate, notice, artists = [] }: Props) {
  const { language } = useLanguage();
  const t = copy[language];
  const locale = language === 'pt' ? 'pt-PT' : 'en-GB';
  const agenda = buildLogisticsAgenda(production, partyDate);
  const [picked, setPicked] = useState('');
  const [month, setMonth] = useState(() => (agenda.eventDay || agenda.days[0] || production.createdAt).slice(0, 7));
  const monthDate = dayDate(`${month}-01`);
  const calendar = logisticsMonthDays(month);
  const calendarCounts = new Map(calendar.days.map((day) => [day, agenda.onDay(day).length]));
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const days = picked ? [picked] : [...new Set([...agenda.days, ...calendar.days.filter((day) => calendarCounts.get(day))])].sort();
  const formProps = { production, returnTo, section: 'logistics' as const };
  const dialog = useRef<HTMLDialogElement>(null);
  const addPendingRef = useRef(false);
  const [addPending, setAddPending] = useState(false);
  const duties = production.logisticsItems ?? [];
  const lineup = lineupScheduleNames(production.stages, artists);
  const flagged = lineupScheduleNames(production.stages.flatMap((stage) => stage.slots.filter((slot) => slot.logistics).map((slot) => ({ slots: [slot] }))), artists);
  const booked = (production.artistBookings ?? []).filter((booking) => booking.arrivesAt || booking.departsAt || booking.stay || booking.logistics).map((booking) => booking.name);
  const artistNames = [...new Set([...duties.map((item) => item.artistName), ...flagged, ...booked])];
  return (
    <div className="min-w-0 space-y-4 max-md:space-y-3">
      <header className={surface}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={heading}>{t.title}</h2>
            <p className={`mt-1 ${muted}`}>{t.intro}</p>
          </div>
          <button type="button" aria-haspopup="dialog" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink max-md:w-full max-md:justify-center max-md:rounded-xl" onClick={() => dialog.current?.showModal()}>
            <Plus size={16} className="shrink-0" aria-hidden="true" />{t.add}
          </button>
        </div>
        <a href="#logistics-calendar" className="mt-3 inline-block text-sm font-bold text-ozora-turquoise underline max-md:mt-1 max-md:inline-flex max-md:min-h-11 max-md:items-center xl:hidden">{t.calendar}</a>
      </header>
      <OperationNotice notice={notice} />
      <dialog ref={dialog} aria-labelledby="add-logistics-title" onCancel={(event) => {
        if (addPendingRef.current) event.preventDefault();
      }} onReset={() => dialog.current?.close()} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-ozora-navy p-5 text-ozora-cream backdrop:bg-black/70 max-md:p-3">
        <h3 id="add-logistics-title" className={heading}>{t.add}</h3>
        <div className="mt-4"><ArrangementForm production={production} returnTo={returnTo} intent="add-logistics" options={lineup} onPendingChange={(pending) => {
          addPendingRef.current = pending;
          setAddPending(pending);
        }} /></div>
        <button type="button" disabled={addPending} className={`${disclosure} mt-3 disabled:opacity-60 max-md:w-full`} onClick={() => { if (!addPendingRef.current) dialog.current?.close(); }}>{t.close}</button>
      </dialog>
      <section className={surface} aria-labelledby="artist-logistics-title">
        <h3 id="artist-logistics-title" className={heading}>{t.arrangement}</h3>
        {!artistNames.length ? <p className={`mt-3 ${muted}`}>{lineup.length ? t.none : t.noArtists}</p> : null}
        <div className="mt-3 space-y-4">
          {artistNames.map((name) => {
            const booking = production.artistBookings?.find((entry) => sameName(entry.name, name));
            const rows = duties.filter((item) => sameName(item.artistName, name));
            return (
              <article key={name} className="rounded-2xl border border-white/10 p-3 sm:p-4">
                <h4 className="break-words font-display text-lg font-bold text-ozora-cream">
                  {booking ? <AdminLink href={artistBookingHref(returnTo, booking.id)} className="hover:text-ozora-turquoise">{name}</AdminLink> : name}
                </h4>
                {booking ? <p className={`mt-1 break-words ${muted}`}>{[booking.arrivesAt.replace('T', ' '), booking.departsAt.replace('T', ' ')].filter(Boolean).join(' → ')}{booking.stay ? ` · ${booking.stay}` : ''}</p> : null}
                {!rows.length ? <p className={`mt-2 ${muted}`}>{t.none}</p> : (
                  <ul className="mt-3 divide-y divide-white/10">
                    {rows.map((item) => {
                      const task = production.tasks.find((entry) => entry.id === item.taskId);
                      const owner = production.wallets.find((wallet) => wallet.id === item.ownerWalletId)?.name ?? item.ownerWalletId;
                      const when = item.when.replace('T', ' ') || '—';
                      return (
                        <li key={item.id} className="grid gap-2 py-3">
                          <div className="grid min-w-0 grid-cols-2 items-start gap-2 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,8rem)_minmax(0,10rem)_minmax(0,1fr)_minmax(0,8rem)_minmax(0,6rem)]">
                            <span className="font-bold text-ozora-turquoise">{t.duties[item.kind]}</span>
                            <time className="text-sm text-ozora-cream/80" dateTime={item.when}>{when}</time>
                            <p className="text-sm text-ozora-cream max-lg:col-span-full">{item.detail || '—'}</p>
                            <span className="text-sm text-ozora-cream max-md:self-center">{owner}</span>
                            <AdminLink href={`${returnTo}?part=tasks`} className="text-sm font-bold text-ozora-yellow hover:underline max-md:flex max-md:min-h-11 max-md:items-center">{task ? t.status[task.status] : t.task}</AdminLink>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 max-md:grid max-md:grid-cols-[auto_minmax(0,1fr)]">
                            <details className="min-w-0 max-md:open:col-span-full">
                              <summary className={disclosure}>{t.edit}</summary>
                              <div className="mt-3"><ArrangementForm production={production} returnTo={returnTo} intent="set-logistics" options={lineup} item={item} /></div>
                            </details>
                            <ProductionMutationForm>
                              <OperationFields {...formProps} intent="remove-logistics" />
                              <input type="hidden" name="logisticsId" value={item.id} />
                              <OperationSubmit destructive compactMobile>{t.removeDuty}</OperationSubmit>
                            </ProductionMutationForm>
                            {task?.lineId ? <p className={`${muted} max-md:col-span-full`}>{t.keptTask}</p> : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,24rem)]">
        <section id="logistics-agenda" aria-labelledby="logistics-agenda-title" className={`${surface} scroll-mt-24`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="logistics-agenda-title" className={heading}>{t.agenda}</h3>
            {picked ? <button type="button" className={disclosure} onClick={() => setPicked('')}>{t.all}</button> : null}
          </div>
          <div className="mt-3 grid gap-3" aria-live="polite">
            {!days.length ? <p className={muted}>{t.noDays}</p> : null}
            {days.map((day) => (
              <article key={day} className="rounded-2xl border border-white/10 px-3 py-2 sm:px-4">
                <h4 className="flex flex-wrap items-center gap-2 font-bold text-ozora-cream">
                  <time dateTime={day}>{dateLabel.format(dayDate(day))}</time>
                  {day === agenda.eventDay ? <span className="rounded-full bg-ozora-yellow/10 px-2 py-1 text-xs text-ozora-yellow">{t.event}</span> : null}
                </h4>
                <AgendaEntries entries={agenda.onDay(day)} returnTo={returnTo} />
              </article>
            ))}
            {agenda.unscheduled.length ? (
              <article className="rounded-2xl border border-white/10 px-3 py-2 sm:px-4">
                <h4 className="font-bold text-ozora-cream">{t.unscheduled}</h4>
                <AgendaEntries entries={agenda.unscheduled} returnTo={returnTo} />
              </article>
            ) : null}
          </div>
        </section>
        <section id="logistics-calendar" aria-labelledby="logistics-calendar-title" className={`${surface} scroll-mt-24`}>
          <h3 id="logistics-calendar-title" className={`${heading} flex items-center gap-2`}><CalendarDays size={18} aria-hidden />{t.calendar}</h3>
          {calendar.days.length ? (
            <>
              <div className="my-3 flex items-center justify-between gap-2 text-sm font-bold text-ozora-cream">
                <button type="button" aria-label={t.previous} className={calendarControl} onClick={() => setMonth(monthOffset(month, -1))}><ChevronLeft size={18} aria-hidden /></button>
                <span aria-live="polite" className="text-center capitalize">{monthLabel.format(monthDate)}</span>
                <button type="button" aria-label={t.next} className={calendarControl} onClick={() => setMonth(monthOffset(month, 1))}><ChevronRight size={18} aria-hidden /></button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {Array.from({ length: 7 }, (_, index) => weekday.format(dayDate(`2024-01-0${index + 1}`))).map((day) => <span key={day} className="truncate py-1 text-xs text-ozora-cream/65">{day}</span>)}
                {calendar.blanks ? <span style={{ gridColumn: `span ${calendar.blanks}` }} aria-hidden /> : null}
                {calendar.days.map((day) => {
                  const count = calendarCounts.get(day) ?? 0;
                  const eventDay = day === agenda.eventDay;
                  return (
                    <a key={day} href="#logistics-agenda" onClick={() => setPicked(day)} aria-current={picked === day ? 'date' : undefined}
                      aria-label={`${dateLabel.format(dayDate(day))} · ${t.agenda}: ${count}${eventDay ? ` · ${t.event}` : ''}`}
                      className={`grid min-h-10 content-center rounded-lg border text-sm ${picked === day ? 'border-ozora-turquoise bg-ozora-turquoise/20 font-bold text-ozora-cream' : eventDay ? 'border-ozora-yellow/50 text-ozora-yellow' : count ? 'border-ozora-turquoise/20 text-ozora-turquoise' : 'border-transparent text-ozora-cream/70'} hover:bg-white/10 max-md:min-h-11`}>
                      <span>{Number(day.slice(-2))}</span>
                      {count ? <span aria-hidden className="text-[0.6rem] leading-none">{count}</span> : null}
                    </a>
                  );
                })}
              </div>
            </>
          ) : <p className={`mt-2 ${muted}`}>{t.noDays}</p>}
        </section>
      </div>
      <p className={muted}>{t.bookingHelp}</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={surface}>
          <h3 className={heading}>{t.travel}</h3>
          {production.travel.length ? <ul className="mt-2 divide-y divide-white/10">
            {production.travel.map((leg) => (
              <li key={leg.id} className="flex flex-wrap items-start justify-between gap-2 py-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-bold text-ozora-cream">{leg.person}</p>
                  <p className={muted}>{[leg.arrivesAt, leg.departsAt].filter(Boolean).join(' → ')}</p>
                  <p className={muted}>{[leg.fromPlace, leg.toPlace].filter(Boolean).join(' → ')}</p>
                  {leg.stay ? <p className={muted}>{leg.stay}</p> : null}
                </div>
                <ProductionMutationForm aria-label={`${t.remove}: ${leg.person}`}>
                  <OperationFields {...formProps} intent="remove-travel" />
                  <input type="hidden" name="travelId" value={leg.id} />
                  <OperationSubmit destructive compactMobile>{t.remove}</OperationSubmit>
                </ProductionMutationForm>
              </li>
            ))}
          </ul> : <p className={`mt-2 ${muted}`}>{t.noTravel}</p>}
          <details className="mt-3 border-t border-white/10 pt-3">
            <summary className={`${disclosure} max-md:w-full`}>{t.addTravel}</summary>
            <ProductionMutationForm className="mt-3 grid gap-3 sm:grid-cols-2">
              <OperationFields {...formProps} intent="add-travel" />
              <label className={`${labelClass} sm:col-span-2`}>{t.person}<input name="person" required className={field} /></label>
              <label className={labelClass}>{t.arrives}<input name="arrivesAt" type="datetime-local" className={field} /></label>
              <label className={labelClass}>{t.departs}<input name="departsAt" type="datetime-local" className={field} /></label>
              <label className={labelClass}>{t.from}<input name="fromPlace" className={field} /></label>
              <label className={labelClass}>{t.to}<input name="toPlace" className={field} /></label>
              <label className={`${labelClass} sm:col-span-2`}>{t.place}<input name="stay" className={field} /></label>
              <footer className="tn-form-actions col-span-full flex justify-end"><OperationSubmit compactMobile>{t.addTravel}</OperationSubmit></footer>
            </ProductionMutationForm>
          </details>
        </section>
        <section className={surface}>
          <h3 className={heading}>{t.shuttle}</h3>
          {production.runs.length ? <ul className="mt-2 divide-y divide-white/10">
            {production.runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-start justify-between gap-2 py-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-bold text-ozora-cream">{run.origin} → {run.destination}</p>
                  <p className={muted}>{run.at || t.unscheduled}</p>
                </div>
                <ProductionMutationForm aria-label={`${t.remove}: ${run.origin} → ${run.destination}`}>
                  <OperationFields {...formProps} intent="remove-run" />
                  <input type="hidden" name="runId" value={run.id} />
                  <OperationSubmit destructive compactMobile>{t.remove}</OperationSubmit>
                </ProductionMutationForm>
              </li>
            ))}
          </ul> : <p className={`mt-2 ${muted}`}>{t.noRuns}</p>}
          <details className="mt-3 border-t border-white/10 pt-3">
            <summary className={`${disclosure} max-md:w-full`}>{t.addRun}</summary>
            <ProductionMutationForm className="mt-3 grid gap-3 sm:grid-cols-2">
              <OperationFields {...formProps} intent="add-run" />
              <label className={labelClass}>{t.from}<input name="origin" required className={field} /></label>
              <label className={labelClass}>{t.to}<input name="destination" required className={field} /></label>
              <label className={`${labelClass} sm:col-span-2`}>{t.at}<input name="at" type="datetime-local" required className={field} /></label>
              <footer className="tn-form-actions col-span-full flex justify-end"><OperationSubmit compactMobile>{t.addRun}</OperationSubmit></footer>
            </ProductionMutationForm>
          </details>
        </section>
      </div>
    </div>
  );
}
