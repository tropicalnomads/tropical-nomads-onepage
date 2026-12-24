'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { socialFocus } from './SocialUI';

export function PostBriefModal({ intercepted, children }: { intercepted: boolean; children: ReactNode }) {
  const { language } = useLanguage();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pt = language === 'pt';

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => element.close();
  }, []);

  function close() {
    if (intercepted) router.back();
    else router.replace('/social');
  }

  return (
    <dialog ref={dialog} aria-label={pt ? 'Brief do post' : 'Post brief'}
      onCancel={(event) => { event.preventDefault(); close(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-ozora-navy p-0 text-ozora-cream">
      <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-white/10 bg-ozora-navy/95 px-4 backdrop-blur-md sm:px-7">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ozora-turquoise">{pt ? 'Redes sociais' : 'Social Media'}</p>
        <button ref={closeButton} type="button" aria-label={pt ? 'Fechar brief' : 'Close post brief'} onClick={close}
          className={`grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10 ${socialFocus}`}>
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
