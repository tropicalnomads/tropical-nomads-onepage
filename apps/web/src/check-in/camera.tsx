'use client';

import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { Camera, ImageUp, ScanLine, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/provider';
import { Button } from '../components/ui/Button';
import { createCameraScanGate } from './flow';

const labels = {
  en: {
    start: 'Start camera', stop: 'Stop camera', waiting: 'Starting camera…', aim: 'Hold each QR code inside the frame.',
    intro: 'Scan one ticket after another. The camera stays on between guests.',
    blocked: 'Camera unavailable. Check your camera permissions, upload a QR image, or use Find a person.',
    image: 'Upload QR image', readingImage: 'Reading image…', failedImage: 'No QR code found in that image.',
    live: 'Camera on',
  },
  pt: {
    start: 'Abrir câmera', stop: 'Parar câmera', waiting: 'Abrindo câmera…', aim: 'Posicione cada código QR dentro da moldura.',
    intro: 'Escaneie um ingresso após o outro. A câmera continua ligada entre os atendimentos.',
    blocked: 'Câmera indisponível. Confira as permissões, envie uma imagem do QR ou use Buscar pessoa.',
    image: 'Enviar imagem do QR', readingImage: 'Lendo imagem…', failedImage: 'Nenhum código QR encontrado nessa imagem.',
    live: 'Câmera ligada',
  },
} as const;

function stopScanner(controls: IScannerControls): void {
  // Some devices provide an async torch shutdown even though stop() is typed as void.
  void Promise.resolve(controls.stop()).catch(() => undefined);
}

export function QrCamera({ busy, onScan }: { busy: boolean; onScan: (payload: string) => boolean }) {
  const { language } = useLanguage();
  const text = labels[language];
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const imageJob = useRef<AbortController | null>(null);
  useEffect(() => () => imageJob.current?.abort(), []);

  useEffect(() => {
    const video = videoRef.current;
    if (!active || !video) return;
    const scan = createCameraScanGate();
    const reader = new BrowserQRCodeReader(undefined, { delayBetweenScanSuccess: 250, delayBetweenScanAttempts: 150 });
    let stopped = false;
    let stream: MediaStream | undefined;
    let controls: IScannerControls | undefined;
    const release = () => stream?.getTracks().forEach((track) => track.stop());

    async function start(preview: HTMLVideoElement) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) {
          release();
          return;
        }
        for (const track of stream.getVideoTracks()) {
          track.addEventListener('ended', () => {
            if (!stopped) {
              setBlocked(true);
              setActive(false);
            }
          }, { once: true });
        }
        controls = await reader.decodeFromStream(stream, preview, (result) => {
          const payload = result?.getText();
          if (payload && !stopped) scan(payload, performance.now(), () => onScan(payload));
        });
        if (stopped) stopScanner(controls);
        else setReady(true);
      } catch {
        release();
        if (!stopped) {
          setBlocked(true);
          setActive(false);
        }
      }
    }

    void start(video);
    return () => {
      stopped = true;
      if (controls) stopScanner(controls);
      release();
    };
  }, [active, onScan]);

  async function onImage(file: File | undefined): Promise<void> {
    if (!file || busy || active || imageJob.current) return;
    const job = new AbortController();
    imageJob.current = job;
    setImageError(false);
    setReadingImage(true);
    const url = URL.createObjectURL(file);
    try {
      const reader = new BrowserQRCodeReader();
      const result = await reader.decodeFromImageUrl(url);
      if (!job.signal.aborted) onScan(result.getText());
    } catch {
      if (!job.signal.aborted) setImageError(true);
    } finally {
      URL.revokeObjectURL(url);
      imageJob.current = null;
      if (!job.signal.aborted) setReadingImage(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-3">
      {active ? (
        <>
          <div className="relative grid aspect-square max-h-[45dvh] place-items-center overflow-hidden rounded-2xl border border-white/15 bg-black sm:aspect-video">
            <video ref={videoRef} className="absolute inset-0 size-full object-contain" muted playsInline />
            {ready ? (
              <>
                <div className="pointer-events-none relative aspect-square h-3/4 max-w-[72%] rounded-2xl border-2 border-ozora-turquoise shadow-[0_0_0_100vmax_rgba(0,0,0,0.35)]" aria-hidden="true" />
                <span className="absolute left-2 top-2 rounded-full bg-black/80 px-2.5 py-1 text-xs font-bold text-ozora-turquoise">{text.live}</span>
              </>
            ) : <p role="status" className="relative rounded-lg bg-black/80 p-2 text-sm font-bold text-ozora-cream">{text.waiting}</p>}
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-ozora-cream/75">{ready && text.aim}</p>
            <Button tone="ghost" icon={<Square size={16} aria-hidden="true" />} onClick={() => setActive(false)}>{text.stop}</Button>
          </div>
        </>
      ) : (
        <div className="grid justify-items-center gap-3 py-2 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-ozora-turquoise/15 text-ozora-turquoise"><ScanLine size={26} aria-hidden="true" /></span>
          <p className="text-sm text-ozora-cream/75">{text.intro}</p>
          {blocked && <p role="alert" className="text-sm text-ozora-coral">{text.blocked}</p>}
          {imageError && <p role="alert" className="text-sm text-ozora-coral">{text.failedImage}</p>}
          <div className="grid w-full max-w-xs gap-2">
            <Button disabled={busy || readingImage} icon={<Camera size={20} aria-hidden="true" />} onClick={() => {
              setBlocked(false);
              setImageError(false);
              setReady(false);
              setActive(true);
            }}>{text.start}</Button>
            <label className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-bold text-ozora-cream focus-within:ring-2 focus-within:ring-ozora-yellow ${busy || readingImage ? 'opacity-50' : 'cursor-pointer hover:bg-white/10'}`}>
              <ImageUp size={18} aria-hidden="true" />{readingImage ? text.readingImage : text.image}
              <input type="file" accept="image/*" disabled={busy || readingImage} className="sr-only" onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                void onImage(file);
              }} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
