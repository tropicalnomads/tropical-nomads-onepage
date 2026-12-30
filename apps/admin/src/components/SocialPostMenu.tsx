'use client';

import { CalendarArrowUp, ExternalLink, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { canMoveSocialPost, hasScheduledSocialChannels, type SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { saveSocialPostDate } from '../social-actions';
import { PendingLabel, PendingStatus, useDelayedPending } from './AdminPending';
import { DeleteSocialPostDialog } from './DeleteSocialPost';

const socialFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow';
const socialAction = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-bold motion-safe:transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${socialFocus}`;
const socialField = 'tn-select block h-11 min-w-0 w-full px-3 text-left text-sm';

const copy = {
  en: { open: 'Open post', move: 'Change date', delete: 'Delete post', date: 'New date', cancel: 'Cancel', save: 'Move post', moving: 'Moving…', moved: 'Date saved. Refreshing…', failed: 'Couldn’t confirm the date change. Check the post before trying again.', external: 'If this post is scheduled on a social channel, update it there too.' },
  pt: { open: 'Abrir post', move: 'Mudar data', delete: 'Apagar post', date: 'Nova data', cancel: 'Cancelar', save: 'Mover post', moving: 'A mover…', moved: 'Data guardada. A atualizar…', failed: 'Não foi possível confirmar a alteração da data. Verifica o post antes de tentar novamente.', external: 'Se o post estiver agendado numa rede social, atualiza-o lá também.' },
} as const;

export function SocialPostMenu({ post, admin, children, compactMobile = false }: {
  post: SocialPost;
  admin: boolean;
  children: ReactNode;
  compactMobile?: boolean;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState<{ x: number; y: number }>();
  const [host, setHost] = useState<Element | null>(null);
  const [moving, setMoving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [opening, startOpen] = useTransition();
  const [refreshing, startRefresh] = useTransition();
  const showPending = useDelayedPending(opening || refreshing);

  useEffect(() => {
    if (!point) return;
    const close = (event: Event) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      setPoint(undefined);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPoint(undefined);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
    };
  }, [point]);

  if (!admin) return children;

  const items = [
    { id: 'open', label: text.open, icon: ExternalLink, run: () => startOpen(() => router.push(`/social/${encodeURIComponent(post.id)}`, { scroll: false })) },
    ...(canMoveSocialPost(post) ? [{ id: 'move', label: text.move, icon: CalendarArrowUp, run: () => setMoving(true) }] : []),
    { id: 'delete', label: text.delete, icon: Trash2, run: () => setDeleting(true) },
  ] as const;

  return (
    <div ref={root} className={`min-w-0 ${showPending ? 'rounded-xl outline outline-2 -outline-offset-2 outline-ozora-turquoise' : ''}`}
      onContextMenu={(event) => {
        event.preventDefault();
        if (refreshing) return;
        setHost(root.current?.closest('dialog') ?? document.body);
        setPoint({
          x: Math.min(event.clientX, window.innerWidth - 200),
          y: Math.min(event.clientY, window.innerHeight - 140),
        });
      }}>
      {children}
      <PendingStatus pending={opening || refreshing} label={refreshing ? text.moved : language === 'pt' ? 'A abrir post…' : 'Opening post…'} />
      {point && host ? createPortal(
        <div ref={menu} role="menu" aria-label={post.name}
          className="fixed z-50 min-w-44 rounded-xl border border-white/15 bg-ozora-navy p-1 shadow-2xl"
          style={{ left: point.x, top: point.y }}>
          {items.map((item) => (
            <button key={item.id} type="button" role="menuitem"
              onClick={() => { setPoint(undefined); item.run(); }}
              className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold hover:bg-white/10 ${socialFocus} ${item.id === 'delete' ? 'text-ozora-coral' : 'text-ozora-cream'} ${compactMobile ? 'max-sm:min-h-11' : ''}`}>
              <item.icon size={15} aria-hidden="true" />{item.label}
            </button>
          ))}
        </div>,
        host,
      ) : null}
      {moving ? <MoveDateFromMenu post={post} onClose={() => setMoving(false)} onMoved={() => {
        setMoving(false);
        startRefresh(() => router.refresh());
      }} /> : null}
      {deleting ? <DeleteSocialPostDialog post={post} onClose={() => setDeleting(false)} /> : null}
    </div>
  );
}

function MoveDateFromMenu({ post, onClose, onMoved }: { post: SocialPost; onClose: () => void; onMoved: () => void }) {
  const { language } = useLanguage();
  const text = copy[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const inFlight = useRef(false);
  const [date, setDate] = useState(post.scheduledOn);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  function close() {
    if (inFlight.current) return;
    dialog.current?.close();
    onClose();
  }
  return (
    <dialog ref={dialog} aria-labelledby="menu-move-social-post-heading"
      onCancel={(event) => { event.preventDefault(); close(); }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl border border-white/15 bg-ozora-navy p-4 text-ozora-cream shadow-2xl backdrop:bg-black/65">
      <h2 id="menu-move-social-post-heading" className="font-display text-xl font-bold">{text.move}</h2>
      <p className="mt-1 break-words text-sm text-ozora-cream/75">{post.name}</p>
      <form className="mt-4 space-y-3" onSubmit={(event) => {
        event.preventDefault();
        if (inFlight.current || !date || date === post.scheduledOn) return;
        inFlight.current = true;
        setPending(true);
        setFailed(false);
        void saveSocialPostDate(post.id, post.version, date).then((ok) => {
          if (!ok) { setFailed(true); return; }
          dialog.current?.close();
          onMoved();
        }, () => setFailed(true)).finally(() => {
          inFlight.current = false;
          setPending(false);
        });
      }}>
        <label className="block space-y-1 text-sm font-semibold">{text.date}
          <input type="date" required readOnly={pending} value={date} onChange={(event) => setDate(event.target.value)} className={`${socialField} [color-scheme:dark]`} />
        </label>
        {failed ? <p role="alert" className="text-sm text-ozora-coral">{text.failed}</p> : null}
        {post.publicationScheduled || hasScheduledSocialChannels(post.channelPosts) ? <p className="text-sm text-ozora-cream/70">{text.external}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={pending} onClick={close} className={`${socialAction} border-white/15 hover:bg-white/10`}>{text.cancel}</button>
          <button type="submit" disabled={pending || !date || date === post.scheduledOn} className={`${socialAction} border-transparent bg-ozora-yellow text-ozora-ink`}><PendingLabel pending={pending} label={text.moving}>{text.save}</PendingLabel></button>
        </div>
      </form>
    </dialog>
  );
}
