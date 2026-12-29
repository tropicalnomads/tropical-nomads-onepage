'use client';

import { AlertCircle, RotateCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { PendingIcon } from './AdminPending';

export function AdminRouteError({ retry, session = false }: { retry?: () => void; session?: boolean }) {
  const { language } = useLanguage();
  const { refresh } = useRouter();
  const [pending, startTransition] = useTransition();
  const pt = language === 'pt';
  return (
    <section className="mx-auto my-6 w-[calc(100%-2rem)] max-w-3xl rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-7">
      <div role="alert">
        <AlertCircle size={20} className="mb-3 text-ozora-coral" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold">{session
          ? (pt ? 'Não foi possível verificar a sessão' : 'Couldn’t verify the session')
          : (pt ? 'Não foi possível carregar a página' : 'Couldn’t load the page')}</h1>
      </div>
      <button type="button" disabled={pending} onClick={() => startTransition(retry ?? refresh)}
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-ozora-yellow px-4 font-bold text-ozora-ink disabled:opacity-70">
        <PendingIcon pending={pending} label={pt ? 'A carregar…' : 'Loading…'}><RotateCw aria-hidden="true" size={16} /></PendingIcon>
        {pt ? 'Tentar novamente' : 'Try again'}
      </button>
    </section>
  );
}
