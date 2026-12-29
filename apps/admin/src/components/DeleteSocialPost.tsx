'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect, useRef, useState } from 'react';
import type { SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { deleteSocialPostAction } from '../social-actions';
import { PendingLabel } from './AdminPending';

const socialFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow';
const socialAction = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-bold motion-safe:transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${socialFocus}`;

const copy = {
  en: {
    delete: 'Delete post',
    title: 'Delete this post?',
    body: 'This removes the post and its artwork from the calendar. It does not delete anything already published on a social network.',
    cancel: 'Cancel',
    confirm: 'Delete post',
    working: 'Deleting…',
    failed: 'Couldn’t delete this post. Refresh and try again.',
    unconfirmed: 'Couldn’t confirm the deletion. Check the calendar before trying again.',
  },
  pt: {
    delete: 'Apagar post',
    title: 'Apagar este post?',
    body: 'Isto remove o post e a arte do calendário. Não apaga nada que já tenha sido publicado numa rede social.',
    cancel: 'Cancelar',
    confirm: 'Apagar post',
    working: 'A apagar…',
    failed: 'Não foi possível apagar o post. Atualiza e tenta novamente.',
    unconfirmed: 'Não foi possível confirmar a eliminação. Verifica o calendário antes de tentar novamente.',
  },
} as const;

export function DeleteSocialPostButton({ post, afterDelete }: { post: SocialPost; afterDelete?: 'back' | 'social' }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={`${socialAction} border-ozora-coral/40 bg-ozora-coral/10 text-ozora-coral hover:bg-ozora-coral/20`}>
        <Trash2 size={16} aria-hidden="true" />{text.delete}
      </button>
      {open ? <DeleteSocialPostDialog post={post} afterDelete={afterDelete} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function DeleteSocialPostDialog({ post, afterDelete, onClose }: {
  post: SocialPost; afterDelete?: 'back' | 'social' | undefined; onClose: () => void;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<'failed' | 'unconfirmed'>();
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function close() {
    if (busy.current) return;
    dialog.current?.close();
    onClose();
  }

  function confirm() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    startTransition(async () => {
      let deleted = false;
      try {
        deleted = await deleteSocialPostAction(post.id, post.version);
        if (!deleted) setError('failed');
      } catch {
        setError('unconfirmed');
      }
      busy.current = false;
      setPending(false);
      if (!deleted) return;
      dialog.current?.close();
      onClose();
      router.refresh();
      if (afterDelete === 'back') router.back();
      else if (afterDelete === 'social') router.replace('/social');
    });
  }

  return (
    <dialog ref={dialog} aria-labelledby="delete-social-post-heading"
      onCancel={(event) => { event.preventDefault(); close(); }}
      className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl border border-white/15 bg-ozora-navy p-4 text-ozora-cream shadow-2xl backdrop:bg-black/65">
      <h2 id="delete-social-post-heading" className="font-display text-xl font-bold">{text.title}</h2>
      <p className="mt-1 break-words text-sm font-semibold text-ozora-cream">{post.name}</p>
      <p className="mt-2 text-sm text-ozora-cream/75">{text.body}</p>
      {error ? <p role="alert" className="mt-3 text-sm text-ozora-coral">{text[error]}</p> : null}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" disabled={pending} onClick={close} className={`${socialAction} border-white/15 hover:bg-white/10 ${socialFocus}`}>{text.cancel}</button>
        <button type="button" disabled={pending} onClick={confirm} className={`${socialAction} border-transparent bg-ozora-coral text-ozora-ink hover:bg-ozora-cream`}>
          <PendingLabel pending={pending} label={text.working}>{text.confirm}</PendingLabel>
        </button>
      </div>
    </dialog>
  );
}
