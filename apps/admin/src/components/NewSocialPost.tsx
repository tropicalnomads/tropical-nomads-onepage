'use client';

import { CalendarDays, ChevronDown, Globe2, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef } from 'react';
import { generalSocialPartyId, socialPostMedia } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { createSocialDraftAction } from '../social-actions';
import { postKindOptions, postMediumLabel, SocialSubmit, socialAction, socialFocus } from './SocialUI';

const copy = {
  en: {
    heading: 'New post', tbt: 'New Throwback Thursday', tbtTitle: 'Throwback Thursday', create: 'Create draft', close: 'Cancel',
    name: 'Post title', titlePlaceholder: 'e.g. Festival lineup announcement', date: 'Publish date', event: 'Event', general: 'General · no event',
    format: 'Format', medium: 'Medium', settings: 'Format options', hint: 'Start a draft. You can add the caption and artwork next.',
    upcoming: 'Upcoming', past: 'Past', search: 'Search events', failed: 'Couldn’t create the draft. Try again.',
  },
  pt: {
    heading: 'Novo post', tbt: 'Novo Throwback Thursday', tbtTitle: 'Throwback Thursday', create: 'Criar rascunho', close: 'Cancelar',
    name: 'Título do post', titlePlaceholder: 'Ex.: Anúncio do lineup do festival', date: 'Data de publicação', event: 'Evento', general: 'Geral · sem evento',
    format: 'Formato', medium: 'Meio', settings: 'Opções de formato', hint: 'Cria um rascunho. Podes adicionar a legenda e a arte a seguir.',
    upcoming: 'Próximos', past: 'Passados', search: 'Procurar eventos', failed: 'Não foi possível criar o rascunho. Tenta novamente.',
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
    dialog.current?.close();
    onClose();
  }

  const [failed, submit] = useActionState(async (_failed: boolean, formData: FormData) => {
    let id: string;
    try {
      id = await createSocialDraftAction(formData);
    } catch {
      return true;
    }
    if (dialog.current?.open) {
      close();
      router.push(`/social/${encodeURIComponent(id)}`, { scroll: false });
    }
    return false;
  }, false);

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
        <button type="button" aria-label={text.close} onClick={close} className={`grid size-11 shrink-0 place-items-center rounded-xl text-ozora-cream/75 hover:bg-white/10 ${socialFocus}`}><X size={18} aria-hidden="true" /></button>
      </div>
      <form action={submit}>
        <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-5">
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
          <details open className="group rounded-xl border border-white/10">
            <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ozora-cream/80 hover:bg-white/5 [&::-webkit-details-marker]:hidden ${socialFocus}`}>
              <SlidersHorizontal size={15} aria-hidden="true" />{text.settings}
              <ChevronDown size={16} className="ml-auto shrink-0 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="grid grid-cols-2 gap-3 border-t border-white/10 p-3">
              <label className={label}>{text.format}
                <SelectField name="kind" defaultValue="feed" ariaLabel={text.format} options={postKindOptions(language)} />
              </label>
              <label className={label}>{text.medium}
                <SelectField name="medium" defaultValue="static" ariaLabel={text.medium} options={socialPostMedia.map((medium) => ({ value: medium, label: postMediumLabel(medium, language) }))} />
              </label>
            </div>
          </details>
          {failed ? <p role="alert" className="text-sm text-ozora-coral">{text.failed}</p> : null}
        </div>
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-white/10 bg-ozora-navy px-4 py-3 sm:px-6">
          <button type="button" onClick={close} className={`${socialAction} border-transparent text-ozora-cream/80 hover:bg-white/10`}>{text.close}</button>
          <SocialSubmit tone="primary">{text.create}</SocialSubmit>
        </div>
      </form>
    </dialog>
  );
}
