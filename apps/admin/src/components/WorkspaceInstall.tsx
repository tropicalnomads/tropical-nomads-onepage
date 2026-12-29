'use client';

import { Download } from 'lucide-react';
import { useId, useState, useSyncExternalStore } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { browserDisplayQuery, installPlatform, requestInstall, type InstallNavigator } from '../install-prompt';
import { IphoneInstallSteps } from './InstallOnIphone';

const copy = {
  en: {
    install: 'Install app',
    browserMenu: 'Open your browser menu and choose Install app or Add to Home Screen, if available.',
  },
  pt: {
    install: 'Instalar app',
    browserMenu: 'Abra o menu do navegador e escolha Instalar app ou Adicionar à Tela de Início, se disponível.',
  },
};

function subscribe(onChange: () => void) {
  const display = window.matchMedia(browserDisplayQuery);
  display.addEventListener('change', onChange);
  window.addEventListener('appinstalled', onChange);
  return () => {
    display.removeEventListener('change', onChange);
    window.removeEventListener('appinstalled', onChange);
  };
}

function getPlatform() {
  return installPlatform(navigator, window.matchMedia(browserDisplayQuery).matches, window.__tnAdminInstall?.installed ?? false);
}

export function WorkspaceInstall() {
  const { language } = useLanguage();
  const platform = useSyncExternalStore(subscribe, getPlatform, () => null);
  const stepsId = useId();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [accepted, setAccepted] = useState(false);
  if (!platform || accepted) return null;

  async function install() {
    if (open) {
      setOpen(false);
      return;
    }
    setPending(true);
    const result = await requestInstall(navigator as InstallNavigator, window.__tnAdminInstall);
    setPending(false);
    if (result === 'accepted') setAccepted(true);
    if (result === 'manual') setOpen(true);
  }

  return (
    <div className="w-full md:max-w-xl">
      <button type="button" aria-expanded={open} aria-controls={stepsId} disabled={pending} onClick={() => void install()}
        className="admin-workspace-secondary inline-flex min-h-11 items-center gap-2 rounded-xl border border-ozora-turquoise/35 bg-ozora-turquoise/10 px-4 py-2 text-sm font-bold text-ozora-cream hover:bg-ozora-turquoise/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow disabled:opacity-60">
        <span className="admin-workspace-secondary-icon text-ozora-turquoise"><Download size={18} aria-hidden="true" /></span>
        {copy[language].install}
      </button>
      <div id={stepsId} hidden={!open} className="mt-3 space-y-2 rounded-xl border border-white/10 bg-ozora-navy/70 p-4 text-sm leading-relaxed text-ozora-cream/75">
        {platform === 'ios' ? <IphoneInstallSteps language={language} /> : <p>{copy[language].browserMenu}</p>}
      </div>
    </div>
  );
}
