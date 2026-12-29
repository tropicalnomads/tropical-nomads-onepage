'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { setEventPublicationAction } from '@web/admin/actions';
import { useLanguage } from '@web/i18n/provider';
import { AdminMutationForm, MutationSubmit } from './AdminMutationForm';

const copy = {
  en: {
    publish: 'Publish',
    unpublish: 'Unpublish',
    publishTitle: 'Publish this event?',
    unpublishTitle: 'Unpublish this event?',
    publishBody:
      '“{title}” will be public on www.tropical-nomads.com. Anyone can see the name, date, venue, flyer, lineup and tickets. Facebook does not let apps create events, so create the Facebook event and save its URL on Details. Save any edits first if you still have unsaved changes.',
    unpublishBody:
      '“{title}” will leave www.tropical-nomads.com and stay in admin as a draft. It stays hidden until you publish it again.',
    cancel: 'Cancel',
    publishConfirm: 'Publish event',
    unpublishConfirm: 'Unpublish event',
    publishing: 'Publishing…',
    unpublishing: 'Unpublishing…',
    failed: 'The event could not be updated. Try again.',
  },
  pt: {
    publish: 'Publicar',
    unpublish: 'Despublicar',
    publishTitle: 'Publicar este evento?',
    unpublishTitle: 'Despublicar este evento?',
    publishBody:
      '“{title}” ficará público em www.tropical-nomads.com. Qualquer pessoa poderá ver o nome, a data, o local, o cartaz, o lineup e os ingressos. O Facebook não deixa as apps criar eventos, por isso cria o evento no Facebook e guarda o URL em Detalhes. Salve as alterações antes, se ainda houver edições por guardar.',
    unpublishBody:
      '“{title}” sai de www.tropical-nomads.com e fica no admin como rascunho. Continua oculto até voltares a publicar.',
    cancel: 'Cancelar',
    publishConfirm: 'Publicar evento',
    unpublishConfirm: 'Despublicar evento',
    publishing: 'Publicando…',
    unpublishing: 'Despublicando…',
    failed: 'Não foi possível atualizar o evento. Tente de novo.',
  },
} as const;

export function EventPublicationButton({
  eventId,
  title,
  publication,
}: {
  eventId: string;
  title: string;
  publication: 'draft' | 'published';
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const publishing = publication === 'draft';
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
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
          setError(false);
          setOpen(true);
        }}
        className={
          publishing
            ? 'inline-flex min-h-11 items-center rounded-full bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow'
            : 'inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow'
        }
      >
        {publishing ? text.publish : text.unpublish}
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
            <h2 id={titleId} className="font-display text-2xl font-bold text-ozora-cream">{publishing ? text.publishTitle : text.unpublishTitle}</h2>
            <p id={descriptionId} className="mt-3 break-words text-sm leading-6 text-ozora-cream/75">{(publishing ? text.publishBody : text.unpublishBody).replace('{title}', title)}</p>
            {error ? <p role="alert" className="mt-3 text-sm text-ozora-coral">{text.failed}</p> : null}
            <AdminMutationForm
              className="mt-4 grid grid-cols-2 gap-2 max-sm:[&>button]:px-2 sm:mt-6 sm:flex sm:flex-wrap sm:justify-end sm:gap-3"
              onPendingChange={(value) => {
                pendingRef.current = value;
                setPending(value);
              }}
              action={async () => {
                setError(false);
                const result = await setEventPublicationAction(eventId, publishing ? 'published' : 'draft');
                if (result === 'failed') {
                  setError(true);
                  return;
                }
                window.location.reload();
              }}
            >
              <button ref={cancelRef} type="button" disabled={pending} onClick={close} className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 disabled:opacity-60">
                {text.cancel}
              </button>
              <MutationSubmit
                pendingLabel={publishing ? text.publishing : text.unpublishing}
                className={`min-h-11 rounded-full px-4 text-sm font-bold text-ozora-ink ${publishing ? 'bg-ozora-yellow' : 'bg-ozora-coral'}`}
              >
                {publishing ? text.publishConfirm : text.unpublishConfirm}
              </MutationSubmit>
            </AdminMutationForm>
          </div>
        </div>
      ) : null}
    </>
  );
}
