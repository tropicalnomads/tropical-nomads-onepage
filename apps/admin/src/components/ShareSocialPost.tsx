'use client';

import { Copy, Share2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { handOffPostLink, socialPostLink } from '../social-post-share';
import { socialAction, socialField } from './SocialUI';

const copy = {
  en: {
    share: 'Share post link', sharing: 'Opening share menu…', copy: 'Copy link', link: 'Private post link',
    help: 'This link only opens for signed-in admins and teammates who already have access to the post.',
    opened: 'Link handed off to your device.', cancelled: 'Sharing cancelled.',
    blocked: 'Couldn’t open the share menu. You can copy the link instead.',
    copied: 'Link copied.', copyFailed: 'Couldn’t copy automatically. Select and copy the link below.',
  },
  pt: {
    share: 'Compartilhar link do post', sharing: 'Abrindo menu de compartilhamento…', copy: 'Copiar link', link: 'Link privado do post',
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
  const [status, setStatus] = useState<'sharing' | 'opened' | 'cancelled' | 'blocked' | 'copied' | 'copyFailed'>();
  const [fallbackLink, setFallbackLink] = useState<string>();

  async function share() {
    const url = socialPostLink(window.location.origin, postId);
    setFallbackLink(undefined);
    if (typeof navigator.share !== 'function') {
      await copyLink(url);
      return;
    }

    setStatus('sharing');
    const result = await handOffPostLink(navigator.share.bind(navigator), url);
    if (result === 'blocked') setFallbackLink(url);
    setStatus(result);
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setFallbackLink(undefined);
      setStatus('copied');
    } catch {
      setFallbackLink(url);
      setStatus('copyFailed');
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <button type="button" className={`${primary} w-full sm:w-auto`} disabled={status === 'sharing'} aria-describedby={helpId} onClick={() => void share()}>
        <Share2 size={17} className="shrink-0" aria-hidden="true" />{status === 'sharing' ? text.sharing : text.share}
      </button>
      <p id={helpId} className="text-sm text-ozora-cream/75">{text.help}</p>
      <p role="status" className="text-sm text-ozora-turquoise" hidden={!status || status === 'sharing'}>
        {status && status !== 'sharing' ? text[status] : null}
      </p>
      {status === 'blocked' && fallbackLink ? (
        <button type="button" className={`${secondary} w-full sm:w-auto`} onClick={() => void copyLink(fallbackLink)}>
          <Copy size={16} className="shrink-0" aria-hidden="true" />{text.copy}
        </button>
      ) : null}
      {fallbackLink ? (
        <input readOnly value={fallbackLink} aria-label={text.link} onFocus={(event) => event.currentTarget.select()}
          className={`${socialField} block w-full min-w-0 text-base`} />
      ) : null}
    </div>
  );
}
