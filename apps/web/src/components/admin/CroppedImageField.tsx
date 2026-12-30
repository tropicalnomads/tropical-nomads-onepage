'use client';

import { Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import { avatarByteLimit } from 'tropical-nomads-shared';
import 'react-easy-crop/react-easy-crop.css';
import { croppedImage } from '../../shop/crop-image';
import { Button, IconButton, TextLink } from '../ui/Button';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export interface CroppedImageLabels {
  title: string;
  ratio: string;
  remove: string;
  noImage: string;
  placeholder: string;
  replace: string;
  upload: string;
  help: string;
  invalid: string;
  cropTitle: string;
  cropHelp: string;
  cancel: string;
  zoom: string;
  cropping: string;
  use: string;
}

export interface CroppedImageChange {
  preview?: string;
  file?: File;
  removed: boolean;
}

type CroppedImagePresentation = 'panel' | 'avatar';
type CroppedImageCropShape = 'rect' | 'round';

export function CroppedImageField({
  preview,
  aspect,
  aspectClass,
  output,
  fileName,
  labels,
  disabled = false,
  compactMobile: compact = false,
  shopEditor = false,
  presentation = 'panel',
  cropShape = 'rect',
  byteLimit = avatarByteLimit,
  onInvalid,
  onChange,
}: {
  preview?: string;
  aspect: number;
  aspectClass: string;
  output: { width: number; height: number };
  fileName: string;
  labels: CroppedImageLabels;
  disabled?: boolean;
  compactMobile?: boolean;
  shopEditor?: boolean;
  presentation?: CroppedImagePresentation;
  cropShape?: CroppedImageCropShape;
  byteLimit?: number;
  onInvalid?: (reason: 'too-large' | 'invalid') => void;
  onChange: (next: CroppedImageChange) => void;
}) {
  const compactMobile = compact || shopEditor;
  const titleId = useId();
  const helpId = useId();
  const [mounted, setMounted] = useState(false);
  const [imageError, setImageError] = useState('');
  const [cropSource, setCropSource] = useState<string>();
  const [cropSourceInvalid, setCropSourceInvalid] = useState(false);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cropPixels, setCropPixels] = useState<Area>();
  const [cropping, setCropping] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLButtonElement>(null);
  const cropObjectUrlRef = useRef<string | undefined>(undefined);
  const previewObjectUrlRef = useRef<string | undefined>(undefined);
  const cropDisabled = cropping || !cropPixels || cropSourceInvalid;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (cropSource && dialog && !dialog.open) {
      dialog.showModal();
      if (shopEditor) dialog.querySelector<HTMLElement>('h2')?.focus();
    }
  }, [cropSource, shopEditor]);

  useEffect(
    () => () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
      }
      if (cropObjectUrlRef.current) {
        URL.revokeObjectURL(cropObjectUrlRef.current);
      }
    },
    [],
  );

  function closeCrop(): void {
    if (cropObjectUrlRef.current) {
      URL.revokeObjectURL(cropObjectUrlRef.current);
      cropObjectUrlRef.current = undefined;
    }
    setCropSource(undefined);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCropPixels(undefined);
    dialogRef.current?.close();
    if (fileRef.current) {
      fileRef.current.value = '';
    }
    if (shopEditor) {
      setImageError('');
      setCropSourceInvalid(false);
      uploadRef.current?.focus();
    }
  }

  function chooseImage(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    setImageError('');
    if (!file || disabled) {
      return;
    }
    if (file.size > byteLimit) {
      setImageError(labels.invalid);
      onInvalid?.('too-large');
      event.target.value = '';
      return;
    }
    if (!imageTypes.includes(file.type)) {
      setImageError(labels.invalid);
      onInvalid?.('invalid');
      event.target.value = '';
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    cropObjectUrlRef.current = objectUrl;
    setCropSource(objectUrl);
  }

  async function useCrop(): Promise<void> {
    if (!cropSource || !cropPixels || (shopEditor && cropDisabled)) {
      return;
    }
    setCropping(true);
    setImageError('');
    try {
      const file = await croppedImage(cropSource, cropPixels, output, fileName);
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
      }
      const objectUrl = URL.createObjectURL(file);
      previewObjectUrlRef.current = objectUrl;
      onChange({ preview: objectUrl, file, removed: false });
      closeCrop();
    } catch {
      setImageError(labels.invalid);
    } finally {
      setCropping(false);
    }
  }

  function removeImage(): void {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = undefined;
    }
    setImageError('');
    if (fileRef.current) {
      fileRef.current.value = '';
    }
    onChange({ preview: undefined, file: undefined, removed: true });
    if (shopEditor) uploadRef.current?.focus();
  }

  let dialogClassName: string;
  let cropStageClassName: string;
  switch (cropShape) {
    case 'rect':
      dialogClassName =
        'm-auto w-[min(92vw,42rem)] rounded-[2rem] border border-white/15 bg-ozora-navy p-0 text-ozora-cream shadow-[0_30px_120px_rgba(0,0,0,0.7)] backdrop:bg-black/80';
      cropStageClassName = `relative mt-5 max-h-[58vh] overflow-hidden rounded-2xl bg-black/40 ${aspectClass}`;
      break;
    case 'round':
      dialogClassName =
        'm-auto w-[min(92vw,28rem)] rounded-[2rem] border border-white/15 bg-ozora-navy p-0 text-ozora-cream shadow-[0_30px_120px_rgba(0,0,0,0.7)] backdrop:bg-black/80';
      cropStageClassName = 'relative mx-auto mt-5 h-72 w-72 aspect-square overflow-hidden rounded-full bg-black/40';
      break;
    default: {
      const exhaustiveCropShape: never = cropShape;
      throw new Error(`Unsupported crop shape: ${exhaustiveCropShape}`);
    }
  }

  const cropDialog: ReactNode = (
    <dialog
      ref={dialogRef}
      aria-labelledby={shopEditor ? titleId : undefined}
      aria-describedby={shopEditor ? helpId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!shopEditor || !cropping) closeCrop();
      }}
      className={shopEditor
        ? 'm-auto max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[calc(100%-1.5rem)] max-w-[42rem] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-ozora-navy p-0 text-ozora-cream shadow-[0_30px_120px_rgba(0,0,0,0.7)] backdrop:bg-black/80 sm:rounded-[2rem]'
        : `${dialogClassName} ${compactMobile ? 'max-md:max-h-[calc(100dvh-2rem)] max-md:overflow-y-auto' : ''}`}
    >
      <div className={shopEditor ? 'p-3.5 md:p-6' : 'p-5 md:p-6'}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={shopEditor ? titleId : undefined} tabIndex={shopEditor ? -1 : undefined} className={shopEditor ? 'font-display text-2xl font-bold leading-tight outline-none' : 'font-display text-2xl font-bold'}>{labels.cropTitle}</h2>
            <p id={shopEditor ? helpId : undefined} className={`mt-1 text-sm ${shopEditor ? 'text-ozora-cream/65' : 'text-ozora-cream/55'}`}>{labels.cropHelp}</p>
          </div>
          {shopEditor ? null : <TextLink onClick={closeCrop}>{labels.cancel}</TextLink>}
        </div>
        <div className={shopEditor ? `relative mx-auto mt-3 max-h-[42dvh] w-full overflow-hidden rounded-xl bg-black/40 sm:mt-5 sm:max-h-[58dvh] sm:rounded-2xl ${aspectClass}` : cropStageClassName}>
          {cropSource ? (
            <Cropper
              image={cropSource}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              cropShape={cropShape}
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_area, pixels) => setCropPixels(pixels)}
              mediaProps={shopEditor ? { onError: () => {
                setCropSourceInvalid(true);
                setImageError(labels.invalid);
              } } : undefined}
            />
          ) : null}
        </div>
        <label className={shopEditor ? 'mt-3 block sm:mt-5' : 'mt-5 block'}>
          <span className="flex items-center justify-between text-xs font-bold uppercase tracking-[0.14em] text-ozora-cream/55">
            {labels.zoom}
            <span className="tabular-nums">{zoom.toFixed(1)}×</span>
          </span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.1}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className={shopEditor ? 'h-11 w-full rounded-md accent-ozora-yellow focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-turquoise' : 'mt-3 w-full accent-ozora-yellow'}
          />
        </label>
        {imageError ? <p role={shopEditor ? 'alert' : undefined} className="mt-3 text-sm font-semibold text-ozora-coral">{imageError}</p> : null}
        <div className={`flex justify-end gap-3 ${shopEditor ? 'mt-2 sm:mt-4' : 'mt-6'} ${compactMobile ? 'max-md:grid max-md:grid-cols-2 max-md:gap-2 max-md:[&>button]:h-auto max-md:[&>button]:min-h-11 max-md:[&>button]:px-2 max-md:[&>button]:py-2' : ''}`}>
          <Button type="button" tone="ghost" onClick={closeCrop} disabled={shopEditor && cropping}>
            {labels.cancel}
          </Button>
          <Button type="button" onClick={useCrop} disabled={cropDisabled}>
            {shopEditor && cropping ? <span role="status">{labels.cropping}</span> : cropping ? labels.cropping : labels.use}
          </Button>
        </div>
      </div>
    </dialog>
  );

  const fileInput: ReactNode = (
    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={chooseImage} className="sr-only" tabIndex={-1} />
  );

  const panelUpload = (
    <button
      ref={shopEditor ? uploadRef : undefined}
      type="button"
      onClick={() => fileRef.current?.click()}
      disabled={disabled}
      className={`inline-flex w-full items-center justify-center gap-2 bg-white/10 text-sm font-bold text-ozora-cream transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise disabled:opacity-40 ${shopEditor ? 'h-auto min-h-11 min-w-0 rounded-xl px-2 py-2 text-center leading-tight [&>svg]:shrink-0' : 'mt-4 h-11 rounded-full px-5'} ${compact && !shopEditor ? 'max-md:h-auto max-md:min-h-11 max-md:py-2' : ''}`}
    >
      <Upload size={17} aria-hidden="true" />
      {preview ? labels.replace : labels.upload}
    </button>
  );

  let field: ReactNode;
  switch (presentation) {
    case 'panel':
      field = (
        <section className={shopEditor ? 'min-w-0 lg:sticky lg:top-6' : 'lg:sticky lg:top-6'}>
          <div className={`border border-white/10 bg-ozora-navy/55 shadow-[0_24px_70px_rgba(0,0,0,0.28)] ${shopEditor ? 'rounded-2xl p-3.5 md:rounded-[2rem] md:p-4' : 'rounded-[2rem] p-4'}`}>
            <div className={`mb-3 flex items-center justify-between gap-3 ${shopEditor ? 'flex-wrap' : 'px-1'}`}>
              <div>
                <h2 className={shopEditor ? 'font-display text-xl font-bold text-ozora-cream' : 'text-sm font-bold text-ozora-cream'}>{labels.title}</h2>
                <p className="mt-0.5 text-xs text-ozora-cream/45">{labels.ratio}</p>
              </div>
              {preview && !shopEditor ? (
                <Button type="button" tone="secondary" size="sm" className={`h-9 px-3 text-xs ${compactMobile ? 'max-md:h-auto max-md:min-h-11 max-md:py-2' : ''}`} onClick={removeImage} disabled={disabled} icon={<Trash2 size={14} aria-hidden="true" />}>
                  {labels.remove}
                </Button>
              ) : null}
            </div>
            <div className={`relative flex overflow-hidden border border-white/10 bg-black/20 ${shopEditor ? 'rounded-xl md:rounded-[1.5rem]' : 'rounded-[1.5rem]'} ${aspectClass} ${compactMobile && preview ? 'max-md:mx-auto max-md:max-w-52' : ''} ${compactMobile && !preview ? 'max-md:aspect-auto' : ''}`}>
              {preview ? (
                <img src={preview} alt={shopEditor ? labels.title : ''} className="h-full w-full object-cover" />
              ) : (
                <div className={`flex w-full flex-col items-center justify-center border-2 border-dashed border-white/10 text-center ${shopEditor ? 'px-3 md:px-8' : 'px-8'} ${compactMobile ? 'max-md:py-4' : ''}`}>
                  <span className={`flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.05] text-ozora-cream/45 ${compactMobile ? 'max-md:size-10' : ''}`}>
                    <ImagePlus size={28} aria-hidden="true" />
                  </span>
                  <p className={`mt-4 font-bold text-ozora-cream ${compactMobile ? 'max-md:mt-2' : ''}`}>{labels.noImage}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ozora-cream/45">{labels.placeholder}</p>
                </div>
              )}
            </div>
            {fileInput}
            {shopEditor ? (
              <div className={`mt-3 grid gap-2 ${preview ? 'grid-cols-2' : ''}`}>
                {panelUpload}
                {preview ? (
                  <Button type="button" tone="ghost" className="h-auto min-h-11 min-w-0 px-2 py-2 text-center leading-tight [&>svg]:shrink-0" onClick={removeImage} disabled={disabled} icon={<Trash2 size={16} aria-hidden="true" />}>
                    {labels.remove}
                  </Button>
                ) : null}
              </div>
            ) : panelUpload}
            <p className="mt-3 text-center text-xs leading-relaxed text-ozora-cream/45">{labels.help}</p>
            {imageError && (!shopEditor || !cropSource) ? <p role={shopEditor ? 'alert' : undefined} className="mt-2 text-center text-sm font-semibold text-ozora-coral">{imageError}</p> : null}
          </div>
        </section>
      );
      break;
    case 'avatar':
      field = (
        <div className="flex w-24 shrink-0 flex-col items-center gap-3">
          <div className="relative h-24 w-24">
            <div className="h-24 w-24 overflow-hidden rounded-full border border-white/15 bg-black/25">
              {preview ? (
                <img src={preview} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-ozora-cream/40">
                  <ImagePlus size={26} aria-hidden="true" />
                </div>
              )}
            </div>
            {fileInput}
            <IconButton
              label={preview ? labels.replace : labels.upload}
              title={labels.placeholder}
              disabled={disabled}
              onClick={() => fileRef.current?.click()}
              className="absolute bottom-1 right-1 h-8 w-8 border-2 border-ozora-navy bg-ozora-yellow text-ozora-ink shadow-lg hover:border-ozora-ink/50 hover:brightness-95 hover:text-ozora-ink"
            >
              <Camera size={15} aria-hidden="true" />
            </IconButton>
            {preview ? (
              <IconButton
                label={labels.remove}
                title={labels.remove}
                disabled={disabled}
                onClick={removeImage}
                className="absolute -right-1 -top-1 h-7 w-7 border border-white/15 bg-ozora-navy text-ozora-coral shadow-lg hover:bg-ozora-coral/15 hover:text-ozora-coral"
              >
                <Trash2 size={13} aria-hidden="true" />
              </IconButton>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={disabled}
            className="text-xs font-bold text-ozora-turquoise underline-offset-4 transition hover:text-ozora-yellow hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise disabled:opacity-40"
          >
            {preview ? labels.replace : labels.upload}
          </button>
          {imageError ? <p className="w-28 text-center text-xs font-semibold leading-relaxed text-ozora-coral">{imageError}</p> : null}
        </div>
      );
      break;
    default: {
      const exhaustivePresentation: never = presentation;
      throw new Error(`Unsupported presentation: ${exhaustivePresentation}`);
    }
  }

  return (
    <>
      {field}
      {mounted && cropSource ? createPortal(cropDialog, document.body) : null}
    </>
  );
}
