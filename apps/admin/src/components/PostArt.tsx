'use client';

import { Download, FileImage, UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SocialArtFormat, SocialPost } from 'tropical-nomads-shared';
import { socialFormAction } from '../social-actions';
import { briefTabPath } from './PostBriefTabs';
import { SocialSubmit, socialAction, socialField } from './SocialUI';

export interface BriefAsset {
  id: string;
  version: number;
  format: SocialArtFormat;
  contentType: string;
}

const fieldLabel = 'block min-w-0 space-y-1.5 text-sm font-semibold text-ozora-cream/85';
const utilityButton = `${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`;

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
  const formRef = useRef<HTMLFormElement>(null);
  const [preview, setPreview] = useState<{ src: string; contentType: string; name: string }>();

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.src);
  }, [preview]);

  return (
    <form ref={formRef} action={socialFormAction} className="rounded-2xl border border-dashed border-ozora-turquoise/35 bg-ozora-turquoise/5 p-3 sm:p-4">
      <input type="hidden" name="intent" value="upload" />
      <input type="hidden" name="id" value={post.id} />
      <input type="hidden" name="returnTo" value={briefTabPath(post.id, 'artwork')} />
      <input type="hidden" name="format" value={format} />
      <label className={fieldLabel}>
        <span className="flex items-center gap-2"><FileImage size={16} className="text-ozora-turquoise" aria-hidden="true" />{title}</span>
        <span className="block text-xs font-normal text-ozora-cream/70">{hint}</span>
        <input
          type="file"
          name="art"
          required
          accept={accept}
          className={`${socialField} file:mr-2 file:cursor-pointer file:rounded-md file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-ozora-cream`}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (!file) {
              setPreview(undefined);
              return;
            }
            setPreview((previous) => {
              if (previous) URL.revokeObjectURL(previous.src);
              return { src: URL.createObjectURL(file), contentType: file.type, name: file.name };
            });
            formRef.current?.requestSubmit();
          }}
        />
      </label>
      {preview ? (
        <div className="mt-3">
          <LocalArtPreview src={preview.src} contentType={preview.contentType} alt={preview.name} format={format} />
        </div>
      ) : current ? (
        <div className="mt-3">
          <ArtPreview asset={current} alt={title} format={format} />
        </div>
      ) : null}
      <SocialSubmit tone="turquoise" className="mt-3 w-full sm:w-auto"><UploadCloud size={16} aria-hidden="true" />{uploadLabel}</SocialSubmit>
    </form>
  );
}
