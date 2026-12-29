'use client';

import { CalendarArrowUp } from 'lucide-react';
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { canMoveSocialPost, hasScheduledSocialChannels, type SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { moveSocialPostDate } from '../social-actions';
import { socialAction, socialField, socialFocus } from './SocialUI';

const copy = {
  en: {
    hint: 'Drag a post to another day, or use its Move date button.',
    touchHint: 'Use the calendar icon on a post to move it to another day.',
    move: 'Move date', date: 'New date', cancel: 'Cancel', save: 'Move post', moving: 'Moving…',
    saved: 'Post moved.', failed: 'Couldn’t move this post. Refresh the calendar and try again.',
    external: 'If this post is scheduled on a social channel, update it there too.',
  },
  pt: {
    hint: 'Arrasta um post para outro dia ou usa o botão Mudar data.',
    touchHint: 'Usa o ícone de calendário do post para mudar a data.',
    move: 'Mudar data', date: 'Nova data', cancel: 'Cancelar', save: 'Mover post', moving: 'A mover…',
    saved: 'Post movido.', failed: 'Não foi possível mover o post. Atualiza o calendário e tenta novamente.',
    external: 'Se o post estiver agendado numa rede social, atualiza-o lá também.',
  },
} as const;

type MoveContext = {
  active?: SocialPost | undefined;
  target: string;
  pending: boolean;
  start: (post: SocialPost) => void;
  stop: () => void;
  hover: (day: string) => void;
  move: (post: SocialPost, day: string, onSuccess?: () => void) => void;
  pick: (post: SocialPost, trigger: HTMLButtonElement) => void;
};
const calendarMove = createContext<MoveContext | null>(null);

export function SocialCalendarMove({ enabled, compactOnMobile, onMoved, children }: {
  enabled: boolean; compactOnMobile?: boolean; onMoved: (day: string) => void; children: ReactNode;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const [active, setActive] = useState<SocialPost>();
  const [target, setTarget] = useState('');
  const [picker, setPicker] = useState<SocialPost>();
  const [result, setResult] = useState<'idle' | 'saved' | 'external' | 'failed'>('idle');
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function stop() {
    setActive(undefined);
    setTarget('');
  }

  function closePicker() {
    setPicker(undefined);
    trigger.current?.focus();
  }

  function move(post: SocialPost, day: string, onSuccess?: () => void) {
    stop();
    if (busy.current || post.scheduledOn === day || !canMoveSocialPost(post)) return;
    busy.current = true;
    setResult('idle');
    startTransition(async () => {
      try {
        if (!await moveSocialPostDate(post.id, post.version, day)) {
          setResult('failed');
          return;
        }
        closePicker();
        onMoved(day);
        onSuccess?.();
        setResult(post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts) ? 'external' : 'saved');
      } catch {
        setResult('failed');
      } finally {
        busy.current = false;
      }
    });
  }

  if (!enabled) return children;
  const message = pending ? text.moving : result === 'failed' ? text.failed : result === 'saved' ? text.saved
    : result === 'external' ? `${text.saved} ${text.external}` : '';
  return (
    <calendarMove.Provider value={{
      active, target, pending, start: setActive, stop, hover: setTarget, move,
      pick: (post, button) => { trigger.current = button; setResult('idle'); setPicker(post); },
    }}>
      <p className={`text-xs text-ozora-cream/65 ${compactOnMobile ? 'max-sm:hidden' : ''}`}>
        <span className="[@media(pointer:coarse)]:hidden">{text.hint}</span>
        <span className="hidden [@media(pointer:coarse)]:inline">{text.touchHint}</span>
      </p>
      <p role="status" className={`empty:sr-only text-sm ${result === 'failed' ? 'text-ozora-coral' : 'text-ozora-turquoise'}`}>{!picker ? message : ''}</p>
      {children}
      {picker ? <MoveDateDialog post={picker} pending={pending} error={result === 'failed'} onClose={closePicker} onSave={(day) => move(picker, day)} /> : null}
    </calendarMove.Provider>
  );
}

export function CalendarDropDay({ day, className, children, onMoved }: {
  day: string; className: string; children: ReactNode; onMoved?: () => void;
}) {
  const context = useContext(calendarMove);
  const acceptsDrop = context?.active && context.active.scheduledOn !== day && !context.pending;
  return (
    <div data-calendar-day={day}
      className={`${className}${acceptsDrop && context.target === day ? ' ring-2 ring-inset ring-ozora-turquoise bg-ozora-turquoise/15' : ''}`}
      onDragOver={acceptsDrop ? (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        if (context.target !== day) context.hover(day);
      } : undefined}
      onDragLeave={acceptsDrop ? (event) => {
        if (context.target === day && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
          context.hover('');
        }
      } : undefined}
      onDrop={acceptsDrop ? (event) => {
        event.preventDefault();
        if (context.active) context.move(context.active, day, onMoved);
      } : undefined}>
      {children}
    </div>
  );
}

export function CalendarMovePost({ post, children, compact }: { post: SocialPost; children: ReactNode; compact?: boolean }) {
  const context = useContext(calendarMove);
  const { language } = useLanguage();
  if (!context || !canMoveSocialPost(post)) return children;
  const label = `${copy[language].move}: ${post.name}`;
  return (
    <div className={`group/move relative h-full min-w-0 ${context.active?.id === post.id ? 'opacity-55' : ''}`}
      draggable={!context.pending}
      onDragStart={(event) => {
        if (context.pending) { event.preventDefault(); return; }
        event.dataTransfer.setData('text/plain', post.name);
        event.dataTransfer.effectAllowed = 'move';
        context.start(post);
      }} onDragEnd={context.stop}>
      <div className="h-full min-w-0 [&_a]:cursor-grab [&_a:active]:cursor-grabbing">{children}</div>
      <button type="button" aria-label={label} title={label} disabled={context.pending} onClick={(event) => context.pick(post, event.currentTarget)}
        className={`pointer-events-none absolute right-1 top-1 z-10 grid place-items-center rounded-lg border border-white/15 bg-ozora-navy text-ozora-cream/85 opacity-0 shadow-md hover:border-ozora-turquoise/60 hover:text-ozora-turquoise group-focus-within/move:pointer-events-auto group-focus-within/move:opacity-100 group-hover/move:pointer-events-auto group-hover/move:opacity-100 [@media(pointer:coarse)]:pointer-events-auto [@media(pointer:coarse)]:opacity-100 ${socialFocus} ${compact ? 'size-7' : 'size-10'}`}>
        <CalendarArrowUp size={compact ? 14 : 17} aria-hidden="true" />
      </button>
    </div>
  );
}

function MoveDateDialog({ post, pending, error, onClose, onSave }: {
  post: SocialPost; pending: boolean; error: boolean; onClose: () => void; onSave: (date: string) => void;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(post.scheduledOn);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  function close() {
    dialog.current?.close();
    onClose();
  }
  return (
    <dialog ref={dialog} aria-labelledby="move-social-post-heading"
      onCancel={(event) => { event.preventDefault(); if (!pending) close(); }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl border border-white/15 bg-ozora-navy p-4 text-ozora-cream shadow-2xl backdrop:bg-black/65">
      <h2 id="move-social-post-heading" className="font-display text-xl font-bold">{text.move}</h2>
      <p className="mt-1 break-words text-sm text-ozora-cream/75">{post.name}</p>
      <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); onSave(date); }}>
        <label className="block space-y-1 text-sm font-semibold">{text.date}
          <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={`${socialField} [color-scheme:dark]`} />
        </label>
        {error ? <p role="alert" className="text-sm text-ozora-coral">{text.failed}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={pending} onClick={close} className={`${socialAction} border-white/15 hover:bg-white/10`}>{text.cancel}</button>
          <button type="submit" disabled={pending || !date || date === post.scheduledOn} className={`${socialAction} border-transparent bg-ozora-yellow text-ozora-ink`}>{pending ? text.moving : text.save}</button>
        </div>
      </form>
    </dialog>
  );
}
