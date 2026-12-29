'use client';

import { CalendarDays, Globe2, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect, useRef, useState, type FormEvent } from 'react';
import { generalSocialPartyId } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { createSocialDraftAction } from '../social-actions';
import { postKindOptions, postTypeOptions, SocialSubmit, socialAction, socialFocus } from './SocialUI';

const copy = {
  en: {
    heading: 'New post', tbt: 'New Throwback Thursday', tbtTitle: 'Throwback Thursday', create: 'Create draft', close: 'Cancel',
    name: 'Post title', titlePlaceholder: 'e.g. Festival lineup announcement', date: 'Publish date', event: 'Event', general: 'General · no event',
    format: 'Format', category: 'Category', hint: 'Start a draft. You can add the description and artwork next.',
    upcoming: 'Upcoming', past: 'Past', search: 'Search events', creating: 'Creating…',
    failed: 'Couldn’t confirm the draft was created. Check the calendar before trying again.',
  },
  pt: {
    heading: 'Novo post', tbt: 'Novo Throwback Thursday', tbtTitle: 'Throwback Thursday', create: 'Criar rascunho', close: 'Cancelar',
    name: 'Título do post', titlePlaceholder: 'Ex.: Anúncio do lineup do festival', date: 'Data de publicação', event: 'Evento', general: 'Geral · sem evento',
    format: 'Formato', category: 'Categoria', hint: 'Cria um rascunho. Podes adicionar a descrição e a arte a seguir.',
    upcoming: 'Próximos', past: 'Passados', search: 'Procurar eventos', creating: 'A criar…',
    failed: 'Não foi possível confirmar a criação do rascunho. Verifica o calendário antes de tentar novamente.',
  },
} as const;

export interface NewSocialEvent {
  id: string;
  title: string;
  date: string;
}

export function NewSocialPost({ date, tbt, events, today, eventId, onClose }: {
  date: string; tbt: boolean; events: readonly NewSocialEvent[]; today: string; eventId?: string | undefined; onClose: () => void;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    titleField.current?.focus();
  }, []);
  const dateLabel = new Intl.DateTimeFormat(language === 'pt' ? 'pt-PT' : 'en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
  const options = events.map(({ id, title, date: eventDate }) => ({ id, title, date: eventDate.slice(0, 10) }))
    .sort((a, b) => Number(b.date >= today) - Number(a.date >= today) ||
      (a.date >= today ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) || a.title.localeCompare(b.title));
  const label = 'block min-w-0 space-y-1 text-sm font-semibold text-ozora-cream/85';
  const field = 'tn-select block h-11 min-w-0 w-full px-3 text-left text-sm placeholder:text-ozora-cream/45';
  function close() {
    if (busy.current) return;
    dialog.current?.close();
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const formData = new FormData(event.currentTarget);
    busy.current = true;
    setPending(true);
    setFailed(false);
    startTransition(async () => {
      let id: string;
      try {
        id = await createSocialDraftAction(formData);
      } catch {
        busy.current = false;
        setPending(false);
        setFailed(true);
        return;
      }
      busy.current = false;
      setPending(false);
      if (dialog.current?.open) {
        close();
        router.refresh();
        router.push(`/social/${encodeURIComponent(id)}`, { scroll: false });
      }
    });
  }

  return (
    <dialog ref={dialog} aria-labelledby="new-social-post-title" aria-describedby="new-social-post-hint"
      onCancel={(event) => { event.preventDefault(); close(); }}
      className="m-auto max-h-[calc(100dvh_-_1rem)] w-[calc(100%_-_1rem)] max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-ozora-navy p-0 text-ozora-cream shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm sm:max-h-[calc(100dvh_-_3rem)]">
      <div className="flex items-start gap-3 border-b border-white/10 bg-ozora-turquoise/[0.06] px-4 py-4 sm:px-6 sm:py-5">
        <span className="hidden size-10 shrink-0 place-items-center rounded-xl bg-ozora-turquoise/15 text-ozora-turquoise min-[400px]:grid">
          {tbt ? <CalendarDays size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="new-social-post-title" className="font-display text-xl font-bold leading-tight sm:text-2xl">{tbt ? text.tbt : text.heading}</h2>
          <p id="new-social-post-hint" className="mt-1 text-sm text-ozora-cream/70">{text.hint}</p>
        </div>
        <button type="button" aria-label={text.close} disabled={pending} onClick={close} className={`grid size-11 shrink-0 place-items-center rounded-xl text-ozora-cream/75 hover:bg-white/10 disabled:opacity-60 ${socialFocus}`}><X size={18} aria-hidden="true" /></button>
      </div>
      <form method="post" onSubmit={submit}>
        <fieldset disabled={pending} className="min-w-0 space-y-4 px-4 py-4 sm:px-6 sm:py-5">
          {tbt ? (
            <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl border border-ozora-turquoise/20 bg-ozora-turquoise/[0.07] px-3 py-2.5 text-xs font-semibold">
              <input type="hidden" name="template" value="tbt" />
              <input type="hidden" name="scheduledOn" value={date} />
              <time dateTime={date} className="flex items-center gap-1.5"><CalendarDays size={15} className="shrink-0 text-ozora-turquoise" aria-hidden="true" /><span className="first-letter:uppercase">{dateLabel}</span></time>
              <span className="flex items-center gap-1.5 text-ozora-cream/75"><Globe2 size={15} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />{text.general}</span>
            </div>
          ) : null}
          <label className={label}>{text.name}<input ref={titleField} name="name" required defaultValue={tbt ? text.tbtTitle : ''} placeholder={text.titlePlaceholder} className={field} /></label>
          {!tbt ? (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <label className={label}>{text.date}
                <input name="scheduledOn" type="date" required defaultValue={date}
                  className={`${field} [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:size-4 [&::-webkit-calendar-picker-indicator]:cursor-pointer`} />
              </label>
              <label className={label}>{text.event}
                <SelectField name="partyId" ariaLabel={text.event} searchable searchPlaceholder={text.search}
                  defaultValue={eventId ?? generalSocialPartyId}
                  options={[{ value: generalSocialPartyId, label: text.general }, ...options.map((event) => ({
                    value: event.id, label: event.title, description: event.date,
                    group: event.date >= today ? text.upcoming : text.past,
                  }))]} />
              </label>
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {!tbt ? <label className={label}>{text.category}
              <SelectField name="type" defaultValue="custom" ariaLabel={text.category} options={postTypeOptions(language).filter(({ value }) => value !== 'tbt')} />
            </label> : null}
            <label className={label}>{text.format}
              <SelectField name="kind" defaultValue="feed" ariaLabel={text.format} options={postKindOptions(language)} />
            </label>
          </div>
          {failed ? <p role="alert" className="text-sm text-ozora-coral">{text.failed}</p> : null}
        </fieldset>
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-white/10 bg-ozora-navy px-4 py-3 sm:px-6">
          <button type="button" disabled={pending} onClick={close} className={`${socialAction} border-transparent text-ozora-cream/80 hover:bg-white/10`}>{text.close}</button>
          <SocialSubmit tone="primary" busy={pending} pendingLabel={text.creating}>{text.create}</SocialSubmit>
        </div>
      </form>
    </dialog>
  );
}
