'use client';

import { BrowserQRCodeReader } from '@zxing/browser';
import { Camera, ImageUp, ScanLine, Square } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { checkInText } from '../i18n/copy';
import { useLanguage } from '../i18n/provider';
import { Button } from '../components/ui/Button';
import { scanAction, type CheckInActionResult } from './actions';

const labels = {
  en: { start: 'Start camera', again: 'Scan next ticket', stop: 'Stop camera', waiting: 'Starting camera…', reading: 'Checking ticket…', aim: 'Center the ticket’s QR code in the frame', ready: 'Ready to scan' },
  pt: { start: 'Abrir câmera', again: 'Escanear próximo ingresso', stop: 'Parar câmera', waiting: 'Abrindo câmera…', reading: 'Validando ingresso…', aim: 'Centralize o QR do ingresso na moldura', ready: 'Pronto para escanear' },
} as const;

export function QrCamera({ partyId, onResult, onStart }: { partyId: string; onResult: (result: CheckInActionResult) => void; onStart: () => void }) {
  const { language } = useLanguage();
  const text = labels[language];
  const videoRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [active, setActive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;

  const check = useCallback(async (payload: string): Promise<void> => {
    try {
      resultRef.current(await scanAction(partyId, payload));
    } catch {
      resultRef.current({ admitted: false, reason: 'denied' });
    } finally {
      setBusy(false);
      setCompleted(true);
    }
  }, [partyId]);

  useEffect(() => {
    const video = videoRef.current;
    if (!active || !video) return;
    const reader = new BrowserQRCodeReader();
    let stopped = false;
    let controls: { stop: () => void } | undefined;
    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, video, (result, _error, controlsNext) => {
        const text = result?.getText();
        if (!text || stopped) return;
        stopped = true;
        controlsNext.stop();
        setBusy(true);
        setActive(false);
        void check(text);
      })
      .then((started) => {
        if (stopped) started.stop();
        else controls = started;
      })
      .catch(() => {
        if (!stopped) {
          setBlocked(true);
          setActive(false);
        }
      });
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [active, check]);

  async function onImage(file: File | undefined): Promise<void> {
    if (!file || busy || active) return;
    onStart();
    setBusy(true);
    const url = URL.createObjectURL(file);
    try {
      const reader = new BrowserQRCodeReader();
      const result = await reader.decodeFromImageUrl(url);
      await check(result.getText());
    } catch {
      resultRef.current({ admitted: false, reason: 'unknown' });
      setBusy(false);
      setCompleted(true);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <div className="mx-auto mt-5 max-w-xl">
      <div className="relative grid aspect-[4/3] min-h-52 place-items-center overflow-hidden rounded-2xl border border-white/15 bg-black/35 sm:aspect-video">
        {active && <video ref={videoRef} onPlaying={() => setPlaying(true)} className="absolute inset-0 size-full object-cover" muted playsInline />}
        {active && playing ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
            <div className="aspect-square h-3/4 max-w-[75%] rounded-2xl border-2 border-ozora-turquoise shadow-[0_0_0_100vmax_rgba(0,0,0,0.36)]" />
          </div>
        ) : (
          <div role="status" className="relative grid justify-items-center gap-3 p-4 text-center text-sm font-bold text-ozora-cream">
            <span className="grid size-16 place-items-center rounded-2xl bg-ozora-turquoise/15 text-ozora-turquoise"><ScanLine size={33} aria-hidden="true" /></span>
            {busy ? text.reading : active ? text.waiting : text.ready}
          </div>
        )}
      </div>
      {active && playing && <p className="mt-2 text-center text-sm text-ozora-cream/75">{text.aim}</p>}
      {blocked && <p role="alert" className="mt-3 rounded-xl bg-ozora-coral/10 p-3 text-sm text-ozora-cream">{checkInText(language, 'cameraBlocked')}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {active ? (
          <Button type="button" tone="ghost" icon={<Square size={16} aria-hidden="true" />} onClick={() => setActive(false)}>{text.stop}</Button>
        ) : (
          <>
            <Button type="button" disabled={busy} icon={<Camera size={19} aria-hidden="true" />} onClick={() => {
              onStart();
              setBlocked(false);
              setPlaying(false);
              setActive(true);
            }}>{completed ? text.again : text.start}</Button>
            <label className={`inline-flex h-12 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-bold text-ozora-cream focus-within:ring-2 focus-within:ring-ozora-yellow ${busy ? 'opacity-50' : 'cursor-pointer hover:bg-white/10'}`}>
              <ImageUp size={18} aria-hidden="true" />{checkInText(language, 'chooseImage')}
              <input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                void onImage(file);
              }} />
            </label>
          </>
        )}
      </div>
    </div>
  );
}
