'use client';

import type { ContactLead, SceneParty } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { bookingsFormAction } from '../bookings-actions';

const copy = {
  en: {
    title: 'Review found contacts',
    body: 'These came from a public page. Approve to fill an empty field. Reject to leave the party unchanged.',
    approve: 'Approve',
    reject: 'Reject',
    source: 'Source',
    email: 'Email',
    instagram: 'Instagram',
  },
  pt: {
    title: 'Revisar contatos encontrados',
    body: 'Estes vieram de uma página pública. Aprove para preencher um campo vazio. Recuse para deixar a festa como está.',
    approve: 'Aprovar',
    reject: 'Recusar',
    source: 'Fonte',
    email: 'E-mail',
    instagram: 'Instagram',
  },
} as const;

export function ContactLeadReview({
  leads,
  parties,
  version,
  year,
}: {
  leads: readonly ContactLead[];
  parties: readonly SceneParty[];
  version: number;
  year: number;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  if (leads.length === 0) {
    return null;
  }
  return (
    <section className="mt-8 max-w-3xl rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <h2 className="font-display text-xl font-bold text-ozora-cream">{text.title}</h2>
      <p className="mt-2 text-sm text-ozora-cream/70">{text.body}</p>
      <ul className="mt-4 divide-y divide-white/10">
        {leads.map((lead) => {
          const party = parties.find((item) => item.id === lead.partyId);
          return (
            <li key={lead.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div>
                <p className="font-bold text-ozora-cream">{party?.title ?? lead.partyId}</p>
                <p className="mt-1 text-sm text-ozora-cream/75">{[lead.email ? `${text.email}: ${lead.email}` : '', lead.instagram ? `${text.instagram}: ${lead.instagram}` : ''].filter(Boolean).join(' · ')}</p>
                <a href={lead.sourceUrl} className="mt-1 inline-block text-sm font-semibold text-ozora-turquoise hover:underline">{text.source}</a>
              </div>
              <div className="flex flex-wrap gap-2">
                <form action={bookingsFormAction}>
                  <input type="hidden" name="intent" value="approve-contact-lead" />
                  <input type="hidden" name="version" value={version} />
                  <input type="hidden" name="id" value={lead.id} />
                  <input type="hidden" name="returnTo" value={`/bookings/parties?year=${year}`} />
                  <button type="submit" className="min-h-10 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.approve}</button>
                </form>
                <form action={bookingsFormAction}>
                  <input type="hidden" name="intent" value="reject-contact-lead" />
                  <input type="hidden" name="version" value={version} />
                  <input type="hidden" name="id" value={lead.id} />
                  <input type="hidden" name="returnTo" value={`/bookings/parties?year=${year}`} />
                  <button type="submit" className="min-h-10 rounded-full border border-white/20 px-4 py-2 text-sm font-bold">{text.reject}</button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
