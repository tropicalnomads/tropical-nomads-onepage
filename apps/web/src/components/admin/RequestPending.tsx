'use client';

import { LoaderCircle } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '../../i18n/provider';

export function unconfirmedRequest(language: Locale) {
  return language === 'pt'
    ? 'Não foi possível confirmar a alteração. Verifica o estado antes de tentar novamente.'
    : 'Couldn’t confirm the change. Check its status before trying again.';
}

function pendingText(language: Locale, label?: string) {
  return label ?? (language === 'pt' ? 'A processar…' : 'Working…');
}

export function useDelayedPending(pending: boolean) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 160);
    return () => window.clearTimeout(timer);
  }, [pending]);
  return pending && visible;
}

export function PendingStatus({ pending, label }: { pending: boolean; label?: string }) {
  const visible = useDelayedPending(pending);
  const { language } = useLanguage();
  return <span role="status" className="sr-only">{visible ? pendingText(language, label) : ''}</span>;
}

export function PendingLabel({ pending, children, label }: { pending: boolean; children: ReactNode; label?: string }) {
  const visible = useDelayedPending(pending);
  const { language } = useLanguage();
  const text = pendingText(language, label);
  return (
    <span className="inline-grid min-w-0 place-items-center align-middle">
      <span className={`col-start-1 row-start-1 ${visible ? 'opacity-0' : ''}`}>{children}</span>
      <span aria-hidden="true" className={`col-start-1 row-start-1 ${visible ? '' : 'invisible'}`}>{text}</span>
      <span role="status" className="sr-only">{visible ? text : ''}</span>
    </span>
  );
}

export function PendingIcon({ pending, children, label }: { pending: boolean; children: ReactNode; label?: string }) {
  const visible = useDelayedPending(pending);
  const { language } = useLanguage();
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center">
      <span className={`inline-flex ${visible ? 'opacity-0' : ''}`}>{children}</span>
      {visible ? <LoaderCircle aria-hidden="true" className="absolute inset-0 size-full motion-safe:animate-spin" /> : null}
      <span role="status" className="sr-only">{visible ? pendingText(language, label) : ''}</span>
    </span>
  );
}
