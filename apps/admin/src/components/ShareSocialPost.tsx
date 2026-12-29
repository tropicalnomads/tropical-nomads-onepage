'use client';

import { Copy, LoaderCircle, Share2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { handOffPost, postShareData, readShareArtwork } from '../social-post-share';
import { ArtDownload, artHref, type BriefAsset } from './PostArt';
import { socialAction } from './SocialUI';

const copy = {
  en: {
    share: 'Share post', title: 'Share saved content', help: 'Share the saved description and artwork. This does not publish the post.',
    open: 'Open share menu', preparing: 'Preparing artwork…', sharing: 'Opening share menu…',
    ready: 'Artwork is ready to share.', preparedWithText: 'Artwork and description are ready to share.',
    unavailable: 'Native sharing is unavailable in this browser. Use the options below.',
    fileUnavailable: 'Couldn’t prepare the artwork for sharing. You can still try downloading it.',
    fileUnsupported: 'This browser can’t include the artwork in the share menu. Download it separately.',
    noArtwork: 'No artwork is saved yet. You can share the description on its own.',
    empty: 'Save a description or add artwork before sharing.',
    opened: 'Passed to your device’s share menu.', cancelled: 'Sharing cancelled.',
    blocked: 'Couldn’t open the share menu. Try again, or use the options below.',
    download: 'Download artwork', copy: 'Copy description', copied: 'Description copied.',
    copyFailed: 'Couldn’t copy automatically. Select and copy the description below.',
    description: 'Saved description',
  },
  pt: {
    share: 'Compartilhar post', title: 'Compartilhar conteúdo salvo', help: 'Compartilhe a descrição salva e a arte. Isso não publica o post.',
    open: 'Abrir menu de compartilhamento', preparing: 'Preparando a arte…', sharing: 'Abrindo o menu de compartilhamento…',
    ready: 'A arte está pronta para compartilhar.', preparedWithText: 'A arte e a descrição estão prontas para compartilhar.',
    unavailable: 'O compartilhamento nativo não está disponível neste navegador. Use as opções abaixo.',
    fileUnavailable: 'Não foi possível preparar a arte. Você ainda pode tentar baixá-la.',
    fileUnsupported: 'Este navegador não pode incluir a arte no menu de compartilhamento. Baixe-a separadamente.',
    noArtwork: 'Ainda não há arte salva. Você pode compartilhar apenas a descrição.',
    empty: 'Salve uma descrição ou adicione arte antes de compartilhar.',
    opened: 'Conteúdo encaminhado ao menu de compartilhamento do dispositivo.', cancelled: 'Compartilhamento cancelado.',
    blocked: 'Não foi possível abrir o menu de compartilhamento. Tente novamente ou use as opções abaixo.',
    download: 'Baixar arte', copy: 'Copiar descrição', copied: 'Descrição copiada.',
    copyFailed: 'Não foi possível copiar automaticamente. Selecione e copie a descrição abaixo.',
    description: 'Descrição salva',
  },
} as const;

const secondary = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;
const primary = `${socialAction} border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream`;

export function ShareSocialPost({ caption, artwork }: { caption: string; artwork: BriefAsset | undefined }) {
  const [open, setOpen] = useState(false);
  const { language } = useLanguage();
  const text = copy[language];
  const panelId = useId();
  return (
    <div className="min-w-0 space-y-3">
      <button type="button" className={`${primary} w-full sm:w-auto`} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <Share2 size={17} className="shrink-0" aria-hidden="true" />{text.share}
      </button>
      <div id={panelId} hidden={!open}>
        {open ? <SharePanel caption={caption} artwork={artwork} text={text} headingId={`${panelId}-heading`} /> : null}
      </div>
    </div>
  );
}

function SharePanel({ caption, artwork, text, headingId }: {
  caption: string;
  artwork: BriefAsset | undefined;
  text: typeof copy.en | typeof copy.pt;
  headingId: string;
}) {
  const nativeShare = typeof navigator.share === 'function';
  const canShare = typeof navigator.canShare === 'function' ? navigator.canShare.bind(navigator) : undefined;
  const assetId = artwork?.id;
  const assetType = artwork?.contentType;
  const canPrepareFile = nativeShare && Boolean(canShare) && assetId !== undefined;
  const [file, setFile] = useState<File>();
  const [fileFailed, setFileFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [outcome, setOutcome] = useState<Awaited<ReturnType<typeof handOffPost>>>();
  const [copied, setCopied] = useState<'copied' | 'copyFailed'>();
  const preparing = canPrepareFile && !file && !fileFailed;
  const hasCaption = Boolean(caption.trim());
  const data = nativeShare ? postShareData(caption, file, canShare) : undefined;

  useEffect(() => {
    if (!canPrepareFile || !assetId || !assetType) return;
    const request = new AbortController();
    const timeout = window.setTimeout(() => {
      request.abort();
      setFileFailed(true);
    }, 20_000);
    void fetch(artHref(assetId, 'social-artwork'), {
      cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: request.signal,
    }).then((response) => readShareArtwork(response, assetType)).then((result) => {
      if (!request.signal.aborted) setFile(result);
    }).catch(() => {
      if (!request.signal.aborted) setFileFailed(true);
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [assetId, assetType, canPrepareFile]);

  async function share() {
    if (!data || preparing || sharing) return;
    setOutcome(undefined);
    setSharing(true);
    setOutcome(await handOffPost(navigator.share.bind(navigator), data));
    setSharing(false);
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied('copied');
    } catch {
      setCopied('copyFailed');
    }
  }

  let detail: string;
  if (!hasCaption && !artwork) detail = text.empty;
  else if (!nativeShare) detail = text.unavailable;
  else if (preparing) detail = text.preparing;
  else if (fileFailed) detail = text.fileUnavailable;
  else if (data?.files) detail = hasCaption ? text.preparedWithText : text.ready;
  else if (artwork) detail = text.fileUnsupported;
  else detail = text.noArtwork;

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3 rounded-2xl border border-ozora-turquoise/30 bg-ozora-turquoise/5 p-3 sm:p-4">
      <div className="space-y-1">
        <h3 id={headingId} className="font-bold text-ozora-cream">{text.title}</h3>
        <p className="text-sm text-ozora-cream/75">{text.help}</p>
        <p role="status" className="text-sm text-ozora-turquoise">{detail}</p>
      </div>
      {nativeShare && (preparing || data) ? (
        <button type="button" disabled={preparing || sharing} onClick={() => void share()} className={`${primary} w-full sm:w-auto`}>
          {preparing || sharing ? <LoaderCircle size={16} className="shrink-0 motion-safe:animate-spin" aria-hidden="true" /> : <Share2 size={16} className="shrink-0" aria-hidden="true" />}
          {sharing ? text.sharing : preparing ? text.preparing : text.open}
        </button>
      ) : null}
      {outcome ? <p role={outcome === 'blocked' ? 'alert' : 'status'} className={`text-sm ${outcome === 'blocked' ? 'text-ozora-coral' : 'text-ozora-cream/80'}`}>{text[outcome]}</p> : null}
      {hasCaption || artwork ? (
        <div className="flex flex-wrap gap-2">
          {hasCaption ? <button type="button" className={secondary} onClick={() => void copyCaption()}><Copy size={16} className="shrink-0" aria-hidden="true" />{text.copy}</button> : null}
          {artwork ? <ArtDownload asset={artwork} name="social-artwork" label={text.download} /> : null}
        </div>
      ) : null}
      {copied ? <p role={copied === 'copyFailed' ? 'alert' : 'status'} className="text-sm text-ozora-cream/80">{text[copied]}</p> : null}
      {copied === 'copyFailed' ? (
        <textarea readOnly value={caption} aria-label={text.description} onFocus={(event) => event.currentTarget.select()}
          className="block w-full min-w-0 rounded-xl border border-white/15 bg-ozora-navy p-2 text-base text-ozora-cream" rows={3} />
      ) : null}
    </section>
  );
}
