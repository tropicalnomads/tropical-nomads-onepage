'use client';

import { CalendarDays, Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { socialFormAction } from '../social-actions';
import { SocialSubmit, socialAction, socialField } from './SocialUI';

const copy = {
  en: {
    title: 'Google Calendar',
    hint: 'Add this link in Google Calendar with Other calendars → From URL. Google refreshes it automatically.',
    copy: 'Copy calendar link',
    copied: 'Copied',
    reset: 'Reset calendar link',
  },
  pt: {
    title: 'Google Calendar',
    hint: 'Adiciona este link no Google Calendar em Outros calendários → A partir do URL. O Google atualiza-o automaticamente.',
    copy: 'Copiar link do calendário',
    copied: 'Copiado',
    reset: 'Repor link do calendário',
  },
} as const;

export function SocialCalendarLink({ url }: { url: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="mt-4 space-y-3 border-t border-white/10 pt-4">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold text-ozora-cream"><CalendarDays size={16} className="text-ozora-turquoise" aria-hidden="true" />{text.title}</h3>
        <p className="mt-1 text-sm text-ozora-cream/70">{text.hint}</p>
      </div>
      <input readOnly value={url} aria-label={text.title} className={socialField} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { void copyLink(); }} className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
          <Copy size={16} aria-hidden="true" />{copied ? text.copied : text.copy}
        </button>
        <form action={socialFormAction}>
          <input type="hidden" name="intent" value="rotate-calendar" />
          <input type="hidden" name="returnTo" value="/social" />
          <SocialSubmit><RefreshCw size={16} aria-hidden="true" />{text.reset}</SocialSubmit>
        </form>
      </div>
    </section>
  );
}
