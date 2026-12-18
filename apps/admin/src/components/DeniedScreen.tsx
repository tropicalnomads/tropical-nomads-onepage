'use client';

import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { AdminSignOut } from './AdminShell';

const labels: Record<Locale, { title: string; body: string }> = {
  en: {
    title: 'This account cannot open the admin.',
    body: 'Sign in with an admin or portaria account.',
  },
  pt: {
    title: 'Esta conta não abre o admin.',
    body: 'Entre com uma conta de admin ou de portaria.',
  },
};

export function DeniedScreen() {
  const { language } = useLanguage();
  const text = labels[language];
  return (
    <main className="px-5 py-16">
      <div className="mx-auto max-w-xl rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-8 text-center">
        <h1 className="font-display text-3xl font-bold text-ozora-cream">{text.title}</h1>
        <p className="mt-3 text-ozora-cream/75">{text.body}</p>
        <div className="mt-5 flex justify-center"><AdminSignOut /></div>
      </div>
    </main>
  );
}
