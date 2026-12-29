'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { deleteEventAction } from '@web/admin/actions';
import { useLanguage } from '@web/i18n/provider';
import { AdminMutationForm, MutationSubmit } from './AdminMutationForm';

const copy = {
  en: {
    open: 'Delete event',
    title: 'Delete this event?',
    body: '“{title}” will be removed, including its lineup, offers, lists and costs. This cannot be undone.',
    cancel: 'Cancel',
    confirm: 'Delete event',
    pending: 'Deleting…',
    tickets: 'This event has tickets, so it cannot be deleted.',
    failed: 'The event could not be deleted. Try again.',
  },
  pt: {
    open: 'Apagar evento',
    title: 'Apagar este evento?',
    body: '“{title}” será removido, com lineup, ofertas, listas e custos. Esta ação não pode ser desfeita.',
    cancel: 'Cancelar',
    confirm: 'Apagar evento',
    pending: 'Apagando…',
    tickets: 'Este evento tem ingressos, então não pode ser apagado.',
    failed: 'Não foi possível apagar o evento. Tente de novo.',
  },
} as const;

export function DeleteEventButton({ eventId, title }: { eventId: string; title: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<'tickets' | 'failed'>();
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
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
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
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl border border-white/10 bg-ozora-navy p-4 shadow-2xl sm:p-6">
            <h2 id={titleId} className="font-display text-2xl font-bold text-ozora-cream">{text.title}</h2>
            <p id={descriptionId} className="mt-3 break-words text-sm leading-6 text-ozora-cream/75">{text.body.replace('{title}', title)}</p>
            {error ? <p role="alert" className="mt-3 text-sm text-ozora-coral">{text[error]}</p> : null}
            <AdminMutationForm
              className="mt-4 grid grid-cols-2 gap-2 max-sm:[&>button]:px-2 sm:mt-6 sm:flex sm:flex-wrap sm:justify-end sm:gap-3"
              onPendingChange={(value) => {
                pendingRef.current = value;
                setPending(value);
              }}
              action={async () => {
                setError(undefined);
                const result = await deleteEventAction(eventId);
                setError(result);
              }}
            >
              <button ref={cancelRef} type="button" disabled={pending} onClick={close} className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 disabled:opacity-60">
                {text.cancel}
              </button>
              <MutationSubmit pendingLabel={text.pending} className="min-h-11 rounded-full bg-ozora-coral px-4 text-sm font-bold text-ozora-ink">{text.confirm}</MutationSubmit>
            </AdminMutationForm>
          </div>
        </div>
      ) : null}
    </>
  );
}
