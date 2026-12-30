'use client';

import { useState } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { inviteDoorAction, revokeDoorAction } from '../door-actions';
import { useMutationLock } from './AdminMutationForm';
import { PendingLabel } from './AdminPending';
import { AdminLink } from './AdminLink';

export interface PortariaInviteRow {
  id: string;
  email: string;
}

const labels = {
  en: {
    phase: 'Before and during the event',
    title: 'Door staff & check-in',
    help: 'Invite staff to scan tickets for this event, or open the check-in desk.',
    checkIn: 'Open check-in desk',
    access: 'Invited staff',
    email: 'Staff email',
    add: 'Send invite',
    remove: 'Revoke access',
    empty: 'Nobody is invited yet.',
    failed: 'The change was not saved.',
    draft: 'Publish the event before inviting door staff.',
    unavailable: 'The check-in desk is available for events using Tropical Nomads ticketing.',
  },
  pt: {
    phase: 'Antes e durante o evento',
    title: 'Equipe da porta e check-in',
    help: 'Convide a equipe para validar ingressos deste evento ou abra a mesa de check-in.',
    checkIn: 'Abrir mesa de check-in',
    access: 'Equipe convidada',
    email: 'E-mail da equipe',
    add: 'Enviar convite',
    remove: 'Revogar acesso',
    empty: 'Ninguém foi convidado ainda.',
    failed: 'A alteração não foi salva.',
    draft: 'Publique o evento antes de convidar a equipe da porta.',
    unavailable: 'O check-in está disponível para eventos com ingressos da Tropical Nomads.',
  },
} satisfies Record<Locale, Record<string, string>>;

export function PortariaInvites({
  partyId,
  published,
  enabled,
  invites,
}: {
  partyId: string;
  published: boolean;
  enabled: boolean;
  invites: readonly PortariaInviteRow[];
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const { active, run } = useMutationLock<string>();
  const pending = active !== null;

  function invite() {
    return run('invite', async () => {
      setNotice('');
      try {
        const result = await inviteDoorAction(partyId, email);
        if (result.ok) setEmail('');
        else setNotice(text.failed);
      } catch {
        setNotice(text.failed);
      }
    });
  }

  function revoke(inviteId: string) {
    return run(`revoke:${inviteId}`, async () => {
      setNotice('');
      try {
        const result = await revokeDoorAction(partyId, inviteId);
        if (!result.ok) setNotice(text.failed);
      } catch {
        setNotice(text.failed);
      }
    });
  }

  return (
    <section aria-labelledby="door-staff" className="min-w-0 overflow-hidden rounded-[2rem] border border-ozora-turquoise/25 bg-ozora-navy/55 max-md:rounded-2xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 bg-ozora-turquoise/[0.05] p-5 md:px-6 max-md:gap-3 max-md:p-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-ozora-turquoise">{text.phase}</p>
          <h2 id="door-staff" className="mt-1 font-display text-xl font-bold text-ozora-cream">{text.title}</h2>
          <p className="mt-1 text-sm text-ozora-cream/70">{!published ? text.draft : enabled ? text.help : text.unavailable}</p>
        </div>
        {enabled ? (
          <AdminLink href={`/check-in?event=${encodeURIComponent(partyId)}`} className="rounded-full border border-ozora-turquoise/40 px-4 py-2 text-sm font-bold text-ozora-turquoise hover:bg-ozora-turquoise/10 max-md:flex max-md:min-h-11 max-md:w-full max-md:items-center max-md:justify-center max-md:rounded-xl max-md:text-center">
            {text.checkIn}
          </AdminLink>
        ) : null}
      </header>
      <div className="p-5 md:px-6 max-md:p-3">
        <h3 className="text-sm font-bold text-ozora-cream">{text.access} <span className="text-ozora-cream/60">({invites.length})</span></h3>
        {invites.length ? (
          <ul className="mt-3 flex flex-col gap-2">
            {invites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-1.5 max-md:rounded-xl max-md:px-2 max-md:py-1">
                <span className="min-w-0 [overflow-wrap:anywhere] text-sm text-ozora-cream">{invite.email}</span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void revoke(invite.id)}
                  aria-label={`${text.remove}: ${invite.email}`}
                  className="shrink-0 rounded-full px-3 py-2 text-xs font-medium text-ozora-coral hover:bg-ozora-coral/10 disabled:opacity-50 max-md:min-h-11 max-md:rounded-xl max-md:px-2"
                >
                  <PendingLabel pending={active === `revoke:${invite.id}`}>{text.remove}</PendingLabel>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-ozora-cream/65">{text.empty}</p>}
        {enabled ? (
          <form
            className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              void invite();
            }}
          >
            <label className="min-w-0 flex-1 text-xs font-semibold text-ozora-cream/75" htmlFor="portaria-email">
              {text.email}
              <input
                id="portaria-email"
                type="email"
                required
                disabled={active === 'invite'}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 block h-11 w-full rounded-xl border border-white/15 bg-ozora-navy px-3 text-base text-ozora-cream"
              />
            </label>
            <button type="submit" disabled={pending} className="h-11 rounded-full bg-ozora-yellow px-5 text-sm font-bold text-ozora-ink disabled:opacity-50 max-md:h-auto max-md:min-h-11 max-md:rounded-xl max-md:py-2">
              <PendingLabel pending={active === 'invite'}>{text.add}</PendingLabel>
            </button>
          </form>
        ) : null}
        {notice !== '' ? <p role="alert" className="mt-3 text-sm text-ozora-coral">{notice}</p> : null}
      </div>
    </section>
  );
}
