'use client';

import { Share } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { appleTouchIcon } from '../pwa';

const instructions = {
  en: {
    title: 'Add to iPhone Home Screen',
    before: 'In Safari, tap',
    share: 'Share',
    after: ', then Add to Home Screen. If shown, leave Open as Web App on and tap Add.',
    launch: 'Open Nomads Admin from the Home Screen and sign in if prompted.',
  },
  pt: {
    title: 'Adicionar à Tela de Início do iPhone',
    before: 'No Safari, toque em',
    share: 'Compartilhar',
    after: ', depois em Adicionar à Tela de Início. Se aparecer, deixe Abrir como App da Web ativado e toque em Adicionar.',
    launch: 'Abra o Nomads Admin pela Tela de Início e entre se for solicitado.',
  },
};

export function IphoneInstallSteps({ language }: { language: Locale }) {
  const text = instructions[language];
  return (
    <>
      <p>
        {text.before}{' '}
        <Share size={15} aria-hidden="true" className="inline align-text-bottom text-ozora-turquoise" />{' '}
        <strong className="text-ozora-cream">{text.share}</strong>{text.after}
      </p>
      <p>{text.launch}</p>
    </>
  );
}

export function InstallOnIphone() {
  const { language } = useLanguage();
  const [legacyStandalone, setLegacyStandalone] = useState(false);
  useEffect(() => {
    // Older iOS Home Screen builds also expose their mode on Navigator.
    setLegacyStandalone((navigator as Navigator & { standalone?: boolean }).standalone === true);
  }, []);
  if (legacyStandalone) return null;

  return (
    <div className="admin-iphone-guide px-5 pb-8">
      <details className="group mx-auto max-w-xl rounded-2xl border border-white/10 bg-ozora-navy/60">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-2 text-sm font-semibold text-ozora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow [&::-webkit-details-marker]:hidden">
          <img src={appleTouchIcon.url} alt="" width={28} height={28} className="rounded-md" />
          {instructions[language].title}
          <span aria-hidden="true" className="ml-auto text-ozora-turquoise group-open:rotate-45">+</span>
        </summary>
        <div className="space-y-2 px-4 pb-4 pt-1 text-sm leading-relaxed text-ozora-cream/75">
          <IphoneInstallSteps language={language} />
        </div>
      </details>
    </div>
  );
}
