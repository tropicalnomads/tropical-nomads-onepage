'use client';

import { useState } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { inviteDoorAction, revokeDoorAction } from '../door-actions';

export interface PortariaInviteRow {
  id: string;
  email: string;
}

const labels: Record<Locale, { title: string; help: string; email: string; add: string; remove: string; empty: string; failed: string; draft: string }> = {
  en: {
    title: 'Portaria',
    help: 'People with this role can scan tickets for this published party.',
    email: 'Email',
    add: 'Invite',
    remove: 'Remove',
    empty: 'Nobody is invited yet.',
    failed: 'The invite was not saved.',
    draft: 'Publish the party before inviting portaria.',
  },
  pt: {
    title: 'Portaria',
    help: 'Quem tem esse papel pode validar ingressos nesta festa publicada.',
    email: 'E-mail',
    add: 'Convidar',
    remove: 'Remover',
    empty: 'Ninguém foi convidado ainda.',
    failed: 'O convite não foi salvo.',
    draft: 'Publique a festa antes de convidar a portaria.',
  },
};

export function PortariaInvites({
  partyId,
  published,
  invites,
}: {
  partyId: string;
  published: boolean;
  invites: readonly PortariaInviteRow[];
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);

  async function invite(): Promise<void> {
    if (pending) {
      return;
    }
    setPending(true);
    setNotice('');
    const result = await inviteDoorAction(partyId, email);
    setPending(false);
    if (!result.ok) {
      setNotice(text.failed);
      return;
    }
    setEmail('');
  }

  async function revoke(inviteId: string): Promise<void> {
    if (pending) {
      return;
    }
    setPending(true);
    setNotice('');
    const result = await revokeDoorAction(partyId, inviteId);
    setPending(false);
    if (!result.ok) {
      setNotice(text.failed);
    }
  }

  return (
    <section className="mx-auto mt-8 max-w-6xl rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-5 md:p-7">
      <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.title}</h2>
      <p className="mt-2 max-w-2xl text-sm text-ozora-cream/70">{published ? text.help : text.draft}</p>
      {invites.length === 0 ? <p className="mt-4 text-sm text-ozora-cream/60">{text.empty}</p> : null}
      <ul className="mt-4 flex flex-col gap-2">
        {invites.map((invite) => (
          <li key={invite.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-3">
            <span className="text-sm text-ozora-cream">{invite.email}</span>
            <button
              type="button"
              disabled={pending}
              onClick={() => void revoke(invite.id)}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-ozora-cream/80 hover:bg-white/10"
            >
              {text.remove}
            </button>
          </li>
        ))}
      </ul>
      {published ? (
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void invite();
          }}
        >
          <label className="sr-only" htmlFor="portaria-email">
            {text.email}
          </label>
          <input
            id="portaria-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={text.email}
            className="h-11 flex-1 rounded-2xl border border-white/15 bg-black/25 px-4 text-sm text-ozora-cream"
          />
          <button type="submit" disabled={pending} className="h-11 rounded-full bg-ozora-yellow px-5 text-sm font-bold text-ozora-ink">
            {text.add}
          </button>
        </form>
      ) : null}
      {notice !== '' ? <p className="mt-3 text-sm text-ozora-coral">{notice}</p> : null}
    </section>
  );
}
