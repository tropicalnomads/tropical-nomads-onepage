'use client';

import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, CircleAlert, LoaderCircle, QrCode, RefreshCw, Search, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  checkInGuestAction,
  checkInTicketAction,
  scanAction,
  type CheckInActionResult,
} from '../check-in/actions';
import { QrCamera } from '../check-in/camera';
import { checkedSubjects, lookupPeople, subjectKey, type CheckInState } from '../check-in/flow';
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
  state: CheckInState;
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

type RosterRow = { key: string } & (
  | ({ kind: 'ticket'; listId?: never } & CheckInSoldRow)
  | ({ kind: 'guest' } & CheckInGuestRow)
);
type DeskMode = 'scan' | 'people';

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
    placeholder: 'Name, email, or ticket ID', clear: 'Clear', results: 'People',
    doorLists: 'Door lists', all: 'All people', noMatch: 'No matches. Try a shorter name or clear the list filter.',
    emptyRoster: 'No tickets or guest-list entries yet.', showMore: 'Show more',
    pending: 'Checking in…', unnamed: 'Name unavailable', refresh: 'Refresh roster', refreshing: 'Refreshing…',
  },
  pt: {
    label: 'Operação da porta', title: 'Mesa de check-in', intro: 'Escolha um evento para começar a liberar entradas.',
    eligible: 'Somente eventos com ingressos da Tropical Nomads aparecem aqui.',
    unavailable: 'O check-in não está disponível para este evento.',
    empty: 'Nenhum evento disponível', emptyHelp: 'Eventos com nossos ingressos aparecem aqui quando você tem acesso.',
    change: 'Trocar evento', admitted: 'Entradas validadas', scan: 'Escanear QR', people: 'Buscar pessoa', methods: 'Métodos de check-in',
    placeholder: 'Nome, e-mail ou ID do ingresso', clear: 'Limpar', results: 'Pessoas',
    doorLists: 'Listas da porta', all: 'Todas as pessoas', noMatch: 'Nenhum resultado. Tente um nome mais curto ou limpe o filtro de lista.',
    emptyRoster: 'Ainda não há ingressos ou convidados.', showMore: 'Mostrar mais',
    pending: 'Validando entrada…', unnamed: 'Nome indisponível', refresh: 'Atualizar lista', refreshing: 'Atualizando…',
  },
} as const;

const panel = 'rounded-2xl border border-white/10 bg-ozora-navy/70';
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise';
const pageSize = 25;

function deskHref(eventId: string, mode: DeskMode): string {
  return `/check-in?${new URLSearchParams({ event: eventId, mode })}`;
}

export function CheckInDesk({
  events,
  partyId,
  unavailable,
  mode: initialMode,
  query,
  sold,
  guests,
  lists,
}: {
  events: readonly CheckInEventOption[];
  partyId?: string;
  unavailable: boolean;
  mode: DeskMode;
  query: string;
  sold: readonly CheckInSoldRow[];
  guests: readonly CheckInGuestRow[];
  lists: readonly { id: string; name: string; amount: number; channel: 'door' | 'online' }[];
}) {
  const { language } = useLanguage();
  const text = deskCopy[language];
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [result, setResult] = useState<CheckInActionResult | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [typed, setTyped] = useState(query);
  const [listId, setListId] = useState<string>();
  const [limit, setLimit] = useState(pageSize);
  const [confirmed, setConfirmed] = useState<ReadonlySet<string>>(() => new Set());
  const [refreshing, startRefresh] = useTransition();
  const submitting = useRef(false);
  const search = useRef<HTMLInputElement>(null);
  const selected = events.find((event) => event.id === partyId);
  const doorLists = lists.filter((list) => list.channel === 'door');
  const activeList = doorLists.some((list) => list.id === listId) ? listId : undefined;
  const rows = useMemo<RosterRow[]>(() => [
    ...sold.map((row): RosterRow => ({ ...row, kind: 'ticket', key: subjectKey({ kind: 'ticket', id: row.ticketId }) })),
    ...guests.map((row): RosterRow => ({ ...row, kind: 'guest', key: subjectKey({ kind: 'guest', id: row.guestId }) })),
  ], [sold, guests]);
  const checked = useMemo(() => checkedSubjects(rows, confirmed), [rows, confirmed]);
  const matches = useMemo(() => mode === 'people'
    ? lookupPeople(rows.map((row) => checked.has(row.key) ? { ...row, state: 'checked' as const } : row), typed, activeList)
    : [], [activeList, checked, mode, rows, typed]);
  const doorCovers = new Map(doorLists.map((list) => [list.id, list.amount === 0
    ? checkInText(language, 'freeList')
    : checkInText(language, 'doorCover').replaceAll('{price}', euroAmount(list.amount, language))]));
  const date = (event: CheckInEventOption) => eventWhenLabel({ ...event, timezone: event.timezone ?? 'UTC' }, eventText(language, 'dateLocale'));

  const runCheck = useCallback((key: string, action: () => Promise<CheckInActionResult>, name?: string) => {
    if (submitting.current) return false;
    submitting.current = true;
    setPending(key);
    void (async () => {
      try {
        const outcome = await action();
        const checkedKey = outcome.checked && subjectKey(outcome.checked);
        if (checkedKey) setConfirmed((previous) => previous.has(checkedKey) ? previous : new Set([...previous, checkedKey]));
        setResult(outcome.admitted && !outcome.buyerName && name ? { ...outcome, buyerName: name } : outcome);
      } catch {
        setResult({ admitted: false, reason: 'denied' });
      } finally {
        submitting.current = false;
        setPending(null);
      }
    })();
    return true;
  }, []);

  const scan = useCallback((payload: string) => partyId !== undefined &&
    runCheck('scan', () => scanAction(partyId, payload)), [partyId, runCheck]);

  useEffect(() => {
    function restoreMode() {
      const params = new URLSearchParams(window.location.search);
      if (params.get('event') === partyId) setMode(params.get('mode') === 'people' || params.get('q') ? 'people' : 'scan');
    }
    window.addEventListener('popstate', restoreMode);
    return () => window.removeEventListener('popstate', restoreMode);
  }, [partyId]);

  function changeMode(event: MouseEvent<HTMLAnchorElement>, next: DeskMode) {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (mode !== next) {
      window.history.pushState(null, '', event.currentTarget.href);
      // Mount and focus the search within the tap so mobile keyboards can open immediately.
      if (next === 'people') flushSync(() => setMode(next));
      else setMode(next);
    }
    window.scrollTo({ top: 0 });
    if (next === 'people') search.current?.focus({ preventScroll: true });
  }

  function submit(event: FormEvent<HTMLFormElement>, row: RosterRow) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const action = row.kind === 'ticket' ? checkInTicketAction : checkInGuestAction;
    runCheck(row.key, () => action(data), row.name);
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      {!selected && <header>
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise"><QrCode size={16} aria-hidden="true" />{text.label}</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ozora-cream sm:text-5xl">{text.title}</h1>
          <p className="mt-2 text-ozora-cream/75">{text.intro}</p>
        </div>
      </header>}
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
          <header>
            <h1 className="break-words font-display text-2xl font-bold leading-tight text-ozora-cream sm:text-3xl">{selected.title}</h1>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <p className="text-sm text-ozora-cream/70">{date(selected)}</p>
              <a href="/check-in" className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-ozora-cream/80 hover:text-ozora-cream ${focus}`}>
                <ArrowLeft size={16} aria-hidden="true" />{text.change}
              </a>
            </div>
          </header>
          <div className="sticky top-0 z-20 space-y-2 bg-ozora-navy py-2">
            <nav aria-label={text.methods} className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-black/15 p-1">
              {([{ id: 'scan', icon: QrCode }, { id: 'people', icon: Search }] as const).map(({ id, icon: Icon }) => (
                <a key={id} href={deskHref(selected.id, id)} onClick={(event) => changeMode(event, id)} aria-current={mode === id ? 'page' : undefined}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-center text-sm font-bold transition ${mode === id ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream hover:bg-white/10'} ${focus}`}>
                  <Icon size={19} className="shrink-0" aria-hidden="true" />{text[id]}
                </a>
              ))}
            </nav>
            <div className="flex min-h-12 items-center gap-2 rounded-xl bg-white/[0.05] px-3">
              <div role="status" aria-atomic="true" className="min-w-0 flex-1 text-sm font-bold text-ozora-cream">
                {pending !== null ? (
                  <span className="flex items-center gap-2"><LoaderCircle size={19} className="shrink-0 motion-safe:animate-spin" aria-hidden="true" />{text.pending}</span>
                ) : result ? (
                  <span className={`flex items-center gap-2 break-words py-1 ${result.admitted ? 'text-ozora-turquoise' : 'text-ozora-coral'}`}>
                    {result.admitted ? <CheckCircle2 size={20} className="shrink-0" aria-hidden="true" /> : <CircleAlert size={20} className="shrink-0" aria-hidden="true" />}
                    <span className="min-w-0">{resultText(language, result)}</span>
                  </span>
                ) : <span className="flex items-center gap-2"><UsersRound size={18} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{text.title}</span>}
              </div>
              <span className="shrink-0 text-right text-xs font-semibold text-ozora-cream/80"><strong className="block text-base leading-tight tabular-nums text-ozora-turquoise">{checked.size}</strong>{text.admitted}</span>
            </div>
          </div>
          {mode === 'scan' ? (
            <section aria-label={text.scan} className={`${panel} p-3 sm:p-5`}>
              <QrCamera busy={pending !== null} onScan={scan} />
            </section>
          ) : (
            <section aria-label={text.people} className={`${panel} space-y-3 p-3 sm:p-5`}>
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <label htmlFor="check-in-search" className="sr-only">{text.placeholder}</label>
                  <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ozora-cream/65" aria-hidden="true" />
                  <input ref={search} id="check-in-search" type="search" value={typed} autoFocus
                    onChange={(event) => { setTyped(event.target.value); setLimit(pageSize); }}
                    placeholder={text.placeholder} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={500}
                    className={`${fieldControlClass} h-12 w-full pl-10 pr-3 text-base [&::-webkit-search-cancel-button]:appearance-none`} />
                </div>
                {typed !== '' && <Button tone="ghost" onClick={() => { setTyped(''); setLimit(pageSize); search.current?.focus(); }}>{text.clear}</Button>}
              </div>
              <div className="flex items-start justify-between gap-2">
                {doorLists.length > 0 ? (
                  <div role="group" aria-label={text.doorLists} className="flex flex-wrap gap-2">
                    {[{ id: undefined, name: text.all }, ...doorLists].map((list) => (
                      <button key={list.id ?? 'all'} type="button" aria-pressed={activeList === list.id} onClick={() => { setListId(list.id); setLimit(pageSize); }}
                        className={`min-h-11 rounded-xl border px-3 text-sm font-bold ${activeList === list.id ? 'border-ozora-turquoise/50 bg-ozora-turquoise/15 text-ozora-turquoise' : 'border-white/15 text-ozora-cream hover:bg-white/10'} ${focus}`}>
                        {list.name}
                      </button>
                    ))}
                  </div>
                ) : <h2 className="self-center text-sm font-bold text-ozora-cream">{text.results} ({matches.length})</h2>}
                <button type="button" title={text.refresh} className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/15 px-2 text-sm font-bold text-ozora-turquoise hover:bg-white/10 ${focus}`}
                  disabled={refreshing} onClick={() => startRefresh(() => router.refresh())}>
                  <RefreshCw size={16} className={refreshing ? 'motion-safe:animate-spin' : undefined} aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">{refreshing ? text.refreshing : text.refresh}</span>
                </button>
              </div>
              {matches.length ? (
                <ul aria-label={`${text.results} (${matches.length})`} className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/15">
                  {matches.slice(0, limit).map((row) => {
                    const name = row.name || text.unnamed;
                    return (
                      <PersonRow key={row.key} name={name}
                        detail={row.kind === 'ticket' ? row.offerName || checkInText(language, 'soldTitle') : [row.listName, doorCovers.get(row.listId)].filter(Boolean).join(' · ')}
                        note={row.kind === 'guest' ? [row.email, row.observation].filter(Boolean).join(' · ') : undefined}
                        partyId={selected.id} row={row} pending={pending} onSubmit={(event) => submit(event, row)} />
                    );
                  })}
                </ul>
              ) : <p className="rounded-xl bg-white/5 p-4 text-sm text-ozora-cream/75">{typed.trim() || activeList ? text.noMatch : text.emptyRoster}</p>}
              {matches.length > limit && <Button tone="ghost" className="w-full" onClick={() => setLimit((previous) => previous + pageSize)}>
                {text.showMore} ({Math.min(limit, matches.length)}/{matches.length})
              </Button>}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function PersonRow({ name, detail, note, partyId, row, pending, onSubmit }: {
  name: string;
  detail: string;
  note?: string;
  partyId: string;
  row: RosterRow;
  pending: string | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const { language } = useLanguage();
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-2.5 sm:gap-3 sm:p-4">
      <div className="min-w-0 break-words">
        <p className="font-bold text-ozora-cream">{name}</p>
        <p className="text-sm text-ozora-cream/75">{detail}</p>
        {note && <p className="mt-1 text-sm text-ozora-cream/65">{note}</p>}
      </div>
      {row.state === 'open' ? (
        <form onSubmit={onSubmit}>
          <input type="hidden" name="partyId" value={partyId} />
          {row.kind === 'ticket' ? <input type="hidden" name="ticketId" value={row.ticketId} /> : <input type="hidden" name="guestId" value={row.guestId} />}
          <Button type="submit" disabled={pending !== null} className="px-3" aria-label={`${checkInText(language, 'checkIn')}: ${name}`}>
            {pending === row.key ? <LoaderCircle size={18} className="motion-safe:animate-spin" aria-hidden="true" /> : checkInText(language, 'checkIn')}
          </Button>
        </form>
      ) : (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold sm:text-sm ${row.state === 'checked' ? 'bg-ozora-turquoise/15 text-ozora-turquoise' : 'bg-ozora-coral/10 text-ozora-coral'}`}>
          {row.state === 'checked' ? <CheckCircle2 size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
          {checkInText(language, row.state === 'checked' ? 'checked' : 'unpaid')}
        </span>
      )}
    </li>
  );
}
