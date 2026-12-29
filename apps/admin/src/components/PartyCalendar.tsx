'use client';

import { useMemo, useState } from 'react';
import { barSpan, rangesOverlap, sceneRelationships, worldCountries, type ContactLead, type SceneParty, type SceneRelationship } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { BookingsMutationForm, MutationSubmit } from './AdminMutationForm';
import { contactFilters, partyMatchesContactFilter, type ContactFilter } from '../bookings-contact-filters';
import { monthBounds, monthNames, shortRange } from '../bookings-format';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { ContactFillPanel } from './ContactFillPanel';
import { ContactLeadReview } from './ContactLeadReview';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    title: 'Parties',
    body: 'Your shows, friend crews, worldwide festivals, and parties imported from Goabase.',
    add: 'Add a friend party',
    year: 'Year',
    country: 'Country',
    month: 'Month',
    all: 'All',
    contact: 'Contact',
    contactAll: 'All contacts',
    has: 'Has email or Instagram',
    missingEmail: 'Missing email',
    missingInstagram: 'Missing Instagram',
    review: 'Needs review',
    instagram: 'Instagram',
    ours: 'Ours',
    friend: 'Friend',
    imported: 'Imported',
    hide: 'Hide',
    show: 'Show',
    empty: 'No parties match these filters.',
    more: 'Show more parties',
    list: 'List',
    timeline: 'Timeline',
    importTitle: 'Import from Goabase',
    importBody: 'Upcoming psychedelic parties in Europe whose dates fall in this window. Running it again updates those rows and keeps contacts you already typed.',
    from: 'From',
    to: 'To',
    import: 'Import',
    importedNotice: 'Imported',
    updatedNotice: 'updated',
    conflict: 'This list changed while you were editing. Look again and retry.',
    invalid: 'That could not be saved. Check the dates and try again.',
    saved: 'Saved.',
  },
  pt: {
    title: 'Festas',
    body: 'As nossas, as de amigos, festivais pelo mundo e as importadas do Goabase.',
    add: 'Adicionar festa de amigo',
    year: 'Ano',
    country: 'País',
    month: 'Mês',
    all: 'Todos',
    contact: 'Contato',
    contactAll: 'Todos os contatos',
    has: 'Tem e-mail ou Instagram',
    missingEmail: 'Sem e-mail',
    missingInstagram: 'Sem Instagram',
    review: 'Precisa de revisão',
    instagram: 'Instagram',
    ours: 'Nossa',
    friend: 'Amigo',
    imported: 'Importada',
    hide: 'Ocultar',
    show: 'Mostrar',
    empty: 'Nenhuma festa com esses filtros.',
    more: 'Mostrar mais festas',
    list: 'Lista',
    timeline: 'Linha do tempo',
    importTitle: 'Importar do Goabase',
    importBody: 'Festas psicodélicas na Europa com data nesta janela. Rodar de novo atualiza essas linhas e mantém os contatos que você preencheu.',
    from: 'De',
    to: 'Até',
    import: 'Importar',
    importedNotice: 'Importadas',
    updatedNotice: 'atualizadas',
    conflict: 'A lista mudou enquanto você editava. Confira e tente de novo.',
    invalid: 'Não foi possível salvar. Confira as datas e tente de novo.',
    saved: 'Salvo.',
  },
} as const;

const limit = 150;
const tone = { ours: 'bg-ozora-turquoise', friend: 'bg-ozora-yellow', imported: 'bg-ozora-cream' } as const;
const outline = { ours: 'border-ozora-turquoise', friend: 'border-ozora-yellow', imported: 'border-ozora-cream' } as const;

function contactFilterLabel(filter: ContactFilter, text: (typeof copy)[keyof typeof copy]): string {
  switch (filter) {
    case 'all':
      return text.contactAll;
    case 'has':
      return text.has;
    case 'missing-email':
      return text.missingEmail;
    case 'missing-instagram':
      return text.missingInstagram;
    case 'review':
      return text.review;
    default: {
      const unexpected: never = filter;
      return unexpected;
    }
  }
}

function toggleHidden(current: ReadonlySet<SceneRelationship>, relationship: SceneRelationship): Set<SceneRelationship> {
  const next = new Set(current);
  if (next.has(relationship)) {
    next.delete(relationship);
  } else {
    next.add(relationship);
  }
  return next;
}

export function PartyCalendar({
  parties,
  leads,
  version,
  year,
  notice,
  added,
  updated,
}: {
  parties: readonly SceneParty[];
  leads: readonly ContactLead[];
  version: number;
  year: number;
  notice?: string;
  added?: string;
  updated?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const [country, setCountry] = useState('all');
  const [month, setMonth] = useState('all');
  const [contact, setContact] = useState<ContactFilter>('all');
  const [hidden, setHidden] = useState<ReadonlySet<SceneRelationship>>(() => new Set());
  const [timeline, setTimeline] = useState(false);
  const [shown, setShown] = useState(limit);
  const months = monthNames(language);
  const visible = useMemo(() => {
    return parties.filter((party) => {
      if (!rangesOverlap(party.startsOn, party.endsOn, `${year}-01-01`, `${year}-12-31`)) {
        return false;
      }
      if (country !== 'all' && party.isoCountry !== country) {
        return false;
      }
      if (month !== 'all') {
        const bounds = monthBounds(year, Number(month));
        if (!rangesOverlap(party.startsOn, party.endsOn, bounds.start, bounds.end)) {
          return false;
        }
      }
      if (!partyMatchesContactFilter(party, contact, leads)) {
        return false;
      }
      if (hidden.has(party.relationship)) {
        return false;
      }
      return true;
    });
  }, [parties, leads, year, country, month, contact, hidden]);
  const rows = visible.slice(0, shown);
  return (
    <main className="px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-ozora-cream md:text-4xl">{text.title}</h1>
          <p className="mt-2 max-w-xl text-sm text-ozora-cream/70">{text.body}</p>
        </div>
        <AdminLink href="/bookings/parties/new" className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.add}</AdminLink>
      </div>
      {notice === 'conflict' || notice === 'invalid' ? <p role="alert" className="mt-4 text-sm text-ozora-coral">{text[notice]}</p> : null}
      {notice === 'saved' ? <p role="status" className="mt-4 text-sm text-ozora-turquoise">{text.saved}</p> : null}
      {notice === 'imported' ? <p role="status" className="mt-4 text-sm text-ozora-turquoise">{text.importedNotice}: {added ?? '0'}. {text.updatedNotice}: {updated ?? '0'}.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {[year - 1, year, year + 1].map((item) => (
          <AdminLink key={item} href={`/bookings/parties?year=${item}`} aria-current={item === year ? 'page' : undefined} className={`rounded-full px-3 py-1 font-bold ${item === year ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/70 hover:bg-white/10'}`}>{item}</AdminLink>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="text-sm text-ozora-cream/80">{text.country}
          <NativeSelect value={country} onChange={(event) => setCountry(event.target.value)} className="mt-1 block rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream">
            <option value="all">{text.all}</option>
            {worldCountries.map(([iso, name]) => <option key={iso} value={iso}>{name}</option>)}
          </NativeSelect>
        </label>
        <label className="text-sm text-ozora-cream/80">{text.month}
          <NativeSelect value={month} onChange={(event) => setMonth(event.target.value)} className="mt-1 block rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream">
            <option value="all">{text.all}</option>
            {months.map((name, index) => <option key={index} value={String(index + 1)}>{name}</option>)}
          </NativeSelect>
        </label>
        <label className="text-sm text-ozora-cream/80">{text.contact}
          <NativeSelect value={contact} onChange={(event) => setContact(event.target.value as ContactFilter)} className="mt-1 block rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream">
            {contactFilters.map((item) => <option key={item} value={item}>{contactFilterLabel(item, text)}</option>)}
          </NativeSelect>
        </label>
      </div>
      <ul className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-ozora-cream/80">
        {sceneRelationships.map((relationship) => {
          const off = hidden.has(relationship);
          return (
            <li key={relationship}>
              <button
                type="button"
                aria-pressed={!off}
                aria-label={`${off ? text.show : text.hide} ${text[relationship]}`}
                onClick={() => setHidden((current) => toggleHidden(current, relationship))}
                className={`flex min-h-8 items-center gap-2 rounded-full px-1 py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow ${off ? 'text-ozora-cream/40' : 'hover:bg-white/10'}`}
              >
                <span className={`h-3 w-8 rounded-full border ${off ? `${outline[relationship]} bg-transparent` : `${tone[relationship]} border-transparent`}`} />
                {text[relationship]}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {[false, true].map((value) => <button key={String(value)} type="button" aria-pressed={timeline === value} onClick={() => setTimeline(value)} className={`min-h-10 rounded-full px-4 text-sm font-bold ${timeline === value ? 'bg-ozora-yellow text-ozora-ink' : 'bg-white/10'}`}>{value ? text.timeline : text.list}</button>)}
      </div>
      {rows.length === 0 ? <p className="mt-6 text-sm text-ozora-cream/70">{text.empty}</p> : !timeline ? (
        <ul className="mt-4 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
          {rows.map((party) => <li key={party.id}>
            <AdminLink href={`/bookings/parties/${party.id}`} className="grid gap-1 px-4 py-3 hover:bg-white/5 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center">
              <span className="text-sm text-ozora-cream/75">{shortRange(party.startsOn, party.endsOn, language)}</span>
              <span>
                <span className="block font-bold">{party.title}</span>
                <span className="text-sm text-ozora-cream/65">{party.city}, {party.country}</span>
                {party.contact?.email || party.contact?.instagram ? <span className="mt-1 block text-xs text-ozora-turquoise">{[party.contact.email, party.contact.instagram].filter(Boolean).join(' · ')}</span> : null}
              </span>
              <span className="inline-flex items-center gap-2 text-xs"><i aria-hidden="true" className={`size-2 rounded-full ${tone[party.relationship]}`} />{text[party.relationship]}</span>
            </AdminLink>
          </li>)}
        </ul>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-3xl border border-white/10">
          <div className="min-w-[72rem]">
            <div className="grid grid-cols-[18rem_minmax(0,1fr)]">
              <div />
              <div className="grid grid-cols-12 px-2 py-2 text-[11px] font-semibold uppercase text-ozora-cream/45">
                {months.map((name, index) => <span key={index}>{name}</span>)}
              </div>
              {rows.map((party) => {
                const span = barSpan(party.startsOn, party.endsOn, year);
                return (
                  <div key={party.id} className="contents">
                    <AdminLink href={`/bookings/parties/${party.id}`} className="truncate border-t border-white/10 px-4 py-3 font-semibold text-ozora-cream hover:bg-white/5">{party.title}</AdminLink>
                    <div className="relative border-t border-white/10">
                      <div className="absolute inset-0 grid grid-cols-12">{Array.from({ length: 12 }, (_, index) => <span key={index} className="border-l border-white/5" />)}</div>
                      {span ? (
                        <AdminLink href={`/bookings/parties/${party.id}`} className={`absolute top-2 flex h-6 items-center overflow-hidden rounded-full px-2 text-[11px] font-bold text-ozora-ink ${tone[party.relationship]}`} style={{ left: `${span.left}%`, width: `${Math.max(span.width, 1.4)}%` }}>
                          <span className="truncate">{party.city} · {shortRange(party.startsOn, party.endsOn, language)}</span>
                        </AdminLink>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {visible.length > shown && <button type="button" onClick={() => setShown(shown + limit)} className="mt-3 min-h-10 rounded-full border border-white/20 px-4 text-sm font-bold">{text.more} ({shown}/{visible.length})</button>}
      <BookingsMutationForm className="mt-8 max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.importTitle}</h2>
        <p className="mt-2 text-sm text-ozora-cream/70">{text.importBody}</p>
        <input type="hidden" name="intent" value="import-goabase" />
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="returnTo" value={`/bookings/parties?year=${year}`} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-ozora-cream/80">{text.from}<input className="mt-1 block w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2" type="date" name="from" required defaultValue={`${year}-01-01`} /></label>
          <label className="text-sm text-ozora-cream/80">{text.to}<input className="mt-1 block w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2" type="date" name="to" required defaultValue={`${year}-12-31`} /></label>
        </div>
        <footer className="tn-form-actions mt-4 flex justify-end">
          <MutationSubmit className="min-h-11 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.import}</MutationSubmit>
        </footer>
      </BookingsMutationForm>
      <ContactFillPanel version={version} />
      <ContactLeadReview leads={leads} parties={parties} version={version} year={year} />
    </main>
  );
}
