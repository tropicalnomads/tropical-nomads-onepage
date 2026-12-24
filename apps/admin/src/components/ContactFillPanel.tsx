'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@web/i18n/provider';
import { fillImportedContactsAction, huntImportedContactsAction } from '../bookings-actions';

const copy = {
  en: {
    fillTitle: 'Fill contacts',
    fillBody: 'Look for missing email, Instagram, and organizer websites on Goabase. Saved contact details stay as they are.',
    fill: 'Fill from Goabase',
    huntTitle: 'Search remaining contacts',
    huntBody: 'Look up parties still missing email or Instagram. Found contacts wait in the review list before they are saved.',
    hunt: 'Search remaining',
    working: 'Working…',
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
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function fill(): Promise<void> {
    setBusy(true);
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
      router.refresh();
    } catch {
      setNotice(text.failed);
    } finally {
      setBusy(false);
    }
  }

  async function hunt(): Promise<void> {
    setBusy(true);
    setNotice('');
    try {
      let current = version;
      let afterId = '';
      let found = 0;
      let remaining = 0;
      for (let step = 0; step < 80; step += 1) {
        const result = await huntImportedContactsAction(current, afterId);
        if (!result.configured) {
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
      router.refresh();
    } catch {
      setNotice(text.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 grid max-w-xl gap-4">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.fillTitle}</h2>
        <p className="mt-2 text-sm text-ozora-cream/70">{text.fillBody}</p>
        <button type="button" disabled={busy} onClick={() => void fill()} className="mt-4 min-h-11 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink disabled:opacity-60">{busy ? text.working : text.fill}</button>
      </div>
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.huntTitle}</h2>
        <p className="mt-2 text-sm text-ozora-cream/70">{text.huntBody}</p>
        <button type="button" disabled={busy} onClick={() => void hunt()} className="mt-4 min-h-11 rounded-full border border-white/20 px-4 py-2 text-sm font-bold disabled:opacity-60">{busy ? text.working : text.hunt}</button>
      </div>
      {notice ? <p role="status" className="text-sm text-ozora-turquoise">{notice}</p> : null}
    </section>
  );
}
