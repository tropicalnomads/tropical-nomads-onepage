'use client';

import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, CircleAlert, ListChecks, QrCode, Search, Ticket, UsersRound } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { rosterHit } from 'tropical-nomads-shared';
import {
  checkInGuestAction,
  checkInTicketAction,
  type CheckInActionResult,
} from '../check-in/actions';
import { QrCamera } from '../check-in/camera';
import { eventWhenLabel } from '../admin/event-board';
import { checkInText, eventText } from '../i18n/copy';
import { useLanguage } from '../i18n/provider';
import { Button } from './ui/Button';
import { fieldControlClass } from './ui/field';

export interface CheckInEventOption {
  id: string;
  title: string;
  dateStart: string;
  timezone?: string;
}

export interface CheckInSoldRow {
  ticketId: string;
  name: string;
  offerName: string;
  state: 'unpaid' | 'checked' | 'open';
  find: string;
}

export interface CheckInGuestRow {
  guestId: string;
  listId: string;
  listName: string;
  name: string;
  email?: string;
  observation?: string;
  state: 'checked' | 'open';
  find: string;
}

function euroAmount(amount: number, language: string): string {
  return new Intl.NumberFormat(language === 'pt' ? 'pt-PT' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(amount);
}

function resultText(language: Parameters<typeof checkInText>[0], result: CheckInActionResult): string {
  if (result.admitted) {
    return result.buyerName ? checkInText(language, 'admittedName').replaceAll('{name}', result.buyerName) : checkInText(language, 'admitted');
  }
  switch (result.reason) {
    case 'already used':
      return checkInText(language, 'alreadyUsed');
    case 'wrong party':
      return checkInText(language, 'wrongParty');
    case 'unknown':
      return checkInText(language, 'unknown');
    case 'unpaid':
      return checkInText(language, 'unpaid');
    case 'denied':
    case undefined:
      return checkInText(language, 'refused');
    default: {
      const unexpected: never = result.reason;
      return unexpected;
    }
  }
}

const deskCopy = {
  en: {
    label: 'Door operations', title: 'Check-in desk', intro: 'Choose an event to start admitting guests.',
    eligible: 'Only events using Tropical Nomads ticketing are shown.',
    unavailable: 'This event is unavailable for check-in.',
    empty: 'No eligible events', emptyHelp: 'Events will appear here when they use our ticketing and you have access.',
    change: 'Change event', admitted: 'Checked in', scan: 'Scan QR', people: 'Find a person', methods: 'Check-in methods',
    scanHelp: 'Scan a Tropical Nomads ticket. If you can’t read the QR code, look up the person by name.',
    peopleHelp: 'Results update with every character. Search a name, email, guest list, or the id from the QR code.',
    placeholder: 'Name, email, list, or ticket id', clear: 'Clear search', results: 'Search results',
    doorLists: 'Door lists', noMatch: 'No matches. Try a shorter name or check the spelling.', noTickets: 'No tickets issued yet.',
    pending: 'Checking…', unnamed: 'Name unavailable',
  },
  pt: {
    label: 'Operação da porta', title: 'Mesa de check-in', intro: 'Escolha um evento para começar a liberar entradas.',
    eligible: 'Somente eventos com ingressos da Tropical Nomads aparecem aqui.',
    unavailable: 'O check-in não está disponível para este evento.',
    empty: 'Nenhum evento disponível', emptyHelp: 'Eventos com nossos ingressos aparecem aqui quando você tem acesso.',
    change: 'Trocar evento', admitted: 'Entradas validadas', scan: 'Escanear QR', people: 'Buscar pessoa', methods: 'Métodos de check-in',
    scanHelp: 'Escaneie um ingresso da Tropical Nomads. Se não conseguir ler o QR, busque a pessoa pelo nome.',
    peopleHelp: 'Os resultados mudam a cada caractere. Busque nome, e-mail, lista ou o id do QR.',
    placeholder: 'Nome, e-mail, lista ou id do ingresso', clear: 'Limpar busca', results: 'Resultados da busca',
    doorLists: 'Listas da porta', noMatch: 'Nenhum resultado. Tente um nome mais curto ou confira a grafia.', noTickets: 'Nenhum ingresso emitido ainda.',
    pending: 'Validando…', unnamed: 'Nome indisponível',
  },
} as const;

const panel = 'rounded-3xl border border-white/10 bg-ozora-navy/70';
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise';

function deskHref(eventId: string, mode: 'scan' | 'people', query?: string): string {
  const params = new URLSearchParams({ event: eventId, mode });
  if (query) params.set('q', query);
  return `/check-in?${params}`;
}

export function CheckInDesk({
  events,
  partyId,
  unavailable,
  mode,
  query,
  sold,
  guests,
  lists,
  admitted,
}: {
  events: readonly CheckInEventOption[];
  partyId?: string;
  unavailable: boolean;
  mode: 'scan' | 'people';
  query: string;
  sold: readonly CheckInSoldRow[];
  guests: readonly CheckInGuestRow[];
  lists: readonly { id: string; name: string; amount: number; channel: 'door' | 'online' }[];
  admitted: number;
}) {
  const { language } = useLanguage();
  const text = deskCopy[language];
  const router = useRouter();
  const [result, setResult] = useState<CheckInActionResult | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [typed, setTyped] = useState(query);
  const submitting = useRef(false);
  const selected = events.find((event) => event.id === partyId);
  const doorLists = lists.filter((list) => list.channel === 'door');
  const filtering = typed.trim() !== '';
  const visibleSold = filtering ? sold.filter((row) => rosterHit(row.find, typed)) : sold;
  const visibleGuests = filtering ? guests.filter((row) => rosterHit(row.find, typed)) : guests;
  const doorCovers = new Map(doorLists.map((list) => [list.id, list.amount === 0
    ? checkInText(language, 'freeList')
    : checkInText(language, 'doorCover').replaceAll('{price}', euroAmount(list.amount, language))]));
  const date = (event: CheckInEventOption) => eventWhenLabel({ ...event, timezone: event.timezone ?? 'UTC' }, eventText(language, 'dateLocale'));

  function showResult(outcome: CheckInActionResult) {
    setResult(outcome);
    router.refresh();
  }

  async function submit(event: FormEvent<HTMLFormElement>, id: string, action: typeof checkInTicketAction) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    const data = new FormData(event.currentTarget);
    setPending(id);
    setResult(null);
    try {
      showResult(await action(data));
    } catch {
      setResult({ admitted: false, reason: 'denied' });
    } finally {
      submitting.current = false;
      setPending(null);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise"><QrCode size={16} aria-hidden="true" />{text.label}</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ozora-cream sm:text-5xl">{text.title}</h1>
          {!selected && <p className="mt-2 text-ozora-cream/75">{text.intro}</p>}
        </div>
        {selected && <a href="/check-in" className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 ${focus}`}>
          <ArrowLeft size={17} aria-hidden="true" />{text.change}
        </a>}
      </header>
      {unavailable && <p role="alert" className="rounded-2xl border border-ozora-coral/35 bg-ozora-coral/10 p-4 text-ozora-cream">{text.unavailable}</p>}
      {!selected ? (
        <section className={`${panel} p-4 sm:p-6`}>
          <h2 className="font-display text-xl font-bold text-ozora-cream">{checkInText(language, 'chooseEvent')}</h2>
          <p className="mt-1 text-sm text-ozora-cream/70">{text.eligible}</p>
          {events.length ? (
            <ul className="mt-5 grid gap-3 md:grid-cols-2">
              {events.map((event) => (
                <li key={event.id}>
                  <a href={deskHref(event.id, 'scan')} className={`group flex h-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-ozora-cream transition hover:border-ozora-turquoise/50 hover:bg-ozora-turquoise/10 ${focus}`}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/15 text-ozora-turquoise"><CalendarDays size={20} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1"><span className="block font-bold">{event.title}</span><span className="block text-sm text-ozora-cream/70">{date(event)}</span></span>
                    <ArrowRight size={18} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-white/20 px-4 py-10 text-center">
              <CalendarDays className="mx-auto mb-2 text-ozora-turquoise" aria-hidden="true" />
              <p className="font-bold text-ozora-cream">{text.empty}</p>
              <p className="mt-1 text-sm text-ozora-cream/70">{text.emptyHelp}</p>
            </div>
          )}
        </section>
      ) : (
        <>
          <div className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6`}>
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/15 text-ozora-turquoise"><CalendarDays size={21} aria-hidden="true" /></span>
              <div><h2 className="font-display text-xl font-bold text-ozora-cream">{selected.title}</h2><p className="text-sm text-ozora-cream/70">{date(selected)}</p></div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-ozora-turquoise/10 px-3 py-2 text-sm font-semibold text-ozora-turquoise">
              <UsersRound size={17} aria-hidden="true" /><strong className="tabular-nums">{admitted}</strong> {text.admitted}
            </span>
          </div>
          <nav aria-label={text.methods} className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-ozora-navy p-1.5">
            {([{ id: 'scan', icon: QrCode }, { id: 'people', icon: Search }] as const).map(({ id, icon: Icon }) => (
              <a key={id} href={deskHref(selected.id, id)} aria-current={mode === id ? 'page' : undefined}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-center text-sm font-bold transition ${mode === id ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream hover:bg-white/10'} ${focus}`}>
                <Icon size={20} className="shrink-0" aria-hidden="true" />{text[id]}
              </a>
            ))}
          </nav>
          <div role="status" aria-atomic="true">
            {result && (
              <p className={`flex items-center gap-3 rounded-2xl border p-4 font-bold text-ozora-cream ${result.admitted ? 'border-ozora-turquoise/45 bg-ozora-turquoise/15' : 'border-ozora-coral/45 bg-ozora-coral/15'}`}>
                {result.admitted ? <CheckCircle2 className="shrink-0 text-ozora-turquoise" aria-hidden="true" /> : <CircleAlert className="shrink-0 text-ozora-coral" aria-hidden="true" />}
                {resultText(language, result)}
              </p>
            )}
          </div>
          {mode === 'scan' ? (
            <section className={`${panel} p-4 sm:p-6`}>
              <h2 className="font-display text-xl font-bold text-ozora-cream">{text.scan}</h2>
              <p className="mt-1 text-sm text-ozora-cream/75">{text.scanHelp}</p>
              <QrCamera partyId={selected.id} onResult={showResult} onStart={() => setResult(null)} />
            </section>
          ) : (
            <section className={`${panel} space-y-5 p-4 sm:p-6`}>
              <div className="space-y-2">
                <label htmlFor="check-in-search" className="block font-display text-xl font-bold text-ozora-cream">{text.people}</label>
                <p id="check-in-search-help" className="text-sm text-ozora-cream/75">{text.peopleHelp}</p>
                <div className="flex gap-2">
                  <input id="check-in-search" aria-describedby="check-in-search-help" type="search" value={typed}
                    onChange={(event) => setTyped(event.target.value)} placeholder={text.placeholder} autoComplete="off" maxLength={500}
                    className={`${fieldControlClass} h-12 min-w-0 flex-1 px-4 text-base`} />
                  {filtering ? <button type="button" onClick={() => setTyped('')} className={`shrink-0 rounded-xl px-3 text-sm font-bold text-ozora-turquoise hover:underline ${focus}`}>{text.clear}</button> : null}
                </div>
              </div>
              {filtering && visibleSold.length + visibleGuests.length === 0 ? <p className="rounded-2xl bg-white/5 p-4 text-sm text-ozora-cream/75">{text.noMatch}</p> : null}
              {(!filtering || visibleSold.length > 0) && <PeopleGroup icon={<Ticket size={18} aria-hidden="true" />} title={checkInText(language, 'soldTitle')} count={visibleSold.length} empty={text.noTickets}>
                {visibleSold.map((row) => (
                  <PersonRow key={row.ticketId} name={row.name || text.unnamed} detail={row.offerName}>
                    <RowAction partyId={selected.id} idName="ticketId" id={row.ticketId} state={row.state} pending={pending} onSubmit={(event) => void submit(event, row.ticketId, checkInTicketAction)} />
                  </PersonRow>
                ))}
              </PeopleGroup>}
              {visibleGuests.length > 0 && <PeopleGroup icon={<ListChecks size={18} aria-hidden="true" />} title={checkInText(language, 'guestsTitle')} count={visibleGuests.length}>
                {visibleGuests.map((row) => (
                  <PersonRow key={row.guestId} name={row.name} detail={[row.listName, doorCovers.get(row.listId)].filter(Boolean).join(' · ')} note={[row.email, row.observation].filter(Boolean).join(' · ')}>
                    <RowAction partyId={selected.id} idName="guestId" id={row.guestId} state={row.state} pending={pending} onSubmit={(event) => void submit(event, row.guestId, checkInGuestAction)} />
                  </PersonRow>
                ))}
              </PeopleGroup>}
              {doorLists.length > 0 && (
                <div className="border-t border-white/10 pt-4">
                  <h3 className="text-sm font-bold text-ozora-cream">{text.doorLists}</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {doorLists.map((list) => (
                      <li key={list.id}>
                        <button type="button" onClick={() => setTyped(list.name)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm text-ozora-cream hover:bg-white/10 ${focus}`}>
                          <span className="font-bold">{list.name}</span>
                          <span className="text-ozora-cream/70">{doorCovers.get(list.id)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function PeopleGroup({ icon, title, count, empty, children }: { icon: ReactNode; title: string; count: number; empty?: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-ozora-turquoise">{icon}{title} <span className="text-ozora-cream/70">({count})</span></h3>
      {count > 0 ? (
        <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-black/15">{children}</ul>
      ) : (
        <p className="rounded-2xl border border-white/10 bg-black/15 p-4 text-sm text-ozora-cream/75">{empty}</p>
      )}
    </div>
  );
}

function PersonRow({ name, detail, note, children }: { name: string; detail: string; note?: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 sm:p-4">
      <div className="min-w-0 break-words">
        <p className="font-bold text-ozora-cream">{name}</p>
        <p className="text-sm text-ozora-cream/75">{detail}</p>
        {note && <p className="mt-1 text-sm text-ozora-cream/65">{note}</p>}
      </div>
      {children}
    </li>
  );
}

function RowAction({
  partyId,
  idName,
  id,
  state,
  pending,
  onSubmit,
}: {
  partyId: string;
  idName: 'ticketId' | 'guestId';
  id: string;
  state: 'unpaid' | 'checked' | 'open';
  pending: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { language } = useLanguage();
  if (state !== 'open') {
    return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ${state === 'checked' ? 'bg-ozora-turquoise/15 text-ozora-turquoise' : 'bg-ozora-coral/10 text-ozora-coral'}`}>
      {state === 'checked' ? <CheckCircle2 size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
      {checkInText(language, state === 'checked' ? 'checked' : 'unpaid')}
    </span>;
  }
  return (
    <form onSubmit={onSubmit}>
      <input type="hidden" name="partyId" value={partyId} />
      <input type="hidden" name={idName} value={id} />
      <Button type="submit" disabled={pending !== null} size="sm">
        {pending === id ? deskCopy[language].pending : checkInText(language, 'checkIn')}
      </Button>
    </form>
  );
}
