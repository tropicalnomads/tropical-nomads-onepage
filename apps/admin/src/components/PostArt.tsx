'use client';

import { Download, FileImage, UploadCloud } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { startTransition, useEffect, useId, useRef, useState, useTransition } from 'react';
import type { SocialArtFormat, SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { uploadSocialArtworkAction } from '../social-actions';
import { prepareSocialArtwork } from '../social-artwork';
import { PendingLabel } from './AdminPending';
import { socialAction, socialField } from './SocialUI';

export interface BriefAsset {
  id: string;
  version: number;
  format: SocialArtFormat;
  contentType: string;
}

const fieldLabel = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';
const utilityButton = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;

const uploadCopy = {
  en: {
    preparing: 'Preparing preview…', uploading: 'Uploading artwork…', refreshing: 'Refreshing…', saved: 'Artwork saved to this draft.',
    retry: 'Retry upload', invalid: 'Choose a JPEG, PNG, WebP, HEIC/HEIF, or PDF for this slot.',
    invalidMotion: 'Choose a valid MP4 video for Motion.',
    unreadable: 'This image could not be opened. Export it again as JPEG or PNG and reselect it.',
    heic: 'This HEIC photo could not be converted. Export it as JPEG and try again.',
    'too-large': 'This file is too large. Export a smaller copy under 4 MB and try again.',
    denied: 'Upload access is unavailable. Sign in again or ask an admin to check your access.',
    changed: 'The draft changed during upload. Try again to save to the latest version.',
    failed: 'Upload could not be confirmed. Check the artwork versions before retrying.',
  },
  pt: {
    preparing: 'A preparar a pré-visualização…', uploading: 'A enviar a arte…', refreshing: 'A atualizar…', saved: 'Arte guardada neste rascunho.',
    retry: 'Tentar novamente', invalid: 'Escolhe um JPEG, PNG, WebP, HEIC/HEIF ou PDF para este tamanho.',
    invalidMotion: 'Escolhe um vídeo MP4 válido para Motion.',
    unreadable: 'Não foi possível abrir esta imagem. Exporta-a novamente como JPEG ou PNG e seleciona-a.',
    heic: 'Não foi possível converter esta foto HEIC. Exporta-a como JPEG e tenta novamente.',
    'too-large': 'O ficheiro é demasiado grande. Exporta uma cópia com menos de 4 MB e tenta novamente.',
    denied: 'Não tens acesso ao envio. Volta a iniciar sessão ou pede a um administrador para verificar o acesso.',
    changed: 'O rascunho foi alterado durante o envio. Tenta novamente para guardar na versão mais recente.',
    failed: 'Não foi possível confirmar o envio. Verifica as versões da arte antes de tentar novamente.',
  },
} as const;

export function artFormatOf(asset: { format?: string }): SocialArtFormat {
  return asset.format === 'story' || asset.format === 'motion' ? asset.format : 'post';
}

export function latestArt(assets: readonly BriefAsset[], format: SocialArtFormat): BriefAsset | undefined {
  return assets.filter((asset) => asset.format === format).sort((left, right) => right.version - left.version)[0];
}

export function publishArt(assets: readonly BriefAsset[], post: SocialPost, format: SocialArtFormat): BriefAsset | undefined {
  const approvedId = format === 'post' ? post.approvedAssetId : format === 'story' ? post.approvedStoryAssetId : post.approvedMotionAssetId;
  return assets.find((asset) => asset.id === approvedId) ?? latestArt(assets, format);
}

export function artHref(assetId: string, downloadName?: string): string {
  const path = `/social/art/${encodeURIComponent(assetId)}`;
  return downloadName ? `${path}?download=1&name=${encodeURIComponent(downloadName)}` : path;
}

function previewFrame(format: SocialArtFormat, size: 'card' | 'thumb'): string {
  if (size === 'thumb') {
    return format === 'story' || format === 'motion'
      ? 'aspect-[9/16] h-28 overflow-hidden rounded-xl border border-white/10 bg-black/40'
      : 'aspect-[4/5] h-28 overflow-hidden rounded-xl border border-white/10 bg-black/40';
  }
  return format === 'story' || format === 'motion'
    ? 'mx-auto aspect-[9/16] w-full max-w-[14rem] overflow-hidden rounded-2xl border border-white/10 bg-black/40'
    : 'aspect-[4/5] w-full overflow-hidden rounded-2xl border border-white/10 bg-black/40';
}

export function ArtPreview({
  asset,
  alt,
  format,
  size = 'card',
}: {
  asset: BriefAsset;
  alt: string;
  format: SocialArtFormat;
  size?: 'card' | 'thumb';
}) {
  const src = artHref(asset.id);
  const frame = previewFrame(format, size);
  if (asset.contentType.startsWith('video/')) {
    return <video src={src} controls playsInline className={`${frame} object-contain`} />;
  }
  if (asset.contentType === 'application/pdf') {
    return <p className="rounded-2xl border border-dashed border-white/15 p-4 text-sm text-ozora-cream/70">PDF · v{asset.version}</p>;
  }
  return <img src={src} alt={alt} className={`${frame} object-contain`} />;
}

function LocalArtPreview({
  src,
  contentType,
  alt,
  format,
}: {
  src: string;
  contentType: string;
  alt: string;
  format: SocialArtFormat;
}) {
  const frame = previewFrame(format, 'card');
  if (contentType.startsWith('video/')) {
    return <video src={src} controls playsInline className={`${frame} object-contain`} />;
  }
  if (contentType === 'application/pdf') {
    return <p className="rounded-2xl border border-dashed border-white/15 p-4 text-sm text-ozora-cream/70">PDF · {alt}</p>;
  }
  return <img src={src} alt={alt} className={`${frame} object-contain`} />;
}

export function ArtDownload({ asset, name, label }: { asset: BriefAsset; name: string; label: string }) {
  return (
    <a href={artHref(asset.id, name)} className={utilityButton} download>
      <Download size={16} aria-hidden="true" />{label}
    </a>
  );
}

export function ArtUploadCard({
  post,
  format,
  title,
  hint,
  accept,
  uploadLabel,
  current,
}: {
  post: SocialPost;
  format: SocialArtFormat;
  title: string;
  hint: string;
  accept: string;
  uploadLabel: string;
  current?: BriefAsset;
}) {
  const { language } = useLanguage();
  const text = uploadCopy[language];
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [selected, setSelected] = useState<{ file: File; src: string }>();
  const [preparing, setPreparing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [status, setStatus] = useState<keyof typeof uploadCopy.en>();
  const [previousAsset, setPreviousAsset] = useState<string>();
  const busy = preparing || uploading || refreshing;
  const locked = useRef(false);
  const error = status && status !== 'saved' ? (status === 'invalid' && format === 'motion' ? text.invalidMotion : text[status]) : undefined;
  const selectionVersion = useRef(0);

  useEffect(() => () => { if (selected) URL.revokeObjectURL(selected.src); }, [selected]);
  useEffect(() => () => { selectionVersion.current += 1; }, []);

  async function selectFile(file: File) {
    if (locked.current || refreshing) return;
    locked.current = true;
    const version = ++selectionVersion.current;
    setStatus(undefined);
    setSelected(undefined);
    setPreparing(true);
    try {
      const result = await prepareSocialArtwork(file, format);
      if (version !== selectionVersion.current) return;
      if ('error' in result) setStatus(result.error);
      else setSelected({ file: result.file, src: URL.createObjectURL(result.file) });
    } catch {
      if (version === selectionVersion.current) setStatus('unreadable');
    } finally {
      if (version === selectionVersion.current) {
        locked.current = false;
        setPreparing(false);
      }
    }
  }

  return (
    <form method="post" onSubmit={(event) => {
      event.preventDefault();
      if (!selected || locked.current || refreshing || status === 'saved') return;
      const body = new FormData();
      body.set('art', selected.file);
      locked.current = true;
      setUploading(true);
      startTransition(async () => {
        let result: Awaited<ReturnType<typeof uploadSocialArtworkAction>>;
        try {
          result = await uploadSocialArtworkAction(post.id, format, body);
        } catch {
          result = 'failed';
        }
        locked.current = false;
        setUploading(false);
        setStatus(result);
        if (result === 'saved') {
          setPreviousAsset(current?.id);
          if (inputRef.current) inputRef.current.value = '';
          startRefresh(() => router.refresh());
        }
      });
    }} className="min-w-0 rounded-2xl border border-dashed border-ozora-turquoise/35 bg-ozora-turquoise/5 p-3 sm:p-4">
      <label htmlFor={id} className={fieldLabel}>
        <span className="flex items-center gap-2"><FileImage size={16} className="text-ozora-turquoise" aria-hidden="true" />{title}</span>
      </label>
      <p id={`${id}-hint`} className="mb-2 mt-1 text-xs text-ozora-cream/70">{hint}</p>
      <input ref={inputRef} id={id} type="file" accept={accept} disabled={busy} aria-describedby={`${id}-hint`}
        className={`${socialField} block min-h-11 w-full min-w-0 overflow-hidden text-base file:mr-2 file:cursor-pointer file:rounded-md file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-ozora-cream`}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void selectFile(file);
          event.currentTarget.value = '';
        }} />
      {selected && (status !== 'saved' || current?.id === previousAsset) ? (
        <div className="mt-3">
          <p className="mb-2 text-sm text-ozora-cream [overflow-wrap:anywhere]">{selected.file.name}</p>
          <LocalArtPreview src={selected.src} contentType={selected.file.type} alt={selected.file.name} format={format} />
        </div>
      ) : current ? (
        <div className="mt-3">
          <ArtPreview asset={current} alt={title} format={format} />
        </div>
      ) : null}
      <button type="submit" disabled={!selected || busy || status === 'saved'} className={`${socialAction} mt-3 w-full border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream sm:w-auto`}>
        <UploadCloud size={16} className="shrink-0" aria-hidden="true" />
        <PendingLabel pending={busy} label={preparing ? text.preparing : refreshing ? text.refreshing : text.uploading}>{selected && error ? text.retry : uploadLabel}</PendingLabel>
      </button>
      <p role="status" className="mt-2 text-sm text-ozora-turquoise empty:sr-only">{status === 'saved' ? text.saved : ''}</p>
      {error && !busy ? <p role="alert" className="mt-2 text-sm text-ozora-coral">{error}</p> : null}
    </form>
  );
}
