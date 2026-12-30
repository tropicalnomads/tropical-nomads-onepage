'use client';

import { ArrowDown, ArrowUp, CalendarClock, Flag, GripVertical, Music2, Pencil, Plus } from 'lucide-react';
import { unstable_rethrow } from 'next/navigation';
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from 'react';
import type { Locale, Production } from 'tropical-nomads-shared';
import { displayedCountryFlag } from '@web/artists/flag';
import { CountryMark } from '@web/components/ui/CountryMark';
import { useLanguage } from '@web/i18n/provider';
import { artistBookingHref, artistProfileHref, lineupAct, lineupActParts, lineupGenres, type LineupArtist } from '../lineup-artists';
import { productionInlineAction } from '../production-actions';
import { MutationSubmit, ProductionMutationForm, useAdminSubmission, useMutationNavigation } from './AdminMutationForm';
import type { MutationFailure } from '../mutation-reply';
import { PendingIcon } from './AdminPending';
import { ArtistBookingPanel } from './ArtistBookingPanel';
import { AdminLink } from './AdminLink';

export { CostsPanel } from './CostsPanel';
export { BalancesPanel } from './BalancesPanel';

const fieldClass = 'mt-1 block w-full min-w-0 rounded-2xl border border-white/15 bg-black/20 px-3 py-2 text-sm text-ozora-cream';
const buttonClass = 'rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink';

const text = {
  en: {
    up: 'Up',
    down: 'Down',
    save: 'Save',
    artist: 'Artist',
    time: 'Time',
  },
  pt: {
    up: 'Subir',
    down: 'Descer',
    save: 'Guardar',
    artist: 'Artista',
    time: 'Hora',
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

const lineupCopy = {
  en: {
    eyebrow: 'Event programme', schedule: 'Stage timelines', intro: 'Plan each stage from the first set to closing. Drag a set to change the running order, or use the arrow controls in Edit set.',
    mobileIntro: 'Add sets to each stage. Open Edit set to change the artist, time or running order.',
    jumpToAddSet: 'Add a set to this stage',
    stages: 'Stages', sets: 'Sets', editStage: 'Rename stage', editSlot: 'Edit set', editEnd: 'Edit closing time',
    stageName: 'Stage name', addStage: 'Add stage', addSlot: 'Add set', cancel: 'Cancel', noSlots: 'No sets scheduled yet.',
    firstStage: 'Add the first stage', firstStageHelp: 'Create a stage to start building its timeline.',
    b2b: 'B2B set', b2bArtist: 'Second artist', artistHelp: 'Choose a profile to bring in its genres, or type a guest name.',
    end: 'Closing time', endMissing: 'Closing time not set', stageClose: 'Stage override', eventClose: 'Uses event closing time',
    eventCloseHelp: 'Without an override, this stage uses the event closing time', clearCloseHelp: 'Without an override, this stage has no closing time.', clearTime: 'Clear override',
    drag: 'Drag or use the up and down arrow keys to move', move: 'Move set', remove: 'Remove set', timeMissing: 'Time not set',
    invalid: 'Could not save this change. Check the stage, time and artist fields and try again.',
    conflict: 'The lineup changed. Reload to review the latest timeline before trying again.',
    failed: 'Could not confirm the change. Check the timeline before trying again.',
    directory: 'Artist directory', directoryHelp: 'Open an artist profile or manage this event’s contacts, contracts, fees and travel.',
    profile: 'Profile', booking: 'Booking',
  },
  pt: {
    eyebrow: 'Programa do evento', schedule: 'Horários por palco', intro: 'Planeia cada palco do primeiro set ao encerramento. Arrasta um set para mudar a ordem ou usa as setas em Editar set.',
    mobileIntro: 'Adiciona sets a cada palco. Abre Editar set para mudar o artista, a hora ou a ordem.',
    jumpToAddSet: 'Adicionar um set a este palco',
    stages: 'Palcos', sets: 'Sets', editStage: 'Renomear palco', editSlot: 'Editar set', editEnd: 'Editar encerramento',
    stageName: 'Nome do palco', addStage: 'Adicionar palco', addSlot: 'Adicionar set', cancel: 'Cancelar', noSlots: 'Ainda não há sets agendados.',
    firstStage: 'Adiciona o primeiro palco', firstStageHelp: 'Cria um palco para começar a definir os horários.',
    b2b: 'Set B2B', b2bArtist: 'Segundo artista', artistHelp: 'Escolhe um perfil para usar os seus estilos ou escreve o nome de um convidado.',
    end: 'Encerramento', endMissing: 'Horário de encerramento não definido', stageClose: 'Hora própria do palco', eventClose: 'Segue o encerramento do evento',
    eventCloseHelp: 'Sem hora própria, o palco segue o encerramento do evento', clearCloseHelp: 'Sem hora própria, o palco fica sem horário de encerramento.', clearTime: 'Limpar hora do palco',
    drag: 'Arrasta ou usa as setas para cima e para baixo para mover', move: 'Mover set', remove: 'Remover set', timeMissing: 'Hora por definir',
    invalid: 'Não foi possível guardar. Confirma o palco, o horário e os artistas e tenta novamente.',
    conflict: 'O lineup foi alterado. Recarrega a página para rever os horários antes de tentares novamente.',
    failed: 'Não foi possível confirmar a alteração. Confere o horário antes de tentares novamente.',
    directory: 'Diretório de artistas', directoryHelp: 'Abre o perfil de um artista ou gere os contactos, contratos, cachês e viagens deste evento.',
    profile: 'Perfil', booking: 'Reserva',
  },
} as const;

const lineupControl = 'inline-flex min-h-10 min-w-0 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-white/15 px-3 text-sm font-semibold text-ozora-cream hover:border-ozora-yellow/50 hover:text-ozora-yellow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow disabled:cursor-default disabled:opacity-30 max-sm:min-h-11 max-sm:min-w-11 [&::-webkit-details-marker]:hidden';
const timelineGrid = 'grid min-h-11 grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 sm:grid-cols-[2rem_4rem_minmax(0,1fr)] sm:gap-x-3 sm:pr-32';

function openLineupEditor(id: string) {
  const editor = document.getElementById(id);
  if (!(editor instanceof HTMLDetailsElement)) return;
  editor.open = true;
  editor.querySelector('summary')?.focus({ preventScroll: true });
  editor.scrollIntoView({ block: 'nearest' });
}

function LineupEditor({ id, label, context, add, compact, slot, children }: { id?: string; label: string; context?: string; add?: boolean; compact?: boolean; slot?: boolean; children: ReactNode }) {
  const Icon = add ? Plus : Pencil;
  return (
    <details id={id} className="group min-w-0 scroll-mt-24" onReset={(event) => {
      const editor = event.currentTarget;
      editor.open = false;
      editor.querySelector('summary')?.focus();
    }} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !event.currentTarget.open) return;
      event.currentTarget.open = false;
      event.currentTarget.querySelector('summary')?.focus();
    }}>
      <summary aria-label={context ? `${label}: ${context}` : undefined} title={label} className={`${lineupControl} w-fit max-w-full group-open:border-ozora-yellow/50 group-open:text-ozora-yellow ${add ? 'border-ozora-turquoise/30 bg-ozora-turquoise/10 text-ozora-turquoise max-sm:w-full' : ''} ${compact ? 'sm:absolute sm:right-5 sm:top-3' : ''} ${slot ? 'max-sm:absolute max-sm:right-3 max-sm:top-2 max-sm:max-w-[55%] max-sm:gap-1.5 max-sm:px-2 max-sm:text-xs' : ''}`}>
        <Icon size={16} className="shrink-0" aria-hidden="true" />
        <span>{label}</span>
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

function LineupFormActions({ submit, closing = false }: { submit: string; closing?: boolean }) {
  const { language } = useLanguage();
  const { pending } = useAdminSubmission();
  return (
    <footer className="tn-form-actions col-span-full grid grid-cols-2 items-stretch gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
      <button type="reset" disabled={pending} className={`${lineupControl} min-h-9 sm:border-transparent`}>{lineupCopy[language].cancel}</button>
      <MutationSubmit {...(closing ? { name: 'closingMode', value: 'set' } : {})} className={`${buttonClass} min-h-9 max-sm:min-h-11 max-sm:rounded-xl max-sm:px-2`}>{submit}</MutationSubmit>
    </footer>
  );
}

function ClosingTimeField({ value, inherited }: { value: string; inherited: string }) {
  const { language } = useLanguage();
  const text = lineupCopy[language];
  const help = useId();
  return (
    <div>
      <label className="block min-w-0 text-xs font-semibold text-ozora-cream/75 sm:max-w-48">
        {text.end}
        <input name="endsAt" type="time" defaultValue={value} aria-describedby={help} className={`${fieldClass} [color-scheme:dark]`} />
      </label>
      <p id={help} className="mt-1 text-xs text-ozora-cream/75">{inherited ? `${text.eventCloseHelp} (${inherited}).` : text.clearCloseHelp}</p>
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
      <div className="group/b2b col-span-full space-y-2">
        <p className="text-xs text-ozora-cream/70">{text.artistHelp}</p>
        <label className="inline-flex cursor-pointer items-center gap-2 py-1 text-sm font-semibold text-ozora-cream/85 max-sm:min-h-11">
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
  const navigate = useMutationNavigation();
  const [drag, setDrag] = useState<{ stageId: string; slotId: string; toIndex: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const reordering = useRef(false);
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterMove = useRef<{ slotId: string; version: number } | null>(null);
  const [movingSlot, setMovingSlot] = useState<string>();
  const [moveError, setMoveError] = useState<{ slotId: string; error: MutationFailure }>();
  useEffect(() => {
    const target = focusAfterMove.current;
    if (!target || target.version === production.version) return;
    focusAfterMove.current = null;
    handles.current.get(target.slotId)?.focus();
  }, [production.version]);

  function moveArtist(stage: Production['stages'][number], index: number, toIndex: number, direction?: 'up' | 'down') {
    if (reordering.current || pending) return;
    const slotId = stage.slots[index]?.id;
    const destinationId = stage.slots[toIndex]?.id;
    if (!slotId || !destinationId || toIndex === index) return;
    const locationAtSubmit = window.location.pathname + window.location.search;
    reordering.current = true;
    setMovingSlot(slotId);
    setMoveError(undefined);
    const data = new FormData();
    data.set('intent', direction ? 'move-slot' : 'reorder-slot');
    data.set('id', production.id);
    data.set('version', String(production.version));
    data.set('section', 'lineup');
    data.set('returnTo', returnTo);
    data.set('stageId', stage.id);
    data.set('slotId', slotId);
    if (direction) data.set('direction', direction);
    else data.set('toIndex', String(toIndex));
    startTransition(async () => {
      try {
        const reply = await productionInlineAction(data);
        if (!handles.current.has(slotId) || window.location.pathname + window.location.search !== locationAtSubmit) return;
        if ('error' in reply) setMoveError({ slotId, error: reply.error });
        else if (!navigate(reply.path, () => {
          // Reordering moves artist data; the underlying time slots do not move.
          for (const affected of stage.slots.slice(Math.min(index, toIndex), Math.max(index, toIndex) + 1)) {
            const editor = handles.current.get(affected.id)?.closest('li')?.querySelector('details');
            if (editor) editor.open = false;
          }
          focusAfterMove.current = { slotId: destinationId, version: production.version };
        })) setMoveError({ slotId, error: 'failed' });
      } catch (reason) {
        unstable_rethrow(reason);
        setMoveError({ slotId, error: 'failed' });
      } finally {
        reordering.current = false;
        setMovingSlot(undefined);
      }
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
    <div className="flex flex-col gap-3 sm:gap-5">
      <datalist id="lineup-artists">
        {artistChoices.map((artist) => (
          <option key={artist.name} value={artist.name} />
        ))}
      </datalist>
      <header className="rounded-2xl border border-white/10 bg-[linear-gradient(135deg,rgba(17,94,89,0.22),rgba(4,12,24,0.72)_58%)] p-3 sm:rounded-[2rem] sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise">{text.eyebrow}</p>
        <h2 className="mt-1 font-display text-xl font-bold text-ozora-cream sm:mt-2 sm:text-2xl md:text-3xl">{text.schedule}</h2>
        <p className="mt-1 text-sm leading-snug text-ozora-cream/75 sm:hidden">{text.mobileIntro}</p>
        <p className="mt-1 hidden max-w-prose text-sm leading-6 text-ozora-cream/75 sm:block">{text.intro}</p>
        {production.stages.length > 0 ? (
          <nav aria-label={text.stages} className="mt-3 flex flex-wrap gap-2 sm:mt-4">
            {production.stages.map((stage, index) => (
              <a href={`#lineup-stage-${index}`} key={stage.id} className={`${lineupControl} min-w-0 max-w-full bg-black/20 text-xs`}>
                <Music2 size={14} aria-hidden="true" className="shrink-0 text-ozora-turquoise" />
                <span className="[overflow-wrap:anywhere]">{stage.name}</span>
                <span className="shrink-0 text-ozora-cream/75">{stage.slots.length} <span className="sr-only">{text.sets}</span></span>
              </a>
            ))}
          </nav>
        ) : null}
        {production.stages.length > 0 ? (
          <button type="button" className={`${lineupControl} mt-2 border-ozora-turquoise/30 text-ozora-turquoise sm:hidden`} onClick={() => openLineupEditor('lineup-add-stage')}>
            <Plus size={16} aria-hidden="true" />{text.addStage}
          </button>
        ) : null}
      </header>
      {notice === 'invalid' || notice === 'conflict' ? (
        <p role="alert" className="rounded-2xl border border-ozora-yellow/25 bg-ozora-yellow/10 px-4 py-3 text-sm text-ozora-yellow">{text[notice]}</p>
      ) : null}
      {production.stages.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-white/20 bg-ozora-navy/35 p-3 sm:rounded-3xl sm:p-5">
          <h3 className="font-display text-lg font-bold text-ozora-cream">{text.firstStage}</h3>
          <p className="mt-1 text-sm text-ozora-cream/75">{text.firstStageHelp}</p>
        </section>
      ) : null}
      <div className="grid gap-4">
      {production.stages.map((stage, stageIndex) => {
        const stageEnd = stage.endsAt || closingTime;
        const addSetId = `lineup-add-set-${stageIndex}`;
        return (
        <section key={stage.id} id={`lineup-stage-${stageIndex}`} className="min-w-0 scroll-mt-24 rounded-[1.75rem] border border-white/10 bg-ozora-navy/50">
          <div className="relative rounded-t-[1.75rem] border-b border-white/10 bg-white/[0.03] px-3 py-2 sm:px-5 sm:py-3">
          <div className="flex min-h-11 items-center gap-3 sm:pr-44">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/10 text-ozora-turquoise"><Music2 size={18} aria-hidden="true" /></span>
            <h3 className="min-w-0 font-display text-lg font-bold text-ozora-cream [overflow-wrap:anywhere]">{stage.name}</h3>
          </div>
          {stage.slots.length > 2 ? (
            <button type="button" onClick={() => openLineupEditor(addSetId)} aria-label={text.jumpToAddSet}
              className={`${lineupControl} mb-2 border-ozora-turquoise/30 text-ozora-turquoise sm:hidden`}>
              <Plus size={16} aria-hidden="true" />{text.addSlot}
            </button>
          ) : null}
          <LineupEditor label={text.editStage} context={stage.name} compact>
          <ProductionMutationForm key={production.version} className="grid gap-3 sm:gap-4">
            <Hidden production={production} part="lineup" intent="rename-stage" returnTo={returnTo} />
            <input type="hidden" name="stageId" value={stage.id} />
            <label className="min-w-0 flex-1 text-xs font-semibold text-ozora-cream/75">
              {text.stageName}
              <input name="name" required defaultValue={stage.name} className={fieldClass} />
            </label>
            <LineupFormActions submit={label.save} />
          </ProductionMutationForm>
          </LineupEditor>
          </div>
          {stage.slots.length ? null : <p className="px-4 py-5 text-sm text-ozora-cream/75 sm:px-5">{text.noSlots}</p>}
          <ol className="divide-y divide-white/10">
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
                  className={`relative px-3 py-2 before:pointer-events-none before:absolute before:inset-y-0 before:left-[2.125rem] before:w-px before:bg-white/10 sm:px-5 sm:py-3 sm:before:left-9 ${dragged ? 'opacity-40' : ''} ${targeted ? 'bg-ozora-yellow/15 ring-inset ring-1 ring-ozora-yellow/45' : 'hover:bg-white/[0.02]'}`}
                  style={dragged ? { pointerEvents: 'none' } : undefined}
                >
                  <div className={timelineGrid}>
                    <button
                      ref={(node) => {
                        if (node) handles.current.set(slot.id, node);
                        else handles.current.delete(slot.id);
                      }}
                      type="button"
                      className="relative inline-flex size-11 cursor-grab items-center justify-center rounded-lg border border-white/10 bg-ozora-navy text-ozora-cream/65 hover:text-ozora-yellow focus-visible:outline focus-visible:outline-ozora-yellow active:cursor-grabbing disabled:cursor-default sm:h-10 sm:w-8"
                      style={{ touchAction: 'none' }}
                      aria-label={`${text.drag}: ${slot.artistName}`}
                      title={text.drag}
                      disabled={stage.slots.length < 2}
                      aria-disabled={pending || movingSlot !== undefined || undefined}
                      onKeyDown={(event) => {
                        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                        event.preventDefault();
                        const toIndex = index + (event.key === 'ArrowUp' ? -1 : 1);
                        moveArtist(stage, index, toIndex);
                      }}
                      onPointerDown={(event) => {
                        if (event.button !== 0 || reordering.current || pending) return;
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
                        moveArtist(stage, index, toIndex);
                      }}
                      onPointerCancel={() => setDrag(null)}
                      onLostPointerCapture={() => setDrag(null)}
                    >
                      <PendingIcon pending={movingSlot === slot.id}><GripVertical size={16} aria-hidden="true" /></PendingIcon>
                    </button>
                    <span className="min-w-0 break-words font-mono text-xs font-semibold tabular-nums text-ozora-yellow max-sm:max-w-[45%] sm:text-sm">{slot.startsAt || text.timeMissing}</span>
                    <div className="col-start-2 min-w-0 sm:col-start-3">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-semibold text-ozora-cream">
                        {actParts.map((part, partIndex) => {
                          if (partIndex % 2 !== 0) {
                            return <span key={partIndex} className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-ozora-cream/75">{part.trim()}</span>;
                          }
                          const act = acts[partIndex / 2]!;
                          const known = act.profile;
                          const flag = displayedCountryFlag(known?.isoCountry, known?.flag) ?? known?.country;
                          return act.name ? (
                            <AdminLink key={partIndex} href={artistProfileHref(act)} className="inline-flex min-w-0 items-center gap-1.5 hover:text-ozora-turquoise hover:underline max-sm:min-h-11">
                              <span className="[overflow-wrap:anywhere]">{act.name}</span>
                              {flag ? <CountryMark flag={flag} /> : null}
                            </AdminLink>
                          ) : <span key={partIndex}>—</span>;
                        })}
                      </div>
                      {genre && <p className="mt-0.5 break-words text-xs text-ozora-cream/70">{genre}</p>}
                    </div>
                  </div>
                  <LineupEditor label={text.editSlot} context={slot.artistName || slot.startsAt} compact slot>
                  <ProductionMutationForm key={production.version} className="grid items-end gap-3 sm:grid-cols-[minmax(7rem,1fr)_minmax(0,2fr)] sm:gap-4">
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
                  </ProductionMutationForm>
                  <div className="mt-3 grid grid-cols-[auto_auto_minmax(0,1fr)] items-stretch gap-2 border-t border-white/10 pt-3 sm:flex sm:flex-wrap sm:items-center">
                    <span className="col-span-full mr-auto self-center text-xs font-semibold text-ozora-cream/70">{text.move}</span>
                    <button type="button" disabled={index === 0 || movingSlot !== undefined || pending} className={lineupControl}
                      aria-label={`${label.up}: ${slot.artistName}`} title={label.up} onClick={() => moveArtist(stage, index, index - 1, 'up')}>
                      <ArrowUp size={16} aria-hidden="true" />
                    </button>
                    <button type="button" disabled={index === stage.slots.length - 1 || movingSlot !== undefined || pending} className={lineupControl}
                      aria-label={`${label.down}: ${slot.artistName}`} title={label.down} onClick={() => moveArtist(stage, index, index + 1, 'down')}>
                      <ArrowDown size={16} aria-hidden="true" />
                    </button>
                    <ProductionMutationForm>
                      <Hidden production={production} part="lineup" intent="remove-slot" returnTo={returnTo} />
                      <input type="hidden" name="stageId" value={stage.id} />
                      <input type="hidden" name="slotId" value={slot.id} />
                      <MutationSubmit className={`${lineupControl} max-sm:w-full max-sm:px-2 max-sm:text-xs`} aria-label={`${text.remove}: ${slot.artistName}`} title={text.remove}>
                        {text.remove}
                      </MutationSubmit>
                    </ProductionMutationForm>
                  </div>
                  </LineupEditor>
                  {moveError?.slotId === slot.id ? <p role="alert" className="relative mt-2 rounded-xl bg-ozora-yellow/10 p-2 text-sm text-ozora-yellow">{text[moveError.error]}</p> : null}
                </li>
              );
            })}
          </ol>
          <div className="relative space-y-2 border-t border-ozora-yellow/25 bg-ozora-yellow/5 px-3 py-2 sm:space-y-0 sm:px-5 sm:py-3">
            <div className={`${timelineGrid} sm:pr-48`}>
              <span className="row-span-2 grid h-8 w-8 place-items-center rounded-lg bg-ozora-yellow/15 text-ozora-yellow sm:row-span-1"><Flag size={16} aria-hidden="true" /></span>
              {stageEnd ? <time className="font-mono text-sm font-semibold tabular-nums text-ozora-yellow">{stageEnd}</time> : <span aria-hidden="true" className="text-ozora-cream/55">—</span>}
              <div className="col-start-2 min-w-0 sm:col-start-3">
                <p className="font-display font-bold text-ozora-cream">{text.end}</p>
                <p className="text-xs text-ozora-cream/70">{stage.endsAt ? text.stageClose : closingTime ? text.eventClose : text.endMissing}</p>
              </div>
            </div>
            <LineupEditor label={text.editEnd} context={stage.name} compact>
              <ProductionMutationForm key={production.version} className="grid gap-3 sm:gap-4">
                <Hidden production={production} part="lineup" intent="set-stage-end" returnTo={returnTo} />
                <input type="hidden" name="stageId" value={stage.id} />
                <ClosingTimeField value={stage.endsAt ?? ''} inherited={closingTime} />
                <LineupFormActions submit={label.save} closing />
                {stage.endsAt ? (
                  // Bypass the native time field for this explicit clear action.
                  <div className="border-t border-white/10 pt-3">
                    <MutationSubmit name="closingMode" value="inherit" formNoValidate className={lineupControl}>{text.clearTime}</MutationSubmit>
                  </div>
                ) : null}
              </ProductionMutationForm>
            </LineupEditor>
          </div>
          <div className="rounded-b-[1.75rem] border-t border-white/10 bg-black/10 p-3 sm:px-5 sm:py-4">
          <LineupEditor id={addSetId} label={text.addSlot} add>
          <ProductionMutationForm key={production.version} className="grid items-end gap-3 sm:grid-cols-[minmax(7rem,1fr)_minmax(0,2fr)] sm:gap-4">
            <Hidden production={production} part="lineup" intent="add-slot" returnTo={returnTo} />
            <input type="hidden" name="stageId" value={stage.id} />
            <label className="text-xs font-semibold text-ozora-cream/75">
              {label.time}
              <input name="startsAt" type="time" required className={`${fieldClass} [color-scheme:dark]`} />
            </label>
            <LineupArtistFields label={label.artist} required />
            <LineupFormActions submit={text.addSlot} />
          </ProductionMutationForm>
          </LineupEditor>
          </div>
        </section>
        );
      })}
      </div>
      <LineupEditor id="lineup-add-stage" label={text.addStage} add>
      <ProductionMutationForm key={production.version} className="grid gap-3 sm:gap-4">
        <Hidden production={production} part="lineup" intent="add-stage" returnTo={returnTo} />
        <label className="min-w-0 flex-1 text-xs font-semibold text-ozora-cream/75">
          {text.stageName}
          <input name="name" required className={fieldClass} />
        </label>
        <LineupFormActions submit={text.addStage} />
      </ProductionMutationForm>
      </LineupEditor>
      {directory.length ? (
        <section className="rounded-2xl border border-white/10 bg-ozora-navy/45 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-display font-bold text-ozora-cream"><CalendarClock size={17} aria-hidden="true" className="text-ozora-turquoise" />{text.directory}</h3>
          <p className="mt-1 text-sm text-ozora-cream/70">{text.directoryHelp}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {directory.map((act) => (
              <li key={act.key} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/15 p-2.5 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto]">
                <AdminLink className="min-w-0 [overflow-wrap:anywhere] text-sm font-bold text-ozora-cream hover:text-ozora-turquoise hover:underline max-sm:flex max-sm:min-h-11 max-sm:items-center" href={artistProfileHref(act)}>{act.name}<span className="sr-only"> — {text.profile}</span></AdminLink>
                <AdminLink className={`${lineupControl} min-h-8 text-xs`} href={artistBookingHref(returnTo, act.key)} aria-label={`${text.booking}: ${act.name}`}>{text.booking}</AdminLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}