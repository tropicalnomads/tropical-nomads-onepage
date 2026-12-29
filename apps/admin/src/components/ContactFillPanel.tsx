'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@web/i18n/provider';
import { fillImportedContactsAction, huntImportedContactsAction } from '../bookings-actions';
import { useMutationLock } from './AdminMutationForm';
import { PendingLabel, useDelayedPending } from './AdminPending';

const copy = {
  en: {
    fillTitle: 'Fill contacts',
    fillBody: 'Look for missing email, Instagram, and organizer websites on Goabase. Saved contact details stay as they are.',
    fill: 'Fill from Goabase',
    huntTitle: 'Search remaining contacts',
    huntBody: 'Look up parties still missing email or Instagram. Found contacts wait in the review list before they are saved.',
    hunt: 'Search remaining',
    working: 'Working…',
    refreshing: 'Refreshing contacts…',
    filled: 'Filled',
    email: 'email',
    instagram: 'Instagram',
    website: 'website',
    fillRemaining: 'still missing contact details',
    remaining: 'still missing a contact',
    found: 'ready for review',
    huntOff: 'Web search needs the Grok key. Goabase fill still works.',
    failed: 'That could not be saved. Look again and retry.',
  },
  pt: {
    fillTitle: 'Preencher contatos',
    fillBody: 'Busca no Goabase e-mails, perfis do Instagram e sites de organizadores que faltam. Os dados já salvos são mantidos.',
    fill: 'Preencher pelo Goabase',
    huntTitle: 'Buscar contatos que faltam',
    huntBody: 'Procurar festas ainda sem e-mail ou Instagram. Os contatos encontrados esperam na lista de revisão antes de serem salvos.',
    hunt: 'Buscar o restante',
    working: 'Trabalhando…',
    refreshing: 'Atualizando contatos…',
    filled: 'Preenchidos',
    email: 'e-mail',
    instagram: 'Instagram',
    website: 'site',
    fillRemaining: 'ainda com dados de contato faltando',
    remaining: 'ainda sem contato',
    found: 'prontos para revisão',
    huntOff: 'A busca na web precisa da chave do Grok. O preenchimento pelo Goabase continua funcionando.',
    failed: 'Não foi possível salvar. Confira e tente de novo.',
  },
} as const;

export function ContactFillPanel({ version }: { version: number }) {
  const { language } = useLanguage();
  const text = copy[language];
  const router = useRouter();
  const { active, run } = useMutationLock<'fill' | 'hunt'>();
  const [refreshing, startRefreshTransition] = useTransition();
  const showRefresh = useDelayedPending(refreshing);
  const [notice, setNotice] = useState('');
  const disabled = active !== null || refreshing;

  function refreshContacts() {
    startRefreshTransition(() => router.refresh());
  }

  async function fill(): Promise<void> {
    setNotice('');
    try {
      let current = version;
      let afterId = '';
      let filledEmail = 0;
      let filledInstagram = 0;
      let filledWebsite = 0;
      let remaining = 0;
      for (let step = 0; step < 200; step += 1) {
        const result = await fillImportedContactsAction(current, afterId);
        current = result.desk.version;
        afterId = result.lastId;
        filledEmail += result.filledEmail;
        filledInstagram += result.filledInstagram;
        filledWebsite += result.filledWebsite;
        remaining = result.remaining;
        if (result.processed === 0) {
          break;
        }
      }
      setNotice(`${text.filled}: ${filledEmail} ${text.email}, ${filledInstagram} ${text.instagram}, ${filledWebsite} ${text.website}. ${remaining} ${text.fillRemaining}.`);
    } catch {
      setNotice(text.failed);
    } finally {
      refreshContacts();
    }
  }

  async function hunt(): Promise<void> {
    setNotice('');
    let shouldRefresh = true;
    try {
      let current = version;
      let afterId = '';
      let found = 0;
      let remaining = 0;
      for (let step = 0; step < 80; step += 1) {
        const result = await huntImportedContactsAction(current, afterId);
        if (!result.configured) {
          shouldRefresh = step > 0;
          setNotice(text.huntOff);
          return;
        }
        current = result.version;
        afterId = result.lastId;
        found += result.found;
        remaining = result.remaining;
        if (result.remaining === 0) {
          break;
        }
      }
      setNotice(`${found} ${text.found}. ${remaining} ${text.remaining}.`);
    } catch {
      setNotice(text.failed);
    } finally {
      if (shouldRefresh) refreshContacts();
    }
  }

  return (
    <section className="mt-8 grid max-w-xl gap-4 max-sm:mt-4 max-sm:gap-3">
      <div className="bookings-card rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.fillTitle}</h2>
        <p className="mt-2 text-sm text-ozora-cream/70">{text.fillBody}</p>
        <button type="button" disabled={disabled} onClick={() => void run('fill', fill)} className="mt-4 min-h-11 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink disabled:opacity-60 max-sm:mt-3 max-sm:w-full max-sm:rounded-xl"><PendingLabel pending={active === 'fill'} label={text.working}>{text.fill}</PendingLabel></button>
      </div>
      <div className="bookings-card rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.huntTitle}</h2>
        <p className="mt-2 text-sm text-ozora-cream/70">{text.huntBody}</p>
        <button type="button" disabled={disabled} onClick={() => void run('hunt', hunt)} className="mt-4 min-h-11 rounded-full border border-white/20 px-4 py-2 text-sm font-bold disabled:opacity-60 max-sm:mt-3 max-sm:w-full max-sm:rounded-xl"><PendingLabel pending={active === 'hunt'} label={text.working}>{text.hunt}</PendingLabel></button>
      </div>
      <p role="status" className={showRefresh ? 'text-sm text-ozora-cream/70' : 'sr-only'}>{showRefresh ? text.refreshing : ''}</p>
      {notice ? <p role={notice === text.failed ? 'alert' : 'status'} className={`text-sm ${notice === text.failed ? 'text-ozora-coral' : 'text-ozora-turquoise'}`}>{notice}</p> : null}
    </section>
  );
}
