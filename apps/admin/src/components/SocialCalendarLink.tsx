'use client';

import { CalendarDays, Copy, RefreshCw } from 'lucide-react';
import { useRef, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { PendingIcon } from './AdminPending';
import { SocialForm, SocialFormNotice, SocialSubmit, socialAction, socialField } from './SocialUI';

const copy = {
  en: {
    title: 'Google Calendar',
    hint: 'Add this link in Google Calendar with Other calendars → From URL. Google refreshes it automatically.',
    copy: 'Copy calendar link',
    copied: 'Copied', copying: 'Copying…', copyFailed: 'Couldn’t copy automatically. Copy the selected link.',
    reset: 'Reset calendar link', resetting: 'Resetting…', resetDone: 'Calendar link reset.',
  },
  pt: {
    title: 'Google Calendar',
    hint: 'Adiciona este link no Google Calendar em Outros calendários → A partir do URL. O Google atualiza-o automaticamente.',
    copy: 'Copiar link do calendário',
    copied: 'Copiado', copying: 'A copiar…', copyFailed: 'Não foi possível copiar automaticamente. Copia o link selecionado.',
    reset: 'Repor link do calendário', resetting: 'A repor…', resetDone: 'Link do calendário reposto.',
  },
} as const;

export function SocialCalendarLink({ url }: { url: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [status, setStatus] = useState<{ url: string; outcome: 'copied' | 'copyFailed' }>();
  const [copying, setCopying] = useState(false);
  const busy = useRef(false);
  const linkField = useRef<HTMLInputElement>(null);

  async function copyLink() {
    if (busy.current) return;
    busy.current = true;
    setCopying(true);
    setStatus(undefined);
    try {
      await navigator.clipboard.writeText(url);
      setStatus({ url, outcome: 'copied' });
    } catch {
      linkField.current?.focus();
      linkField.current?.select();
      setStatus({ url, outcome: 'copyFailed' });
    } finally {
      busy.current = false;
      setCopying(false);
    }
  }

  const outcome = status?.url === url ? status.outcome : undefined;
  return (
    <section className="mt-4 space-y-3 border-t border-white/10 pt-4">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold text-ozora-cream"><CalendarDays size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.title}</h3>
        <p className="mt-1 text-sm text-ozora-cream/70">{text.hint}</p>
      </div>
      <input ref={linkField} readOnly value={url} aria-label={text.title} className={socialField} />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={copying} onClick={() => void copyLink()} className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
          <PendingIcon pending={copying} label={text.copying}><Copy size={16} aria-hidden="true" /></PendingIcon>{outcome === 'copied' ? text.copied : text.copy}
        </button>
        <SocialForm>
          <input type="hidden" name="intent" value="rotate-calendar" />
          <SocialSubmit pendingLabel={text.resetting} icon={<RefreshCw size={16} aria-hidden="true" />}>{text.reset}</SocialSubmit>
          <SocialFormNotice saved={text.resetDone} />
        </SocialForm>
      </div>
      <p role="status" className="sr-only">{outcome === 'copied' ? text.copied : ''}</p>
      {outcome === 'copyFailed' ? <p role="alert" className="text-sm text-ozora-coral">{text.copyFailed}</p> : null}
    </section>
  );
}
