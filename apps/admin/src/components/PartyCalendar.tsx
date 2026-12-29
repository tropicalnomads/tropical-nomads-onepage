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
    timelineHelp: 'Swipe or scroll sideways to see every month.',
    relationship: 'Party types',
    view: 'Party view',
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
    timelineHelp: 'Deslize ou role para o lado para ver todos os meses.',
    relationship: 'Tipos de festa',
    view: 'Visualização de festas',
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
    <main className="bookings-page px-4 py-6 md:px-8">
      <header className="bookings-hero flex flex-wrap items-end justify-between gap-4 max-sm:border max-sm:border-white/10 max-sm:bg-ozora-navy/60">
        <div>
          <h1 className="font-display text-3xl font-bold text-ozora-cream md:text-4xl">{text.title}</h1>
          <p className="mt-2 max-w-xl text-sm text-ozora-cream/70">{text.body}</p>
        </div>
        <AdminLink href="/bookings/parties/new" className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink max-sm:rounded-xl max-sm:text-center">{text.add}</AdminLink>
      </header>
      {notice === 'conflict' || notice === 'invalid' ? <p role="alert" className="mt-4 text-sm text-ozora-coral">{text[notice]}</p> : null}
      {notice === 'saved' ? <p role="status" className="mt-4 text-sm text-ozora-turquoise">{text.saved}</p> : null}
      {notice === 'imported' ? <p role="status" className="mt-4 text-sm text-ozora-turquoise">{text.importedNotice}: {added ?? '0'}. {text.updatedNotice}: {updated ?? '0'}.</p> : null}
      <nav aria-label={text.year} className="bookings-actions mt-4 flex flex-wrap gap-2 text-sm [--bookings-actions:3] max-sm:mt-3">
        {[year - 1, year, year + 1].map((item) => (
          <AdminLink key={item} href={`/bookings/parties?year=${item}`} aria-current={item === year ? 'page' : undefined} className={`rounded-full px-3 py-1 font-bold ${item === year ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/70 hover:bg-white/10 max-sm:bg-white/5'}`}>{item}</AdminLink>
        ))}
      </nav>
      <div className="mt-4 flex flex-wrap gap-3 max-sm:mt-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2">
        <label className="text-sm text-ozora-cream/80">{text.country}
          <NativeSelect value={country} onChange={(event) => setCountry(event.target.value)} className="mt-1 block rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream max-sm:w-full">
            <option value="all">{text.all}</option>
            {worldCountries.map(([iso, name]) => <option key={iso} value={iso}>{name}</option>)}
          </NativeSelect>
        </label>
        <label className="text-sm text-ozora-cream/80">{text.month}
          <NativeSelect value={month} onChange={(event) => setMonth(event.target.value)} className="mt-1 block rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream max-sm:w-full">
            <option value="all">{text.all}</option>
            {months.map((name, index) => <option key={index} value={String(index + 1)}>{name}</option>)}
          </NativeSelect>
        </label>
        <label className="text-sm text-ozora-cream/80 max-sm:col-span-full">{text.contact}
          <NativeSelect value={contact} onChange={(event) => setContact(event.target.value as ContactFilter)} className="mt-1 block rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-ozora-cream max-sm:w-full">
            {contactFilters.map((item) => <option key={item} value={item}>{contactFilterLabel(item, text)}</option>)}
          </NativeSelect>
        </label>
      </div>
      <ul aria-label={text.relationship} className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-ozora-cream/80 max-sm:mt-2 max-sm:grid max-sm:grid-cols-3 max-sm:gap-1.5">
        {sceneRelationships.map((relationship) => {
          const off = hidden.has(relationship);
          return (
            <li key={relationship}>
              <button
                type="button"
                aria-pressed={!off}
                aria-label={`${off ? text.show : text.hide} ${text[relationship]}`}
                onClick={() => setHidden((current) => toggleHidden(current, relationship))}
                className={`flex min-h-8 items-center gap-2 rounded-full px-1 py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow max-sm:w-full max-sm:justify-center max-sm:gap-1 max-sm:rounded-xl ${off ? 'text-ozora-cream/55 max-sm:border max-sm:border-white/10' : 'hover:bg-white/10 max-sm:bg-white/[0.07]'}`}
              >
                <span className={`h-3 w-8 shrink-0 rounded-full border max-sm:size-2.5 ${off ? `${outline[relationship]} bg-transparent` : `${tone[relationship]} border-transparent`}`} />
                {text[relationship]}
              </button>
            </li>
          );
        })}
      </ul>
      <div role="group" aria-label={text.view} className="bookings-actions mt-4 flex flex-wrap items-center gap-2 [--bookings-actions:2] max-sm:mt-2">
        {[false, true].map((value) => <button key={String(value)} type="button" aria-pressed={timeline === value} onClick={() => setTimeline(value)} className={`min-h-10 rounded-full px-4 text-sm font-bold ${timeline === value ? 'bg-ozora-yellow text-ozora-ink' : 'bg-white/10'}`}>{value ? text.timeline : text.list}</button>)}
      </div>
      {rows.length === 0 ? <p role="status" className="mt-6 text-sm text-ozora-cream/70 max-sm:mt-3">{text.empty}</p> : !timeline ? (
        <ul className="mt-4 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
          {rows.map((party) => <li key={party.id}>
            <AdminLink href={`/bookings/parties/${party.id}`} className="grid gap-1 px-4 py-3 hover:bg-white/5 max-sm:px-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center">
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
        <>
        <p className="mt-2 text-sm text-ozora-cream/70 sm:sr-only">{text.timelineHelp}</p>
        <div role="region" aria-label={`${text.timeline} ${year}`} tabIndex={0} className="bookings-timeline mt-4 overflow-x-auto rounded-3xl border border-white/10 max-sm:mt-2 max-sm:rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow">
          <div className="min-w-[72rem] max-sm:min-w-[54rem]">
            <div className="grid grid-cols-[18rem_minmax(0,1fr)] max-sm:grid-cols-[8rem_minmax(0,1fr)]">
              <div className="max-sm:sticky max-sm:left-0 max-sm:z-10 max-sm:bg-ozora-navy" />
              <div className="grid grid-cols-12 px-2 py-2 text-[11px] font-semibold uppercase text-ozora-cream/45">
                {months.map((name, index) => <span key={index}>{name}</span>)}
              </div>
              {rows.map((party) => {
                const span = barSpan(party.startsOn, party.endsOn, year);
                return (
                  <div key={party.id} className="contents">
                    <AdminLink href={`/bookings/parties/${party.id}`} className="truncate border-t border-white/10 px-4 py-3 font-semibold text-ozora-cream hover:bg-white/5 max-sm:sticky max-sm:left-0 max-sm:z-10 max-sm:border-r max-sm:bg-ozora-navy max-sm:px-2 max-sm:py-2 max-sm:text-sm max-sm:whitespace-normal">
                      {party.title}
                      <span className="block text-xs font-normal text-ozora-cream/75 sm:hidden">{party.city} · {shortRange(party.startsOn, party.endsOn, language)}</span>
                    </AdminLink>
                    <div className="relative border-t border-white/10">
                      <div className="absolute inset-0 grid grid-cols-12">{Array.from({ length: 12 }, (_, index) => <span key={index} className="border-l border-white/5" />)}</div>
                      {span ? (
                        <>
                          <AdminLink href={`/bookings/parties/${party.id}`} className="absolute inset-0 sm:hidden">
                            <span className="sr-only">{party.title} · {shortRange(party.startsOn, party.endsOn, language)}</span>
                            <span aria-hidden="true" className={`absolute top-1/2 h-3 -translate-y-1/2 rounded-sm ${tone[party.relationship]}`} style={{ left: `${span.left}%`, width: `${Math.max(span.width, 1.4)}%` }} />
                          </AdminLink>
                          <AdminLink href={`/bookings/parties/${party.id}`} className={`absolute top-2 flex h-6 items-center overflow-hidden rounded-full px-2 text-[11px] font-bold text-ozora-ink max-sm:hidden ${tone[party.relationship]}`} style={{ left: `${span.left}%`, width: `${Math.max(span.width, 1.4)}%` }}>
                            <span className="truncate">{party.city} · {shortRange(party.startsOn, party.endsOn, language)}</span>
                          </AdminLink>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </>
      )}
      {visible.length > shown && <button type="button" onClick={() => setShown(shown + limit)} className="mt-3 min-h-10 rounded-full border border-white/20 px-4 text-sm font-bold">{text.more} ({shown}/{visible.length})</button>}
      <BookingsMutationForm className="bookings-card mt-8 max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-5 max-sm:mt-4">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.importTitle}</h2>
        <p className="mt-2 text-sm text-ozora-cream/70">{text.importBody}</p>
        <input type="hidden" name="intent" value="import-goabase" />
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="returnTo" value={`/bookings/parties?year=${year}`} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm text-ozora-cream/80">{text.from}<span className="bookings-date"><input className="mt-1 block w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2" type="date" name="from" required defaultValue={`${year}-01-01`} /></span></label>
          <label className="min-w-0 text-sm text-ozora-cream/80">{text.to}<span className="bookings-date"><input className="mt-1 block w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2" type="date" name="to" required defaultValue={`${year}-12-31`} /></span></label>
        </div>
        <footer className="bookings-actions tn-form-actions mt-4 flex justify-end">
          <MutationSubmit className="min-h-11 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.import}</MutationSubmit>
        </footer>
      </BookingsMutationForm>
      <ContactFillPanel version={version} />
      <ContactLeadReview leads={leads} parties={parties} version={version} year={year} />
    </main>
  );
}
