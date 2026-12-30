'use client';

import type { Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { MutationSubmit } from './AdminMutationForm';

export const surface = 'min-w-0 rounded-[1.5rem] border border-white/10 bg-ozora-navy/55 p-4 sm:p-5 max-md:rounded-2xl max-md:p-3';
export const heading = 'font-display text-xl font-bold text-ozora-cream';
export const muted = 'text-sm text-ozora-cream/70';
export const labelClass = 'grid min-w-0 gap-1 text-xs font-semibold text-ozora-cream/80';
export const field = 'block w-full min-w-0 rounded-xl border border-white/15 bg-ozora-navy px-3 py-2 text-base text-ozora-cream [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow';
export const operationField = `${field} max-md:min-h-11 max-md:max-w-full`;
export const disclosure = 'w-fit cursor-pointer rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-ozora-cream hover:bg-white/10 max-md:min-h-11 max-md:max-w-full max-md:rounded-xl max-md:px-3 max-md:py-3';

export function OperationFields({ production, section, intent, returnTo }: {
  production: Production;
  section: 'tasks' | 'logistics';
  intent: string;
  returnTo: string;
}) {
  return (
    <>
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={production.id} />
      <input type="hidden" name="version" value={production.version} />
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="returnTo" value={returnTo} />
    </>
  );
}

export function OperationSubmit({ children, destructive = false, compactMobile = false }: {
  children: string;
  destructive?: boolean;
  compactMobile?: boolean;
}) {
  return (
    <MutationSubmit className={`w-fit rounded-full px-4 py-2 text-sm font-bold ${compactMobile ? `max-md:min-h-11 max-md:max-w-full max-md:rounded-xl max-md:px-3 ${destructive ? '' : 'max-md:w-full'}` : ''} ${destructive ? 'border border-ozora-coral/25 text-ozora-coral hover:bg-ozora-coral/10' : 'bg-ozora-yellow text-ozora-ink hover:bg-ozora-yellow/90'}`}>
      {children}
    </MutationSubmit>
  );
}

const notices = {
  en: {
    saved: 'Changes saved.',
    invalid: 'Could not save the change. Check the fields and try again.',
    conflict: 'This event changed while you were editing. Review the refreshed data and try again.',
  },
  pt: {
    saved: 'Alterações guardadas.',
    invalid: 'Não foi possível guardar. Confirma os campos e tenta novamente.',
    conflict: 'Este evento foi alterado durante a edição. Confirma os dados atualizados e tenta novamente.',
  },
} as const;

export function OperationNotice({ notice }: { notice?: string | undefined }) {
  const { language } = useLanguage();
  if (notice !== 'saved' && notice !== 'invalid' && notice !== 'conflict') return null;
  return (
    <p role={notice === 'saved' ? 'status' : 'alert'} className={`rounded-xl border border-current/20 px-4 py-3 text-sm ${notice === 'saved' ? 'text-ozora-turquoise' : 'text-ozora-coral'}`}>
      {notices[language][notice]}
    </p>
  );
}
