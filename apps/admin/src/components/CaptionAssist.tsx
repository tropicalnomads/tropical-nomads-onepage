'use client';

import { ChevronDown, Sparkles } from 'lucide-react';
import { startTransition, useRef, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { aiModelLabel } from '../ai-model';
import { regenerateCaptionAction } from '../social-actions';
import { PendingLabel } from './AdminPending';
import { socialAction, socialField, socialFocus, useSocialFormPending } from './SocialUI';

const copy = {
  en: {
    title: 'Regenerate with AI',
    hint: 'Tell Grok what to change, or leave it blank to rewrite in the house style.',
    model: 'Model',
    placeholder: 'Make it shorter, add more energy, mention the terrace…',
    generate: 'Generate description',
    working: 'Generating…',
    applied: 'Description updated. Save the post to keep it.',
    outdated: 'The description changed while generating. Your edits were kept.',
    failed: 'Couldn’t generate a description. Try again.',
    unconfigured: 'Description rewrite is unavailable until the AI key is set.',
    shorter: 'Shorter',
    energy: 'More energy',
    house: 'House style',
  },
  pt: {
    title: 'Regenerar com IA',
    hint: 'Diz ao Grok o que mudar, ou deixa em branco para reescrever no estilo da casa.',
    model: 'Modelo',
    placeholder: 'Torna mais curta, dá mais energia, menciona o terraço…',
    generate: 'Gerar descrição',
    working: 'A gerar…',
    applied: 'Descrição atualizada. Guarda o post para a manter.',
    outdated: 'A descrição mudou durante a geração. As tuas alterações foram mantidas.',
    failed: 'Não foi possível gerar a descrição. Tenta novamente.',
    unconfigured: 'A reescrita da descrição fica indisponível até a chave de IA estar definida.',
    shorter: 'Mais curta',
    energy: 'Mais energia',
    house: 'Estilo da casa',
  },
} as const;

export function CaptionAssist({ postId, caption, language, eventTitle, artistBio, onCaption }: {
  postId: string;
  caption: string;
  language: 'en' | 'pt';
  eventTitle?: string;
  artistBio?: string;
  onCaption: (caption: string, original: string) => boolean;
}) {
  const { language: ui } = useLanguage();
  const text = copy[ui];
  const [instruction, setInstruction] = useState('');
  const [state, setState] = useState<'idle' | 'applied' | 'outdated' | 'failed' | 'unconfigured'>('idle');
  const [pending, setPending] = useState<string>();
  const busy = useRef(false);
  const saving = useSocialFormPending();

  function generate(chip?: string) {
    if (busy.current || saving) return;
    busy.current = true;
    setPending(chip ?? '');
    setState('idle');
    if (chip !== undefined) setInstruction(chip);
    startTransition(async () => {
      try {
        const result = await regenerateCaptionAction({
          id: postId,
          caption,
          instruction: chip ?? instruction,
          language,
          ...(eventTitle ? { eventTitle } : {}),
          ...(artistBio ? { artistBio } : {}),
        });
        setState(result.ok ? (onCaption(result.caption, caption) ? 'applied' : 'outdated') : result.error);
      } catch {
        setState('failed');
      } finally {
        busy.current = false;
        setPending(undefined);
      }
    });
  }

  return (
    <details className="group rounded-xl border border-ozora-turquoise/25 bg-ozora-turquoise/5">
      <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 hover:bg-white/5 [&::-webkit-details-marker]:hidden ${socialFocus}`}>
        <Sparkles size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-sm font-bold text-ozora-cream">{text.title}</span>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs text-ozora-cream/75" aria-label={`${text.model} ${aiModelLabel}`}>{aiModelLabel}</span>
        <ChevronDown size={16} className="shrink-0 text-ozora-cream group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 border-t border-ozora-turquoise/15 p-3 sm:p-4">
        <p className="text-sm text-ozora-cream/70">{text.hint}</p>
        <textarea
          aria-label={text.title}
          value={instruction}
          readOnly={pending !== undefined}
          onChange={(event) => { setInstruction(event.target.value); setState('idle'); }}
          placeholder={text.placeholder}
          rows={2}
          className={`${socialField} resize-y py-3 leading-relaxed`}
        />
        <div className="flex flex-wrap gap-2">
          {[text.shorter, text.energy, text.house].map((chip) => (
            <button key={chip} type="button" onClick={() => generate(chip)} disabled={saving || pending !== undefined}
              className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
              <PendingLabel pending={pending === chip} label={text.working}>{chip}</PendingLabel>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => generate()} disabled={saving || pending !== undefined}
          className={`${socialAction} border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream ${socialFocus}`}>
          <Sparkles size={16} aria-hidden="true" /><PendingLabel pending={pending === ''} label={text.working}>{text.generate}</PendingLabel>
        </button>
        <p role="status" className="text-sm text-ozora-turquoise empty:sr-only">{state === 'applied' ? text.applied : state === 'outdated' ? text.outdated : ''}</p>
        {state === 'failed' || state === 'unconfigured' ? <p role="alert" className="text-sm text-ozora-coral">{state === 'unconfigured' ? text.unconfigured : text.failed}</p> : null}
      </div>
    </details>
  );
}
