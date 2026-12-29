'use client';

import { useId, useRef, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { BookingsMutationForm, MutationSubmit } from './AdminMutationForm';
import { BookingsConfirm } from './BookingsConfirm';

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
  const [open, setOpen] = useState(false);
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);

  function close() {
    if (!pendingRef.current) setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(true);
        }}
        className="inline-flex min-h-11 items-center rounded-full border border-ozora-coral/50 px-4 text-sm font-bold text-ozora-coral hover:bg-ozora-coral/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow max-sm:justify-center max-sm:rounded-xl"
      >
        {text.open}
      </button>
      {open ? (
        <BookingsConfirm titleId={titleId} descriptionId={descriptionId} onClose={close} dismissOnBackdrop>
          <h2 id={titleId} className="font-display text-2xl font-bold text-ozora-cream">{text.title}</h2>
          <p id={descriptionId} className="mt-3 text-sm leading-6 text-ozora-cream/75">{text.body.replace('{title}', title)}</p>
          <BookingsMutationForm onPendingChange={(value) => {
            pendingRef.current = value;
            setPending(value);
          }} className="bookings-actions mt-6 flex flex-wrap justify-end gap-3 [--bookings-actions:2] max-sm:mt-4">
            <input type="hidden" name="intent" value="delete-tour" />
            <input type="hidden" name="version" value={version} />
            <input type="hidden" name="id" value={tourId} />
            <input type="hidden" name="returnTo" value={`/bookings/tours/${tourId}`} />
            <button type="button" disabled={pending} onClick={close} className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 disabled:opacity-60">
              {text.cancel}
            </button>
            <MutationSubmit pendingLabel={text.pending} className="min-h-11 rounded-full bg-ozora-coral px-4 text-sm font-bold text-ozora-ink">{text.confirm}</MutationSubmit>
          </BookingsMutationForm>
        </BookingsConfirm>
      ) : null}
    </>
  );
}
