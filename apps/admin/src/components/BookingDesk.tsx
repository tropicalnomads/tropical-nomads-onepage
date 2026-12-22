'use client';

import { useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import {
  directContact,
  europeanCountries,
  suggestForTour,
  tourWindow,
  type BoardArtist,
  type BookingsDesk,
  type PitchStatus,
  type SceneParty,
  type Suggestion,
  type Tour,
  type TourSuggestions,
} from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { artistGroupLabels, type ArtistGroup } from '../artist-groups';
import { bookingsFormAction } from '../bookings-actions';
import { shortRange, tourDateRange } from '../bookings-format';
import type { RosterGig } from '../bookings-gigs';
import { artistCommitments, dateConflict } from '../bookings-logistics';
import { deliveredMailIndex, partyEmail, partyMailState, partyMailedAt, type MailSendRef, type PartyMailState } from '../bookings-outreach';
import { ArtistAvatar } from './ArtistAvatar';
import { DeleteTourButton } from './DeleteTourButton';
import { TourForm } from './TourForm';
import { NativeSelect } from '@web/components/ui/NativeSelect';

const field = 'mt-1 block w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-sm text-ozora-cream';
const label = 'block text-sm text-ozora-cream/80';

const copy = {
  en: {
    back: 'Gig agenda',
    nextGig: 'Next gig',
    noNextGig: 'No upcoming gig on the agenda.',
    viewGigs: 'View gig agenda',
    parties: 'Parties',
    artists: 'Artists',
    profile: 'Artist profile',
    newTour: 'New tour',
    editTour: 'Edit tour',
    tourBack: 'All tours',
    tourIntro: 'Pick an artist and set their Europe window. You’ll get matching parties as soon as you save.',
    route: 'Travel notes',
    filterCountry: 'Filter by country',
    allCountries: 'All countries',
    freeDates: 'Hide date conflicts',
    overlap: 'Overlaps a confirmed gig',
    filteredEmpty: 'No parties match these filters.',
    manage: 'Manage bookings',
    tours: 'Tours',
    noTours: 'No tour yet. Add the months they will be in Europe.',
    suggestions: 'Parties that fit',
    suggestionsBody: 'Friends first, then our own shows, then imported parties you can actually reach.',
    already: 'Already on the bill',
    booked: 'Booked',
    open: 'Not contacted',
    talking: 'Contacted',
    passed: 'Passed',
    emailed: 'Email sent',
    unsent: 'No email sent',
    noEmail: 'No email on file',
    writeEmail: 'Write email',
    outreach: 'Outreach',
    allOutreach: 'All parties',
    clearStatus: 'Click again to clear',
    friend: 'Friend',
    ours: 'Our party',
    contact: 'Has a contact',
    link: 'Goabase link',
    email: 'Email',
    instagram: 'Instagram',
    none: 'No party in this window yet.',
    artist: 'Artist',
    from: 'From',
    to: 'To',
    precision: 'How sure',
    month: 'Whole months',
    dates: 'Exact dates',
    availability: 'Availability',
    available: 'Available for gigs',
    closed: 'Dates locked',
    note: 'Note',
    save: 'Save',
    title: 'Party',
    city: 'City',
    country: 'Country',
    organizer: 'Organizer',
    contactName: 'Contact name',
    addFriend: 'Add a friend party',
    editFriend: 'Friend party',
    ourParty: 'Our party',
    importedParty: 'Imported party',
    page: 'Goabase page',
    lineup: 'Lineup',
    conflict: 'This changed while you were editing. Look again and retry.',
    invalid: 'That could not be saved. Check the fields and try again.',
    saved: 'Saved.',
  },
  pt: {
    back: 'Agenda de gigs',
    nextGig: 'Próxima gig',
    noNextGig: 'Nenhuma próxima gig na agenda.',
    viewGigs: 'Ver agenda de gigs',
    parties: 'Festas',
    artists: 'Artistas',
    profile: 'Perfil do artista',
    newTour: 'Nova tour',
    editTour: 'Editar tour',
    tourBack: 'Todas as tours',
    tourIntro: 'Escolha o artista e as datas na Europa. Assim que salvar, você verá as festas que cabem na janela.',
    route: 'Notas de viagem',
    filterCountry: 'Filtrar por país',
    allCountries: 'Todos os países',
    freeDates: 'Ocultar conflitos de datas',
    overlap: 'Coincide com uma apresentação confirmada',
    filteredEmpty: 'Nenhuma festa com esses filtros.',
    manage: 'Gerenciar bookings',
    tours: 'Tours',
    noTours: 'Ainda sem tour. Coloque os meses em que a pessoa estará na Europa.',
    suggestions: 'Festas que cabem',
    suggestionsBody: 'Amigos primeiro, depois as nossas, depois as importadas com quem dá para falar.',
    already: 'Já está no lineup',
    booked: 'Fechada',
    open: 'Sem contato',
    talking: 'Contatado',
    passed: 'Dispensada',
    emailed: 'E-mail enviado',
    unsent: 'E-mail não enviado',
    noEmail: 'Sem e-mail',
    writeEmail: 'Escrever e-mail',
    outreach: 'Contato',
    allOutreach: 'Todas as festas',
    clearStatus: 'Clique de novo para limpar',
    friend: 'Amigo',
    ours: 'Festa nossa',
    contact: 'Tem contato',
    link: 'Link do Goabase',
    email: 'E-mail',
    instagram: 'Instagram',
    none: 'Nenhuma festa nesta janela ainda.',
    artist: 'Artista',
    from: 'De',
    to: 'Até',
    precision: 'Quão certo',
    month: 'O mês inteiro',
    dates: 'Datas exatas',
    availability: 'Disponibilidade',
    available: 'Pode tocar',
    closed: 'Datas fechadas',
    note: 'Nota',
    save: 'Salvar',
    title: 'Festa',
    city: 'Cidade',
    country: 'País',
    organizer: 'Organizador',
    contactName: 'Nome do contato',
    addFriend: 'Adicionar festa de amigo',
    editFriend: 'Festa de amigo',
    ourParty: 'Festa nossa',
    importedParty: 'Festa importada',
    page: 'Página no Goabase',
    lineup: 'Lineup',
    conflict: 'Isso mudou enquanto você editava. Confira e tente de novo.',
    invalid: 'Não foi possível salvar. Confira os campos e tente de novo.',
    saved: 'Salvo.',
  },
} as const;

type Text = (typeof copy)[keyof typeof copy];
type Scene = { desk: BookingsDesk; parties: readonly SceneParty[] };
type OutreachFilter = 'all' | 'uncontacted' | 'contacted' | 'emailed' | 'unsent';

export function ArtistDesk({ artist, profile, tours, tourId, today, notice, gigCount, nextGig }: {
  artist: BoardArtist & { group: ArtistGroup }; profile?: { photo?: string }; tours: readonly Tour[]; tourId?: string; today: string; notice?: string; gigCount: number; nextGig?: RosterGig;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const selected = tours.find((tour) => tour.id === tourId) ?? tours.find((tour) => tourWindow(tour).endsOn >= today) ?? tours[0];
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 md:px-8">
      <a href="/bookings/artists" className="w-fit text-sm font-semibold text-ozora-turquoise hover:underline">← {text.artists}</a>
      <Notice notice={notice} text={text} />
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/15 to-ozora-navy p-5">
        <div className="flex min-w-0 items-center gap-4">
          <ArtistAvatar name={artist.name} photo={profile?.photo} className="size-16 rounded-2xl text-2xl sm:size-24" />
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-ozora-turquoise">{artistGroupLabels[language][artist.group]}</p>
            <h1 className="break-words font-display text-3xl font-bold text-ozora-cream md:text-4xl">{artist.name}</h1>
            <p className="mt-1 text-sm text-ozora-cream/75">{artist.genres.join(' · ')}</p>
            {profile && <a href={`/admin/artists/${encodeURIComponent(artist.id)}`} className="mt-2 inline-block text-sm font-semibold text-ozora-turquoise hover:underline">{text.profile}</a>}
          </div>
        </div>
        {profile && <a href={`/bookings/tours/new?artist=${encodeURIComponent(artist.id)}`} className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.newTour}</a>}
      </header>
      <section className="rounded-2xl border border-white/10 bg-ozora-navy/70 p-4">
        <h2 className="font-display text-xl font-bold">{text.nextGig}</h2>
        {nextGig ? <div className="mt-2">
          <a href={nextGig.href} className="font-semibold hover:text-ozora-turquoise hover:underline">{nextGig.title}</a>
          <p className="text-sm text-ozora-cream/75">{[tourDateRange(nextGig.startsOn, nextGig.endsOn, 'dates', language), nextGig.city, nextGig.country].filter(Boolean).join(' · ')}</p>
        </div> : <p className="mt-2 text-sm text-ozora-cream/75">{text.noNextGig}</p>}
        {gigCount > 0 && <a href={`/bookings?artist=${encodeURIComponent(artist.id)}`} className="mt-3 inline-block text-sm font-bold text-ozora-turquoise hover:underline">{text.viewGigs} ({gigCount})</a>}
      </section>
      <section>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.tours}</h2>
        {tours.length === 0 ? <p className="mt-2 text-sm text-ozora-cream/70">{text.noTours}</p> : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {tours.map((tour) => {
              const window = tourWindow(tour);
              const current = tour.id === selected?.id;
              return (
                <li key={tour.id}>
                  <a href={`/bookings/tours/${tour.id}`} className={`inline-block rounded-full px-3 py-2 text-sm font-bold ${current ? 'bg-ozora-yellow text-ozora-ink' : 'bg-white/10 text-ozora-cream'}`}>
                    {tourDateRange(window.startsOn, window.endsOn, tour.precision, language)} · {text.manage}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

export function TourDesk({
  tour,
  artists,
  artist,
  scene,
  sends = [],
  presetArtistId,
  notice,
}: {
  tour?: Tour;
  artists: readonly (BoardArtist & { group?: ArtistGroup })[];
  artist?: BoardArtist;
  scene: Scene;
  sends?: readonly MailSendRef[];
  presetArtistId?: string;
  notice?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const suggestions = tour && artist ? suggestForTour(tour, scene.parties, scene.desk.pitches, artist.name) : undefined;
  const window = tour ? tourWindow(tour) : undefined;
  const commitments = artist ? artistCommitments(scene.desk, scene.parties, artist) : [];
  const form = <TourForm tour={tour} artists={artists} presetArtistId={presetArtistId} version={scene.desk.version} />;
  return (
    <main className={`mx-auto flex w-full flex-col gap-6 px-4 py-6 md:px-8 ${tour ? 'max-w-6xl' : 'max-w-2xl'}`}>
      <a href="/bookings/tours" className="w-fit text-sm font-semibold text-ozora-turquoise hover:underline">← {text.tourBack}</a>
      <Notice notice={notice} text={text} />
      <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/10 to-ozora-navy p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-bold text-ozora-cream">{tour ? artist?.name ?? tour.artistId : text.newTour}</h1>
            <p className="mt-2 text-sm text-ozora-cream/75">{tour && window ? `${tourDateRange(window.startsOn, window.endsOn, tour.precision, language)} · ${tour.availability === 'open' ? text.available : text.closed}` : text.tourIntro}</p>
            {artist && <a className="mt-3 inline-block text-sm text-ozora-turquoise hover:underline" href={`/bookings/artists/${artist.id}`}>{text.profile}</a>}
          </div>
          {tour ? <DeleteTourButton tourId={tour.id} version={scene.desk.version} title={artist?.name ?? tour.artistId} /> : null}
        </div>
      </header>
      {tour && suggestions ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <aside className="rounded-2xl border border-white/10 bg-ozora-navy/60 p-4 lg:col-start-2 lg:row-start-1">
            {tour.note && <><h2 className="font-bold">{text.route}</h2><p className="my-2 whitespace-pre-wrap break-words text-sm text-ozora-cream/75">{tour.note}</p></>}
            <details open={notice === 'invalid' || notice === 'conflict' ? true : undefined}><summary className="cursor-pointer py-2 text-sm font-bold text-ozora-yellow">{text.editTour}</summary>{form}</details>
          </aside>
          <SuggestionList text={text} suggestions={suggestions} commitments={commitments} version={scene.desk.version} tourId={tour.id} returnTo={`/bookings/tours/${tour.id}`} language={language} sends={sends} />
        </div>
      ) : form}
    </main>
  );
}

export function PartyDesk({ party, version, notice }: { party?: SceneParty; version: number; notice?: string }) {
  const { language } = useLanguage();
  const text = copy[language];
  const relationship = party?.relationship ?? 'friend';
  const heading = relationship === 'ours' ? text.ourParty : relationship === 'imported' ? text.importedParty : party ? text.editFriend : text.addFriend;
  const intent = relationship === 'ours' ? 'save-note' : relationship === 'imported' ? 'save-imported-contact' : 'save-friend';
  const href = instagramHref(party?.contact?.instagram);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6 md:px-8">
      <a href="/bookings/parties" className="text-sm font-semibold text-ozora-turquoise hover:underline">{text.parties}</a>
      <Notice notice={notice} text={text} />
      <header className="rounded-3xl border border-white/10 bg-ozora-navy/60 p-5">
        {party && <p className="mb-1 text-xs font-bold uppercase text-ozora-yellow">{heading}</p>}
        <h1 className="font-display text-3xl font-bold text-ozora-cream">{party?.title ?? heading}</h1>
        {party && <p className="mt-2 text-sm text-ozora-cream/75">{party.city}, {party.country} · {shortRange(party.startsOn, party.endsOn, language)}{party.organizer ? ` · ${party.organizer}` : ''}</p>}
        {party && party.lineupNames.length > 0 ? <p className="mt-3 text-sm text-ozora-cream"><span className="font-semibold text-ozora-turquoise">{text.lineup}: </span>{party.lineupNames.join(' · ')}</p> : null}
      </header>
      {party?.sourceUrl?.startsWith('https://') ? <a href={party.sourceUrl} className="text-sm font-semibold text-ozora-turquoise hover:underline">{text.page}</a> : null}
      <form action={bookingsFormAction} className="grid gap-3">
        <input type="hidden" name="intent" value={intent} />
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="returnTo" value={party ? `/bookings/parties/${party.id}` : '/bookings/parties/new'} />
        {party?.catalogPartyId ? <input type="hidden" name="catalogPartyId" value={party.catalogPartyId} /> : null}
        {party && relationship !== 'friend' ? <input type="hidden" name="id" value={party.id} /> : null}
        {relationship === 'friend' ? (
          <>
            {party ? <input type="hidden" name="id" value={party.id} /> : null}
            <label className={label}>{text.title}<input className={field} name="title" required maxLength={160} defaultValue={party?.title} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>{text.from}<input className={field} type="date" name="startsOn" required defaultValue={party?.startsOn} /></label>
              <label className={label}>{text.to}<input className={field} type="date" name="endsOn" required defaultValue={party?.endsOn} /></label>
            </div>
            <label className={label}>{text.city}<input className={field} name="city" required maxLength={80} defaultValue={party?.city} /></label>
            <label className={label}>{text.country}
              <NativeSelect className={field} name="isoCountry" defaultValue={party?.isoCountry ?? 'DE'}>
                {europeanCountries.map(([iso, name]) => <option key={iso} value={iso}>{name}</option>)}
              </NativeSelect>
            </label>
            <label className={label}>{text.organizer}<input className={field} name="organizer" maxLength={120} defaultValue={party?.organizer} /></label>
          </>
        ) : null}
        <label className={label}>{text.contactName}<input className={field} name="contactName" maxLength={120} defaultValue={party?.contact?.name} /></label>
        <label className={label}>{text.email}<input className={field} name="email" type="email" maxLength={254} defaultValue={party?.contact?.email} /></label>
        <label className={label}>{text.instagram}<input className={field} name="instagram" maxLength={200} defaultValue={party?.contact?.instagram} /></label>
        <label className={label}>{text.note}<textarea className={field} name="note" rows={3} maxLength={500} defaultValue={party?.contact?.note} /></label>
        <button type="submit" className="w-fit rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.save}</button>
      </form>
      {party?.contact?.email && mailHref(party.contact.email) ? <a href={mailHref(party.contact.email)} className="text-sm font-semibold text-ozora-turquoise hover:underline">{party.contact.email}</a> : null}
      {href ? <a href={href} className="text-sm font-semibold text-ozora-turquoise hover:underline">{text.instagram}</a> : null}
    </main>
  );
}

function SuggestionList({
  text,
  suggestions,
  commitments,
  version,
  tourId,
  returnTo,
  language,
  sends,
}: {
  text: Text;
  suggestions: TourSuggestions;
  commitments: readonly SceneParty[];
  version: number;
  tourId: string;
  returnTo: string;
  language: 'en' | 'pt';
  sends: readonly MailSendRef[];
}) {
  const [country, setCountry] = useState('');
  const [free, setFree] = useState(false);
  const [outreach, setOutreach] = useState<OutreachFilter>('all');
  const mailed = useMemo(() => deliveredMailIndex(sends), [sends]);
  const uncontacted = suggestions.open.filter((row) => row.pitch?.status !== 'talking');
  const contacted = suggestions.open.filter((row) => row.pitch?.status === 'talking');
  const pool = [...suggestions.open, ...suggestions.passed];
  const countries = [...new Map(pool.map(({ party }) => [party.isoCountry, party.country])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]));
  const matches = (row: Suggestion) =>
    (!country || row.party.isoCountry === country)
    && (!free || !dateConflict(row.party, commitments))
    && matchesOutreach(row, outreach, mailed);
  const visibleUncontacted = uncontacted.filter(matches);
  const visibleContacted = contacted.filter(matches);
  const visiblePassed = suggestions.passed.filter(matches);
  const emailed = pool.filter((row) => partyMailState(row.party, mailed) === 'sent').length;
  const unsent = pool.filter((row) => partyMailState(row.party, mailed) === 'unsent').length;
  const showFilters = pool.length > 0;
  return (
    <section className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1">
      <div>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.suggestions}</h2>
        <p className="mt-1 text-sm text-ozora-cream/70">{text.suggestionsBody}</p>
        <p className="mt-2 text-sm text-ozora-cream/80">
          {uncontacted.length} {text.open.toLowerCase()} · {contacted.length} {text.talking.toLowerCase()} · {suggestions.booked.length} {text.booked.toLowerCase()} · {suggestions.passed.length} {text.passed.toLowerCase()} · {emailed} {text.emailed.toLowerCase()} · {unsent} {text.unsent.toLowerCase()}
        </p>
      </div>
      {showFilters && <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 p-3">
        <label className="text-sm">{text.filterCountry}<NativeSelect className={field} value={country} onChange={(event) => setCountry(event.target.value)}><option value="">{text.allCountries}</option>{countries.map(([iso, name]) => <option key={iso} value={iso}>{name}</option>)}</NativeSelect></label>
        <label className="text-sm">{text.outreach}<NativeSelect className={field} value={outreach} onChange={(event) => setOutreach(event.target.value as OutreachFilter)}>
          <option value="all">{text.allOutreach}</option>
          <option value="uncontacted">{text.open}</option>
          <option value="contacted">{text.talking}</option>
          <option value="emailed">{text.emailed}</option>
          <option value="unsent">{text.unsent}</option>
        </NativeSelect></label>
        <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={free} onChange={(event) => setFree(event.target.checked)} />{text.freeDates}</label>
      </div>}
      {(outreach === 'all' || outreach === 'uncontacted' || outreach === 'emailed' || outreach === 'unsent') && (
        <SuggestionGroup title={text.open} text={text} rows={visibleUncontacted} commitments={commitments} version={version} tourId={tourId} returnTo={returnTo} language={language} mailed={mailed} empty={visibleUncontacted.length === 0 && (country || free || outreach !== 'all') && uncontacted.length > 0 ? text.filteredEmpty : suggestions.open.length === 0 && suggestions.booked.length === 0 && suggestions.passed.length === 0 ? text.none : undefined} actions />
      )}
      {(outreach === 'all' || outreach === 'contacted' || outreach === 'emailed' || outreach === 'unsent') && (
        <SuggestionGroup title={text.talking} text={text} rows={visibleContacted} commitments={commitments} version={version} tourId={tourId} returnTo={returnTo} language={language} mailed={mailed} actions />
      )}
      <SuggestionGroup title={text.booked} text={text} rows={suggestions.booked} version={version} tourId={tourId} returnTo={returnTo} language={language} mailed={mailed} actions />
      {(outreach === 'all' || outreach === 'emailed' || outreach === 'unsent') && (
        <SuggestionGroup title={text.passed} text={text} rows={visiblePassed} commitments={commitments} version={version} tourId={tourId} returnTo={returnTo} language={language} mailed={mailed} actions />
      )}
      <SuggestionGroup title={text.already} text={text} rows={suggestions.alreadyPlaying} version={version} tourId={tourId} returnTo={returnTo} language={language} mailed={mailed} actions={false} />
    </section>
  );
}

function matchesOutreach(row: Suggestion, outreach: OutreachFilter, mailed: ReadonlyMap<string, string>): boolean {
  switch (outreach) {
    case 'all':
      return true;
    case 'uncontacted':
      return row.pitch?.status !== 'talking';
    case 'contacted':
      return row.pitch?.status === 'talking';
    case 'emailed':
      return partyMailState(row.party, mailed) === 'sent';
    case 'unsent':
      return partyMailState(row.party, mailed) === 'unsent';
    default: {
      const unexpected: never = outreach;
      return unexpected;
    }
  }
}

function SuggestionGroup({
  title,
  text,
  rows,
  commitments = [],
  version,
  tourId,
  returnTo,
  language,
  mailed,
  empty,
  actions,
}: {
  title: string;
  text: Text;
  rows: readonly Suggestion[];
  commitments?: readonly SceneParty[];
  version: number;
  tourId: string;
  returnTo: string;
  language: 'en' | 'pt';
  mailed: ReadonlyMap<string, string>;
  empty?: string;
  actions: boolean;
}) {
  if (rows.length === 0) {
    return empty ? <p className="text-sm text-ozora-cream/60">{empty}</p> : null;
  }
  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-wider text-ozora-cream/55">{title} {rows.length}</h3>
      <ul className="mt-2 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
        {rows.map((row) => {
          const email = row.party.contact?.email;
          const mail = mailHref(email);
          const href = instagramHref(row.party.contact?.instagram);
          const writeTo = partyEmail(row.party);
          const mailState = partyMailState(row.party, mailed);
          const mailedAt = partyMailedAt(row.party, mailed);
          const kind = row.party.relationship === 'friend' ? text.friend : row.party.relationship === 'ours' ? text.ours : directContact(row.party) ? text.contact : text.link;
          return (
            <li key={row.party.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <a href={`/bookings/parties/${row.party.id}`} className="font-semibold text-ozora-cream hover:underline">{row.party.title}</a>
                <p className="text-xs text-ozora-cream/70">{kind} · {[row.party.city, row.party.country].filter(Boolean).join(', ')} · {shortRange(row.party.startsOn, row.party.endsOn, language)}</p>
                <p className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className={mailStateClass(mailState)}>{mailStateLabel(mailState, text)}{mailedAt ? ` · ${shortMailDate(mailedAt, language)}` : ''}</span>
                </p>
                {dateConflict(row.party, commitments) && <p className="mt-1 text-xs font-semibold text-ozora-yellow">{text.overlap}</p>}
                <p className="mt-1 flex flex-wrap gap-3 text-sm">
                  {email && mail ? <a className="text-ozora-turquoise hover:underline" href={mail}>{email}</a> : null}
                  {writeTo ? <a className="text-ozora-turquoise hover:underline" href={`/bookings/mail?to=${encodeURIComponent(writeTo)}`}>{text.writeEmail}</a> : null}
                  {href ? <a className="text-ozora-turquoise hover:underline" href={href}>{text.instagram}</a> : null}
                  {row.party.sourceUrl?.startsWith('https://') ? <a className="text-ozora-turquoise hover:underline" href={row.party.sourceUrl}>{text.page}</a> : null}
                </p>
              </div>
              {actions ? (
                <form action={bookingsFormAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="intent" value="set-pitch" />
                  <input type="hidden" name="version" value={version} />
                  <input type="hidden" name="tourId" value={tourId} />
                  <input type="hidden" name="scenePartyId" value={row.party.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <StatusButton status="talking" current={row.pitch?.status} label={text.talking} clearLabel={text.clearStatus} />
                  <StatusButton status="booked" current={row.pitch?.status} label={text.booked} clearLabel={text.clearStatus} />
                  <StatusButton status="passed" current={row.pitch?.status} label={text.passed} clearLabel={text.clearStatus} />
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatusButton({ status, current, label, clearLabel }: { status: PitchStatus; current?: PitchStatus; label: string; clearLabel: string }) {
  const { pending } = useFormStatus();
  const on = current === status;
  return (
    <button type="submit" name="status" value={on ? 'open' : status} aria-pressed={on} title={on ? clearLabel : label} disabled={pending} className={`rounded-full px-3 py-1 text-xs font-bold disabled:opacity-60 ${statusClass(status, on)}`}>
      {label}
    </button>
  );
}

function statusClass(status: PitchStatus, on: boolean): string {
  if (!on) {
    return 'bg-white/10 text-ozora-cream';
  }
  switch (status) {
    case 'talking':
      return 'bg-ozora-turquoise text-ozora-ink';
    case 'booked':
      return 'bg-ozora-yellow text-ozora-ink';
    case 'passed':
      return 'bg-ozora-coral text-ozora-ink';
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function mailStateLabel(state: PartyMailState, text: Text): string {
  switch (state) {
    case 'sent':
      return text.emailed;
    case 'unsent':
      return text.unsent;
    case 'none':
      return text.noEmail;
    default: {
      const unexpected: never = state;
      return unexpected;
    }
  }
}

function mailStateClass(state: PartyMailState): string {
  switch (state) {
    case 'sent':
      return 'rounded-full bg-ozora-turquoise/20 px-2 py-0.5 text-ozora-turquoise';
    case 'unsent':
      return 'rounded-full bg-ozora-yellow/15 px-2 py-0.5 text-ozora-yellow';
    case 'none':
      return 'rounded-full bg-white/10 px-2 py-0.5 text-ozora-cream/60';
    default: {
      const unexpected: never = state;
      return unexpected;
    }
  }
}

function shortMailDate(value: string, language: 'en' | 'pt'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString(language === 'pt' ? 'pt-BR' : 'en-GB');
}

function Notice({ notice, text }: { notice?: string; text: Text }) {
  if (notice === 'conflict' || notice === 'invalid') {
    return <p role="alert" className="text-sm text-ozora-coral">{text[notice]}</p>;
  }
  if (notice === 'saved') {
    return <p role="status" className="text-sm text-ozora-turquoise">{text.saved}</p>;
  }
  return null;
}

function mailHref(value: string | undefined): string | undefined {
  if (!value || !/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(value)) {
    return undefined;
  }
  return `mailto:${value}`;
}

function instagramHref(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  if (value.startsWith('https://')) {
    try {
      const url = new URL(value);
      return url.hostname.replace(/^www\./, '') === 'instagram.com' ? url.toString() : undefined;
    } catch {
      return undefined;
    }
  }
  const handle = value.replace(/^@/, '');
  return /^[A-Za-z0-9._]{1,80}$/.test(handle) ? `https://www.instagram.com/${handle}/` : undefined;
}
