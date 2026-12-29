'use client';

import { Copy, Share2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { handOffPostLink, socialPostLink } from '../social-post-share';
import { PendingLabel } from './AdminPending';
import { socialAction, socialField } from './SocialUI';

const copy = {
  en: {
    share: 'Share post link', sharing: 'Sharing…', copying: 'Copying…', copy: 'Copy link', link: 'Private post link',
    help: 'This link only opens for signed-in admins and teammates who already have access to the post.',
    opened: 'Link handed off to your device.', cancelled: 'Sharing cancelled.',
    blocked: 'Couldn’t open the share menu. You can copy the link instead.',
    copied: 'Link copied.', copyFailed: 'Couldn’t copy automatically. Select and copy the link below.',
  },
  pt: {
    share: 'Compartilhar link do post', sharing: 'Compartilhando…', copying: 'Copiando…', copy: 'Copiar link', link: 'Link privado do post',
    help: 'O link só abre para administradores e membros da equipe que já têm acesso ao post e estão com a sessão iniciada.',
    opened: 'Link encaminhado ao dispositivo.', cancelled: 'Compartilhamento cancelado.',
    blocked: 'Não foi possível abrir o menu de compartilhamento. Você pode copiar o link.',
    copied: 'Link copiado.', copyFailed: 'Não foi possível copiar automaticamente. Selecione e copie o link abaixo.',
  },
} as const;

const secondary = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;
const primary = `${socialAction} border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream`;

export function ShareSocialPost({ postId }: { postId: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const helpId = useId();
  const [status, setStatus] = useState<'opened' | 'cancelled' | 'blocked' | 'copied' | 'copyFailed'>();
  const [pending, setPending] = useState<'share' | 'shareCopy' | 'copy'>();
  const busy = useRef(false);
  const [fallbackLink, setFallbackLink] = useState<string>();

  async function share() {
    if (busy.current) return;
    const url = socialPostLink(window.location.origin, postId);
    if (typeof navigator.share !== 'function') return copyLink(url, 'shareCopy');
    busy.current = true;
    setPending('share');
    setStatus(undefined);
    try {
      const result = await handOffPostLink(navigator.share.bind(navigator), url);
      setFallbackLink(result === 'blocked' ? url : undefined);
      setStatus(result);
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }

  async function copyLink(url: string, trigger: 'shareCopy' | 'copy' = 'copy') {
    if (busy.current) return;
    busy.current = true;
    setPending(trigger);
    try {
      await navigator.clipboard.writeText(url);
      setFallbackLink(undefined);
      setStatus('copied');
    } catch {
      setFallbackLink(url);
      setStatus('copyFailed');
    } finally {
      busy.current = false;
      setPending(undefined);
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <button type="button" className={`${primary} w-full sm:w-auto`} disabled={Boolean(pending)} aria-describedby={helpId} onClick={() => void share()}>
        <Share2 size={17} className="shrink-0" aria-hidden="true" />
        <PendingLabel pending={pending === 'share' || pending === 'shareCopy'} label={pending === 'shareCopy' ? text.copying : text.sharing}>{text.share}</PendingLabel>
      </button>
      <p id={helpId} className="text-sm text-ozora-cream/75">{text.help}</p>
      <p role="status" className={`empty:sr-only text-sm ${status === 'blocked' || status === 'copyFailed' ? 'text-ozora-coral' : 'text-ozora-turquoise'}`}>
        {!pending && status ? text[status] : null}
      </p>
      {status === 'blocked' && fallbackLink ? (
        <button type="button" className={`${secondary} w-full sm:w-auto`} disabled={Boolean(pending)} onClick={() => void copyLink(fallbackLink)}>
          <Copy size={16} className="shrink-0" aria-hidden="true" /><PendingLabel pending={pending === 'copy'} label={text.copying}>{text.copy}</PendingLabel>
        </button>
      ) : null}
      {fallbackLink ? (
        <input readOnly value={fallbackLink} aria-label={text.link} onFocus={(event) => event.currentTarget.select()}
          className={`${socialField} block w-full min-w-0 text-base`} />
      ) : null}
    </div>
  );
}
