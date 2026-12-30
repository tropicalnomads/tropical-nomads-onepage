'use client';

import { CalendarArrowUp } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, startTransition, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { canMoveSocialPost, hasScheduledSocialChannels, type SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { saveSocialPostDate } from '../social-actions';
import { PendingIcon, PendingLabel, PendingStatus } from './AdminPending';
import { socialAction, socialField, socialFocus } from './SocialUI';

const copy = {
  en: {
    hint: 'Drag a post to another day, or use its Move date button.',
    touchHint: 'Use the calendar icon on a post to move it to another day.',
    move: 'Move date', date: 'New date', cancel: 'Cancel', save: 'Move post', moving: 'Moving…',
    saved: 'Post moved.', failed: 'Couldn’t move this post. Refresh the calendar and try again.',
    unconfirmed: 'Couldn’t confirm the move. Check the calendar before trying again.', refreshing: 'Refreshing calendar…',
    external: 'If this post is scheduled on a social channel, update it there too.',
  },
  pt: {
    hint: 'Arrasta um post para outro dia ou usa o botão Mudar data.',
    touchHint: 'Usa o ícone de calendário do post para mudar a data.',
    move: 'Mudar data', date: 'Nova data', cancel: 'Cancelar', save: 'Mover post', moving: 'A mover…',
    saved: 'Post movido.', failed: 'Não foi possível mover o post. Atualiza o calendário e tenta novamente.',
    unconfirmed: 'Não foi possível confirmar a mudança. Verifica o calendário antes de tentar novamente.', refreshing: 'A atualizar o calendário…',
    external: 'Se o post estiver agendado numa rede social, atualiza-o lá também.',
  },
} as const;

type MoveContext = {
  active?: SocialPost | undefined;
  target: string;
  pendingPost: string | undefined;
  refreshing: boolean;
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
  const router = useRouter();
  const [active, setActive] = useState<SocialPost>();
  const [target, setTarget] = useState('');
  const [picker, setPicker] = useState<SocialPost>();
  const [result, setResult] = useState<'idle' | 'saved' | 'external' | 'failed' | 'unconfirmed'>('idle');
  const [pendingPost, setPendingPost] = useState<string>();
  const [refreshing, startRefresh] = useTransition();
  const [refreshPost, setRefreshPost] = useState<string>();
  const busy = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function stop() {
    setActive(undefined);
    setTarget('');
  }

  function closePicker() {
    if (busy.current) return;
    setPicker(undefined);
    trigger.current?.focus();
    trigger.current = null;
  }

  function move(post: SocialPost, day: string, onSuccess?: () => void) {
    stop();
    if (busy.current || refreshing || post.scheduledOn === day || !canMoveSocialPost(post)) return;
    busy.current = true;
    setPendingPost(post.id);
    setResult('idle');
    startTransition(async () => {
      let saved = false;
      try {
        saved = await saveSocialPostDate(post.id, post.version, day);
        if (!saved) setResult('failed');
      } catch {
        setResult('unconfirmed');
      } finally {
        busy.current = false;
        setPendingPost(undefined);
      }
      if (!saved) return;
      closePicker();
      onMoved(day);
      onSuccess?.();
      setResult(post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts) ? 'external' : 'saved');
      setRefreshPost(post.id);
      startRefresh(() => router.refresh());
    });
  }

  if (!enabled) return children;
  const error = result === 'failed' || result === 'unconfirmed' ? text[result] : undefined;
  const message = result === 'saved' ? text.saved : result === 'external' ? `${text.saved} ${text.external}` : '';
  return (
    <calendarMove.Provider value={{
      active, target, pendingPost: pendingPost ?? (refreshing ? refreshPost : undefined), refreshing, start: setActive, stop, hover: setTarget, move,
      pick: (post, button) => { if (!busy.current && !refreshing) { trigger.current = button; setResult('idle'); setPicker(post); } },
    }}>
      <p className={`text-xs text-ozora-cream/65 ${compactOnMobile ? 'max-sm:hidden' : ''}`}>
        <span className="[@media(pointer:coarse)]:hidden">{text.hint}</span>
        <span className="hidden [@media(pointer:coarse)]:inline">{text.touchHint}</span>
      </p>
      <p role="status" className="empty:sr-only text-sm text-ozora-turquoise">{!picker ? message : ''}</p>
      <PendingStatus pending={refreshing} label={text.refreshing} />
      {error && !picker ? <p role="alert" className="text-sm text-ozora-coral">{error}</p> : null}
      {children}
      {picker ? <MoveDateDialog post={picker} pending={pendingPost !== undefined} error={error} onClose={closePicker} onSave={(day) => move(picker, day)} /> : null}
    </calendarMove.Provider>
  );
}

export function CalendarDropDay({ day, className, children, onMoved }: {
  day: string; className: string; children: ReactNode; onMoved?: () => void;
}) {
  const context = useContext(calendarMove);
  const acceptsDrop = context?.active && context.active.scheduledOn !== day && !context.pendingPost;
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

export function CalendarMovePost({ post, children, compact, compactMobile = false }: {
  post: SocialPost;
  children: ReactNode;
  compact?: boolean;
  compactMobile?: boolean;
}) {
  const context = useContext(calendarMove);
  const { language } = useLanguage();
  if (!context || !canMoveSocialPost(post)) return children;
  const label = `${copy[language].move}: ${post.name}`;
  const moving = context.pendingPost === post.id;
  return (
    <div className={`group/move relative h-full min-w-0 ${context.active?.id === post.id ? 'opacity-55' : ''} ${compactMobile ? 'max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-start max-sm:gap-1' : ''}`}
      draggable={!context.pendingPost}
      onDragStart={(event) => {
        if (context.pendingPost) { event.preventDefault(); return; }
        event.dataTransfer.setData('text/plain', post.name);
        event.dataTransfer.effectAllowed = 'move';
        context.start(post);
      }} onDragEnd={context.stop}>
      <div className="h-full min-w-0 [&_a]:cursor-grab [&_a:active]:cursor-grabbing">{children}</div>
      <button type="button" aria-label={label} title={label} disabled={Boolean(context.pendingPost)} onClick={(event) => context.pick(post, event.currentTarget)}
        className={`pointer-events-none absolute right-1 top-1 z-10 grid place-items-center rounded-lg border border-white/15 bg-ozora-navy text-ozora-cream/85 shadow-md hover:border-ozora-turquoise/60 hover:text-ozora-turquoise group-focus-within/move:pointer-events-auto group-focus-within/move:opacity-100 group-hover/move:pointer-events-auto group-hover/move:opacity-100 [@media(pointer:coarse)]:pointer-events-auto [@media(pointer:coarse)]:opacity-100 ${moving ? 'opacity-100' : 'opacity-0'} ${socialFocus} ${compact ? 'size-7' : 'size-10'} ${compactMobile ? 'max-sm:pointer-events-auto max-sm:static max-sm:size-11 max-sm:opacity-100' : ''}`}>
        <PendingIcon pending={moving && !context.refreshing} label={copy[language].moving}><CalendarArrowUp size={compact ? 14 : 17} aria-hidden="true" /></PendingIcon>
      </button>
    </div>
  );
}

function MoveDateDialog({ post, pending, error, onClose, onSave }: {
  post: SocialPost; pending: boolean; error: string | undefined; onClose: () => void; onSave: (date: string) => void;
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
          <input type="date" required readOnly={pending} value={date} onChange={(event) => setDate(event.target.value)} className={`${socialField} [color-scheme:dark]`} />
        </label>
        {error ? <p role="alert" className="text-sm text-ozora-coral">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={pending} onClick={close} className={`${socialAction} border-white/15 hover:bg-white/10`}>{text.cancel}</button>
          <button type="submit" disabled={pending || !date || date === post.scheduledOn} className={`${socialAction} border-transparent bg-ozora-yellow text-ozora-ink`}><PendingLabel pending={pending} label={text.moving}>{text.save}</PendingLabel></button>
        </div>
      </form>
    </dialog>
  );
}
