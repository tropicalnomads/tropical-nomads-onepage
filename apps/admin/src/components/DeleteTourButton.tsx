'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { BookingsMutationForm, MutationSubmit } from './AdminMutationForm';

const copy = {
  en: {
    open: 'Delete tour',
    title: 'Delete this tour?',
    body: '“{title}” will be removed, including its booking status on parties. This cannot be undone.',
    cancel: 'Cancel',
    confirm: 'Delete tour',
    pending: 'Deleting…',
  },
  pt: {
    open: 'Apagar tour',
    title: 'Apagar esta tour?',
    body: '“{title}” será removida, com o status de booking nas festas. Esta ação não pode ser desfeita.',
    cancel: 'Cancelar',
    confirm: 'Apagar tour',
    pending: 'Apagando…',
  },
} as const;

export function DeleteTourButton({ tourId, version, title }: { tourId: string; version: number; title: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);

  function close() {
    if (!pendingRef.current) setOpen(false);
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center rounded-full border border-ozora-coral/50 px-4 text-sm font-bold text-ozora-coral hover:bg-ozora-coral/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow"
      >
        {text.open}
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              close();
            }
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="w-full max-w-md rounded-3xl border border-white/10 bg-ozora-navy p-6 shadow-2xl">
            <h2 id={titleId} className="font-display text-2xl font-bold text-ozora-cream">{text.title}</h2>
            <p id={descriptionId} className="mt-3 text-sm leading-6 text-ozora-cream/75">{text.body.replace('{title}', title)}</p>
            <BookingsMutationForm onPendingChange={(value) => {
              pendingRef.current = value;
              setPending(value);
            }} className="mt-6 flex flex-wrap justify-end gap-3">
              <input type="hidden" name="intent" value="delete-tour" />
              <input type="hidden" name="version" value={version} />
              <input type="hidden" name="id" value={tourId} />
              <input type="hidden" name="returnTo" value={`/bookings/tours/${tourId}`} />
              <button ref={cancelRef} type="button" disabled={pending} onClick={close} className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 disabled:opacity-60">
                {text.cancel}
              </button>
              <MutationSubmit pendingLabel={text.pending} className="min-h-11 rounded-full bg-ozora-coral px-4 text-sm font-bold text-ozora-ink">{text.confirm}</MutationSubmit>
            </BookingsMutationForm>
          </div>
        </div>
      ) : null}
    </>
  );
}
