'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useTransition, type ReactNode } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { PendingIcon } from './AdminPending';
import styles from './PostBrief.module.css';
import { socialFocus } from './SocialUI';

export function PostBriefModal({ intercepted, children }: { intercepted: boolean; children: ReactNode }) {
  const { language } = useLanguage();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [closing, startClosing] = useTransition();
  const pt = language === 'pt';

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    closeButton.current?.focus({ preventScroll: true });

    // On iOS the keyboard shrinks the visual viewport, not the fixed dialog's layout viewport.
    const viewport = window.visualViewport;
    function syncViewport() {
      if (viewport?.scale === 1 && viewport.height < window.innerHeight) {
        element?.style.setProperty('--brief-viewport-top', `${viewport.offsetTop}px`);
        element?.style.setProperty('--brief-viewport-height', `${viewport.height}px`);
      } else {
        element?.style.removeProperty('--brief-viewport-top');
        element?.style.removeProperty('--brief-viewport-height');
      }
    }

    syncViewport();
    viewport?.addEventListener('resize', syncViewport);
    viewport?.addEventListener('scroll', syncViewport);
    return () => {
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      element.close();
    };
  }, []);

  function close() {
    if (closing) return;
    startClosing(() => {
      if (intercepted) router.back();
      else router.replace('/social');
    });
  }

  return (
    <dialog ref={dialog} aria-label={pt ? 'Post' : 'Post'}
      onCancel={(event) => { event.preventDefault(); close(); }}
      className={`${styles.dialog} fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-ozora-navy p-0 text-ozora-cream`}>
      <header className={`${styles.header} sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-white/10 bg-ozora-navy/95 px-3 backdrop-blur-md sm:px-7`}>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ozora-turquoise">{pt ? 'Redes sociais' : 'Social Media'}</p>
        <button ref={closeButton} type="button" aria-label={pt ? 'Fechar post' : 'Close post'} disabled={closing} onClick={close}
          className={`grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10 disabled:opacity-70 ${socialFocus}`}>
          <PendingIcon pending={closing} label={pt ? 'A fechar post…' : 'Closing post…'}><X size={21} aria-hidden="true" /></PendingIcon>
        </button>
      </header>
      {children}
    </dialog>
  );
}
