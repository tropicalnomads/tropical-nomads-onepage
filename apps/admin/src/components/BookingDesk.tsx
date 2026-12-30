'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  artistOfferDraft,
  directContact,
  rangesOverlap,
  suggestForTour,
  worldCountries,
  tourWindow,
  type ArtistOfferDraft,
  type BoardArtist,
  type BookingsDesk,
  type OfferArtist,
  type PitchStatus,
  type SceneParty,
  type Suggestion,
  type Tour,
  type TourAvailability,
  type TourSuggestions,
} from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { artistGroupLabels, type ArtistGroup } from '../artist-groups';
import { BookingsMutationForm, MutationSubmit } from './AdminMutationForm';
import { monthNames, shortRange, tourDateRange } from '../bookings-format';
import type { RosterGig } from '../bookings-gigs';
import { artistCommitments, dateConflict } from '../bookings-logistics';
import { groupByMonth, offerMailHref } from '../bookings-offer';
import { deliveredMailIndex, deliveredPartyMailIndex, partyEmail, partyMailState, partyMailedAt, type MailSendRef, type PartyMailState } from '../bookings-outreach';
import { importedPartyLinks, importedPartyPath } from '../bookings-party-details';
import { ArtistAvatar } from './ArtistAvatar';
import { CopyOfferButton } from './CopyOfferButton';
import { DeleteTourButton } from './DeleteTourButton';
import { TourForm } from './TourForm';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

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
    offerArtist: 'Offer artist',
    copyOffer: 'Copy offer',
    copied: 'Copied',
    itinerary: 'Itinerary',
    itineraryEmpty: 'No confirmed or contacted dates yet.',
    closedHint: 'Dates are locked. Booked and contacted parties stay visible.',
    hasEmail: 'Has email',
    hasInstagram: 'Has Instagram',
    pitchNote: 'Pitch note',
    overlappingTours: 'Tours that fit these dates',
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
    sourceUrl: 'Official page',
    contactName: 'Contact name',
    addFriend: 'Add a friend party',
    editFriend: 'Friend party',
    ourParty: 'Our party',
    importedParty: 'Imported party',
    editContact: 'Edit contact details',
    edit: 'Edit',
    cancel: 'Cancel',
    contactDetails: 'Contact details',
    website: 'Website',
    visitWebsite: 'Visit website',
    openInstagram: 'Open Instagram',
    openGoabase: 'Open Goabase listing',
    notOnFile: 'Not on file',
    page: 'Party page',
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
    offerArtist: 'Oferecer artista',
    copyOffer: 'Copiar oferta',
    copied: 'Copiado',
    itinerary: 'Itinerário',
    itineraryEmpty: 'Ainda não há datas fechadas ou em conversa.',
    closedHint: 'As datas estão fechadas. Festas fechadas e em conversa continuam visíveis.',
    hasEmail: 'Tem e-mail',
    hasInstagram: 'Tem Instagram',
    pitchNote: 'Nota do pitch',
    overlappingTours: 'Tours que cabem nestas datas',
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
    sourceUrl: 'Página oficial',
    contactName: 'Nome do contato',
    addFriend: 'Adicionar festa de amigo',
    editFriend: 'Festa de amigo',
    ourParty: 'Festa nossa',
    importedParty: 'Festa importada',
    editContact: 'Editar dados de contato',
    edit: 'Editar',
    cancel: 'Cancelar',
    contactDetails: 'Dados de contato',
    website: 'Site',
    visitWebsite: 'Visitar site',
    openInstagram: 'Abrir Instagram',
    openGoabase: 'Abrir no Goabase',
    notOnFile: 'Não cadastrado',
    page: 'Página da festa',
    lineup: 'Lineup',
    conflict: 'Isso mudou enquanto você editava. Confira e tente de novo.',
    invalid: 'Não foi possível salvar. Confira os campos e tente de novo.',
    saved: 'Salvo.',
  },
} as const;

type Text = (typeof copy)[keyof typeof copy];
type Scene = { desk: BookingsDesk; parties: readonly SceneParty[] };
type OutreachFilter = 'all' | 'uncontacted' | 'contacted' | 'emailed' | 'unsent';
type ContactFilter = 'all' | 'email' | 'instagram';
type PartyOffer = {
  tourId: string;
  artistId: string;
  artistName: string;
  availability: TourAvailability;
  drafts: Record<'en' | 'pt', ArtistOfferDraft>;
  status?: PitchStatus;
};

const artistDeskFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow';
const artistDeskAction = `inline-flex min-h-11 min-w-0 items-center justify-center rounded-xl px-2 text-center text-sm font-bold leading-tight ${artistDeskFocus}`;

export function ArtistDesk({ artist, profile, tours, tourId, today, notice, gigCount, nextGig }: {
  artist: BoardArtist & { group: ArtistGroup }; profile?: { photo?: string }; tours: readonly Tour[]; tourId?: string; today: string; notice?: string; gigCount: number; nextGig?: RosterGig;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const selected = tours.find((tour) => tour.id === tourId) ?? tours.find((tour) => tourWindow(tour).endsOn >= today) ?? tours[0];
  const profileHref = `/admin/artists/${encodeURIComponent(artist.id)}`;
  return (
    <main className="bookings-page mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-3 px-4 py-6 sm:gap-6 md:px-8">
      <AdminLink href="/bookings/artists" className={`inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-semibold text-ozora-turquoise hover:underline max-sm:-mb-2 max-sm:min-h-11 ${artistDeskFocus}`}>
        <ArrowLeft size={16} aria-hidden="true" />{text.artists}
      </AdminLink>
      <Notice notice={notice} text={text} />
      <header className="bookings-hero grid items-end gap-x-4 gap-y-1 rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/15 to-ozora-navy p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-3 sm:contents">
          <ArtistAvatar name={artist.name} photo={profile?.photo} className={`size-14 rounded-xl text-xl sm:col-start-1 sm:row-start-1 sm:size-24 sm:self-center sm:rounded-2xl sm:text-2xl ${profile ? 'sm:row-span-2' : ''}`} />
          <div className="min-w-0 [overflow-wrap:anywhere] sm:col-start-2 sm:row-start-1">
            <p className="text-xs font-bold uppercase tracking-wider text-ozora-turquoise">{artistGroupLabels[language][artist.group]}</p>
            <h1 className="font-display text-2xl font-bold leading-tight text-ozora-cream sm:text-3xl md:text-4xl">{artist.name}</h1>
            {artist.genres.length > 0 ? <p className="mt-1 text-sm text-ozora-cream/75">{artist.genres.join(' · ')}</p> : null}
          </div>
        </div>
        {profile && <div className="bookings-actions [--bookings-actions:2] sm:contents">
          <AdminLink href={`/bookings/tours/new?artist=${encodeURIComponent(artist.id)}`} className={`${artistDeskAction} bg-ozora-yellow text-ozora-ink sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:min-h-0 sm:rounded-full sm:px-4 sm:py-2`}>{text.newTour}</AdminLink>
          <AdminLink href={profileHref} className={`${artistDeskAction} max-sm:border max-sm:border-white/20 max-sm:hover:bg-white/10 sm:col-start-2 sm:row-start-2 sm:min-h-0 sm:justify-self-start sm:rounded-md sm:px-0 sm:font-semibold sm:text-ozora-turquoise sm:hover:underline`}>{text.profile}</AdminLink>
        </div>}
      </header>
      <section className="bookings-card rounded-2xl border border-white/10 bg-ozora-navy/70 p-4">
        <h2 className="font-display text-xl font-bold">{text.nextGig}</h2>
        {nextGig ? <div className="mt-2">
          <AdminLink href={nextGig.href} className={`flex min-w-0 items-center gap-2 rounded-lg hover:text-ozora-turquoise max-sm:min-h-11 max-sm:bg-white/5 max-sm:px-2.5 max-sm:py-2 sm:block ${artistDeskFocus}`}>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className="block font-semibold hover:underline">{nextGig.title}</span>
              <span className="block text-sm text-ozora-cream/75">{[tourDateRange(nextGig.startsOn, nextGig.endsOn, 'dates', language), nextGig.city, nextGig.country].filter(Boolean).join(' · ')}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-ozora-turquoise sm:hidden" aria-hidden="true" />
          </AdminLink>
        </div> : <p className="mt-2 text-sm text-ozora-cream/75">{text.noNextGig}</p>}
        {gigCount > 0 && <AdminLink href={`/bookings?artist=${encodeURIComponent(artist.id)}`} className={`inline-flex items-center rounded-md text-sm font-bold text-ozora-turquoise hover:underline max-sm:min-h-11 sm:mt-3 ${artistDeskFocus}`}>{text.viewGigs} ({gigCount})</AdminLink>}
      </section>
      <section className="bookings-card max-sm:border max-sm:border-white/10 max-sm:bg-ozora-navy/70">
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.tours}</h2>
        {tours.length === 0 ? <p className="mt-2 text-sm text-ozora-cream/70">{text.noTours}</p> : (
          <ul className="mt-2 grid gap-2 sm:mt-3 sm:flex sm:flex-wrap">
            {tours.map((tour) => {
              const window = tourWindow(tour);
              const current = tour.id === selected?.id;
              return (
                <li key={tour.id} className="min-w-0">
                  <AdminLink href={`/bookings/tours/${tour.id}`} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold sm:inline-block sm:min-h-0 sm:rounded-full ${artistDeskFocus} ${current ? 'bg-ozora-yellow text-ozora-ink max-sm:bg-ozora-yellow/15 max-sm:text-ozora-yellow' : 'bg-white/10 text-ozora-cream'}`}>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      {tourDateRange(window.startsOn, window.endsOn, tour.precision, language)}
                      <span className="max-sm:hidden"> · </span>
                      <span className="max-sm:block max-sm:text-xs max-sm:font-medium">{text.manage}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 sm:hidden" aria-hidden="true" />
                  </AdminLink>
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
  artist?: BoardArtist & Partial<OfferArtist>;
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
  const offerArtist: OfferArtist | undefined = artist ? { name: artist.name, ...(artist.pressKit ? { pressKit: artist.pressKit } : {}), ...(artist.soundcloud ? { soundcloud: artist.soundcloud } : {}), ...(artist.instagram ? { instagram: artist.instagram } : {}), ...(artist.website ? { website: artist.website } : {}) } : undefined;
  return (
    <main className={`bookings-page mx-auto flex w-full flex-col gap-6 px-4 py-6 max-sm:gap-3 md:px-8 ${tour ? 'max-w-6xl' : 'max-w-2xl'}`}>
      <AdminLink href="/bookings/tours" className="w-fit text-sm font-semibold text-ozora-turquoise hover:underline">← {text.tourBack}</AdminLink>
      <Notice notice={notice} text={text} />
      <header className="bookings-hero rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/10 to-ozora-navy p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 max-sm:grid max-sm:grid-cols-1 max-sm:gap-1">
          <div className="min-w-0">
            <h1 className="font-display text-4xl font-bold text-ozora-cream">{tour ? artist?.name ?? tour.artistId : text.newTour}</h1>
            <p className="mt-2 text-sm text-ozora-cream/75">{tour && window ? `${tourDateRange(window.startsOn, window.endsOn, tour.precision, language)} · ${tour.availability === 'open' ? text.available : text.closed}` : text.tourIntro}</p>
            {artist && <AdminLink className="mt-3 inline-block text-sm text-ozora-turquoise hover:underline max-sm:mt-0" href={`/bookings/artists/${artist.id}`}>{text.profile}</AdminLink>}
          </div>
          {tour ? <DeleteTourButton tourId={tour.id} version={scene.desk.version} title={artist?.name ?? tour.artistId} /> : null}
        </div>
      </header>
      {tour && suggestions ? (
        <div className="grid grid-cols-1 items-start gap-5 max-sm:gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <aside className="bookings-card rounded-2xl border border-white/10 bg-ozora-navy/60 p-4 lg:col-start-2 lg:row-start-1">
            {tour.note && <><h2 className="font-bold">{text.route}</h2><p className="my-2 whitespace-pre-wrap break-words text-sm text-ozora-cream/75">{tour.note}</p></>}
            <details open={notice === 'invalid' || notice === 'conflict' ? true : undefined}><summary className="cursor-pointer py-2 text-sm font-bold text-ozora-yellow">{text.editTour}</summary>{form}</details>
          </aside>
          <SuggestionList text={text} suggestions={suggestions} commitments={commitments} version={scene.desk.version} tour={tour} artist={offerArtist} returnTo={`/bookings/tours/${tour.id}`} language={language} sends={sends} />
        </div>
      ) : form}
    </main>
  );
}

const partyAction = 'inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-ozora-turquoise hover:bg-white/10 max-sm:rounded-xl max-sm:text-center';

export function PartyDesk({ party, version, notice, editing = false, offers = [] }: { party?: SceneParty; version: number; notice?: string; editing?: boolean; offers?: readonly PartyOffer[] }) {
  const { language } = useLanguage();
  const text = copy[language];
  const relationship = party?.relationship ?? 'friend';
  const heading = relationship === 'ours' ? text.ourParty : relationship === 'imported' ? text.importedParty : party ? text.editFriend : text.addFriend;
  const imported = party?.relationship === 'imported' ? party : undefined;
  const details = editing ? undefined : imported;
  const links = details ? importedPartyLinks(details) : undefined;
  const instagram = imported ? undefined : instagramHref(party?.contact?.instagram);
  return (
    <main className={`bookings-page mx-auto flex w-full flex-col gap-5 px-4 py-6 max-sm:gap-3 md:px-8 ${details ? 'max-w-3xl' : 'max-w-xl'}`}>
      <AdminLink href="/bookings/parties" className="text-sm font-semibold text-ozora-turquoise hover:underline">{text.parties}</AdminLink>
      <Notice notice={notice} text={text} />
      <header className="bookings-hero rounded-3xl border border-white/10 bg-ozora-navy/60 p-5 sm:p-6">
        <div>
          {party && <p className="mb-1 text-xs font-bold uppercase text-ozora-yellow">{heading}</p>}
          <h1 className="font-display text-3xl font-bold text-ozora-cream">{party?.title ?? heading}</h1>
          {party && <p className="mt-2 text-sm text-ozora-cream/75">{party.city}, {party.country} · {shortRange(party.startsOn, party.endsOn, language)}{party.organizer ? ` · ${party.organizer}` : ''}</p>}
          {party && party.lineupNames.length > 0 ? <p className="mt-3 text-sm text-ozora-cream"><span className="font-semibold text-ozora-turquoise">{text.lineup}: </span>{party.lineupNames.join(' · ')}</p> : null}
        </div>
        {details ? (
          <div className={`bookings-actions mt-4 flex flex-wrap gap-2 max-sm:mt-0 ${links?.listing ? '[--bookings-actions:2]' : ''}`}>
            <AdminLink href={importedPartyPath(details.id, true)} className="inline-flex min-h-11 items-center rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{text.edit}</AdminLink>
            {links?.listing ? <PartyExternalLink href={links.listing}>{text.openGoabase}</PartyExternalLink> : null}
          </div>
        ) : null}
      </header>
      {!imported && party?.sourceUrl?.startsWith('https://') ? <a href={party.sourceUrl} className="text-sm font-semibold text-ozora-turquoise hover:underline">{text.page}</a> : null}
      {details && links
        ? <ImportedPartyContact party={details} links={links} text={text} />
        : <PartyForm party={party} version={version} text={text} />}
      {!imported && party?.contact?.email && mailHref(party.contact.email) ? <a href={mailHref(party.contact.email)} className="text-sm font-semibold text-ozora-turquoise hover:underline">{party.contact.email}</a> : null}
      {instagram ? <a href={instagram} className="text-sm font-semibold text-ozora-turquoise hover:underline">{text.instagram}</a> : null}
      {party && (!imported || details) && offers.length > 0 ? (
        <section className="bookings-card rounded-2xl border border-white/10 bg-ozora-navy/60 p-4">
          <h2 className="font-bold">{text.overlappingTours}</h2>
          <ul className="mt-3 space-y-3">
            {offers.map((offer) => (
              <li key={offer.tourId} className="rounded-xl border border-white/10 p-3">
                <AdminLink href={`/bookings/tours/${offer.tourId}`} className="font-semibold hover:underline">{offer.artistName}</AdminLink>
                {offer.status ? <p className="mt-1 text-xs text-ozora-cream/70">{text[offer.status === 'talking' ? 'talking' : offer.status]}</p> : null}
                <p className="mt-2 flex flex-wrap gap-3 text-sm max-sm:mt-0 max-sm:gap-x-3 max-sm:gap-y-0">
                  {partyEmail(party) && offer.availability === 'open' ? <AdminLink className="font-semibold text-ozora-turquoise hover:underline" href={offerMailHref(party.id, offer.tourId)}>{text.offerArtist}</AdminLink> : null}
                  <CopyOfferButton text={offer.drafts[language].body} label={text.copyOffer} copiedLabel={text.copied} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

function PartyForm({ party, version, text }: { party?: SceneParty; version: number; text: Text }) {
  const relationship = party?.relationship ?? 'friend';
  const imported = party?.relationship === 'imported' ? party : undefined;
  const intent = relationship === 'ours' ? 'save-note' : relationship === 'imported' ? 'save-imported-contact' : 'save-friend';
  const returnTo = imported ? importedPartyPath(imported.id, true) : party ? `/bookings/parties/${party.id}` : '/bookings/parties/new';
  return (
    <BookingsMutationForm className={`grid min-w-0 gap-3${imported ? ' bookings-card rounded-3xl border border-white/10 bg-ozora-navy/60 p-5' : ''}`}>
      {imported ? <h2 className="font-display text-xl font-bold">{text.editContact}</h2> : null}
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {party?.catalogPartyId ? <input type="hidden" name="catalogPartyId" value={party.catalogPartyId} /> : null}
      {party ? <input type="hidden" name="id" value={party.id} /> : null}
      {relationship === 'friend' ? (
        <>
          <label className={label}>{text.title}<input className={field} name="title" required maxLength={160} defaultValue={party?.title} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`${label} min-w-0`}>{text.from}<span className="bookings-date"><input className={field} type="date" name="startsOn" required defaultValue={party?.startsOn} /></span></label>
            <label className={`${label} min-w-0`}>{text.to}<span className="bookings-date"><input className={field} type="date" name="endsOn" required defaultValue={party?.endsOn} /></span></label>
          </div>
          <label className={label}>{text.city}<input className={field} name="city" required maxLength={80} defaultValue={party?.city} /></label>
          <label className={label}>{text.country}
            <NativeSelect className={field} name="isoCountry" defaultValue={party?.isoCountry ?? 'DE'}>
              {worldCountries.map(([iso, name]) => <option key={iso} value={iso}>{name}</option>)}
            </NativeSelect>
          </label>
          <label className={label}>{text.organizer}<input className={field} name="organizer" maxLength={120} defaultValue={party?.organizer} /></label>
          <label className={label}>{text.sourceUrl}<input className={field} name="sourceUrl" type="url" maxLength={300} defaultValue={party?.sourceUrl} /></label>
        </>
      ) : null}
      <label className={label}>{text.contactName}<input className={field} name="contactName" maxLength={120} defaultValue={party?.contact?.name} /></label>
      <label className={label}>{text.email}<input className={field} name="email" type="email" maxLength={254} defaultValue={party?.contact?.email} /></label>
      <label className={label}>{text.instagram}<input className={field} name="instagram" maxLength={200} defaultValue={party?.contact?.instagram} /></label>
      {imported ? (
        <label className={label}>
          {text.website}
          <input className={field} name="website" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="https://example.com" maxLength={300} defaultValue={imported.contact?.website} />
        </label>
      ) : null}
      <label className={label}>{text.note}<textarea className={field} name="note" rows={3} maxLength={500} defaultValue={party?.contact?.note} /></label>
      <footer className={`bookings-actions tn-form-actions flex justify-end gap-2 ${imported ? '[--bookings-actions:2]' : ''}`}>
        {imported ? <AdminLink href={importedPartyPath(imported.id)} className={partyAction}>{text.cancel}</AdminLink> : null}
        <PartySaveButton label={text.save} />
      </footer>
    </BookingsMutationForm>
  );
}

function PartySaveButton({ label }: { label: string }) {
  return <MutationSubmit className="min-h-11 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">{label}</MutationSubmit>;
}

function PartyExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={partyAction}>{children}</a>;
}

function ImportedPartyContact({ party, links, text }: { party: SceneParty; links: ReturnType<typeof importedPartyLinks>; text: Text }) {
  return (
    <section className="bookings-card bookings-contact-details rounded-3xl border border-white/10 bg-ozora-navy/60 px-5 pt-5 sm:px-6">
      <h2 className="font-display text-xl font-bold text-ozora-cream">{text.contactDetails}</h2>
      <dl className="mt-2 divide-y divide-white/10">
        <PartyDetailRow label={text.contactName} value={party.contact?.name} empty={text.notOnFile} />
        <PartyDetailRow label={text.email} value={links.email?.address} empty={text.notOnFile}>
          {links.email ? <a href={links.email.href} className={partyAction}>{text.writeEmail}</a> : null}
        </PartyDetailRow>
        <PartyDetailRow label={text.instagram} value={links.instagram?.replace('https://www.instagram.com/', '@').replace(/\/$/, '')} empty={text.notOnFile}>
          {links.instagram ? <PartyExternalLink href={links.instagram}>{text.openInstagram}</PartyExternalLink> : null}
        </PartyDetailRow>
        <PartyDetailRow label={text.website} value={links.website} empty={text.notOnFile}>
          {links.website ? <PartyExternalLink href={links.website}>{text.visitWebsite}</PartyExternalLink> : null}
        </PartyDetailRow>
        <PartyDetailRow label={text.note} value={party.contact?.note} empty={text.notOnFile} />
      </dl>
    </section>
  );
}

function PartyDetailRow({ label, value, empty, children }: { label: string; value?: string; empty: string; children?: ReactNode }) {
  return (
    <div className="grid items-center gap-x-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <dt className="text-xs font-semibold text-ozora-cream/70">{label}</dt>
      <dd className={`mt-1 min-w-0 whitespace-pre-wrap break-words text-sm sm:col-start-1 ${value ? 'text-ozora-cream' : 'text-ozora-cream/60'}`}>{value || empty}</dd>
      {children ? <dd className="mt-2 max-sm:grid sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0">{children}</dd> : null}
    </div>
  );
}

function SuggestionList({
  text,
  suggestions,
  commitments,
  version,
  tour,
  artist,
  returnTo,
  language,
  sends,
}: {
  text: Text;
  suggestions: TourSuggestions;
  commitments: readonly SceneParty[];
  version: number;
  tour: Tour;
  artist?: OfferArtist;
  returnTo: string;
  language: 'en' | 'pt';
  sends: readonly MailSendRef[];
}) {
  const window = tourWindow(tour);
  const closed = tour.availability === 'closed';
  const [country, setCountry] = useState('');
  const [free, setFree] = useState(() => commitments.some((gig) => rangesOverlap(window.startsOn, window.endsOn, gig.startsOn, gig.endsOn)));
  const [outreach, setOutreach] = useState<OutreachFilter>('all');
  const [contact, setContact] = useState<ContactFilter>('all');
  const mailed = useMemo(() => deliveredMailIndex(sends), [sends]);
  const partyMailed = useMemo(() => deliveredPartyMailIndex(sends), [sends]);
  const uncontacted = suggestions.open.filter((row) => row.pitch?.status !== 'talking');
  const contacted = suggestions.open.filter((row) => row.pitch?.status === 'talking');
  const pool = [...suggestions.open, ...suggestions.passed, ...suggestions.booked];
  const countries = [...new Map(pool.map(({ party }) => [party.isoCountry, party.country])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]));
  const matches = (row: Suggestion) =>
    (!country || row.party.isoCountry === country)
    && (!free || !dateConflict(row.party, commitments))
    && matchesOutreach(row, outreach, mailed, partyMailed)
    && matchesContact(row, contact);
  const visibleUncontacted = uncontacted.filter(matches);
  const visibleContacted = contacted.filter(matches);
  const visiblePassed = suggestions.passed.filter(matches);
  const visibleBooked = suggestions.booked.filter(matches);
  const emailed = pool.filter((row) => partyMailState(row.party, mailed, partyMailed) === 'sent').length;
  const unsent = pool.filter((row) => partyMailState(row.party, mailed, partyMailed) === 'unsent').length;
  const itinerary = [...suggestions.alreadyPlaying, ...suggestions.booked, ...contacted]
    .sort((left, right) => left.party.startsOn.localeCompare(right.party.startsOn) || left.party.title.localeCompare(right.party.title));
  const showFilters = pool.length > 0;
  const filtersExcludeAll = Boolean(country || free || outreach !== 'all' || contact !== 'all')
    && !visibleUncontacted.length && !visibleContacted.length && !visibleBooked.length && !visiblePassed.length;
  const groupProps = { text, commitments, version, tour, artist, returnTo, language, mailed, partyMailed, closed };
  return (
    <section className="flex min-w-0 flex-col gap-5 max-sm:gap-3 lg:col-start-1 lg:row-start-1">
      <div>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.itinerary}</h2>
        {itinerary.length === 0 ? <p className="mt-2 text-sm text-ozora-cream/70">{text.itineraryEmpty}</p> : (
          <ol className="mt-3 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
            {itinerary.map((row) => (
              <li key={`itinerary-${row.party.id}`} className="px-4 py-3 max-sm:px-3 max-sm:pb-2 max-sm:pt-0">
                <AdminLink href={`/bookings/parties/${row.party.id}`} className="font-semibold hover:underline">{row.party.title}</AdminLink>
                <p className="text-xs text-ozora-cream/70">{[row.party.city, row.party.country].filter(Boolean).join(', ')} · {shortRange(row.party.startsOn, row.party.endsOn, language)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div>
        <h2 className="font-display text-xl font-bold text-ozora-cream">{text.suggestions}</h2>
        <p className="mt-1 text-sm text-ozora-cream/70">{text.suggestionsBody}</p>
        {closed ? <p className="mt-2 text-sm text-ozora-yellow">{text.closedHint}</p> : null}
        <p className="mt-2 text-sm text-ozora-cream/80">
          {uncontacted.length} {text.open.toLowerCase()} · {contacted.length} {text.talking.toLowerCase()} · {suggestions.booked.length} {text.booked.toLowerCase()} · {suggestions.passed.length} {text.passed.toLowerCase()} · {emailed} {text.emailed.toLowerCase()} · {unsent} {text.unsent.toLowerCase()}
        </p>
      </div>
      {showFilters && <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 p-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2">
        <label className="text-sm">{text.filterCountry}<NativeSelect className={field} value={country} onChange={(event) => setCountry(event.target.value)}><option value="">{text.allCountries}</option>{countries.map(([iso, name]) => <option key={iso} value={iso}>{name}</option>)}</NativeSelect></label>
        <label className="text-sm">{text.outreach}<NativeSelect className={field} value={outreach} onChange={(event) => setOutreach(event.target.value as OutreachFilter)}>
          <option value="all">{text.allOutreach}</option>
          <option value="uncontacted">{text.open}</option>
          <option value="contacted">{text.talking}</option>
          <option value="emailed">{text.emailed}</option>
          <option value="unsent">{text.unsent}</option>
        </NativeSelect></label>
        <label className="text-sm">{text.contact}<NativeSelect className={field} value={contact} onChange={(event) => setContact(event.target.value as ContactFilter)}>
          <option value="all">{text.allOutreach}</option>
          <option value="email">{text.hasEmail}</option>
          <option value="instagram">{text.hasInstagram}</option>
        </NativeSelect></label>
        <label className="bookings-check flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={free} onChange={(event) => setFree(event.target.checked)} />{text.freeDates}</label>
      </div>}
      {showFilters && filtersExcludeAll && <p role="status" className="text-sm text-ozora-cream/75">{text.filteredEmpty}</p>}
      {!closed && (outreach === 'all' || outreach === 'uncontacted' || outreach === 'emailed' || outreach === 'unsent') && (
        <SuggestionGroup title={text.open} rows={visibleUncontacted} empty={pool.length === 0 ? text.none : undefined} actions {...groupProps} />
      )}
      {(outreach === 'all' || outreach === 'contacted' || outreach === 'emailed' || outreach === 'unsent') && (
        <SuggestionGroup title={text.talking} rows={visibleContacted} actions {...groupProps} />
      )}
      <SuggestionGroup title={text.booked} rows={visibleBooked} actions {...groupProps} />
      {(outreach === 'all' || outreach === 'emailed' || outreach === 'unsent') && (
        <SuggestionGroup title={text.passed} rows={visiblePassed} actions {...groupProps} />
      )}
      <SuggestionGroup title={text.already} rows={suggestions.alreadyPlaying} actions={false} {...groupProps} />
    </section>
  );
}

function matchesContact(row: Suggestion, contact: ContactFilter): boolean {
  switch (contact) {
    case 'all':
      return true;
    case 'email':
      return Boolean(partyEmail(row.party));
    case 'instagram':
      return Boolean(row.party.contact?.instagram);
    default: {
      const unexpected: never = contact;
      return unexpected;
    }
  }
}

function matchesOutreach(row: Suggestion, outreach: OutreachFilter, mailed: ReadonlyMap<string, string>, partyMailed: ReadonlyMap<string, string>): boolean {
  switch (outreach) {
    case 'all':
      return true;
    case 'uncontacted':
      return row.pitch?.status !== 'talking';
    case 'contacted':
      return row.pitch?.status === 'talking';
    case 'emailed':
      return partyMailState(row.party, mailed, partyMailed) === 'sent';
    case 'unsent':
      return partyMailState(row.party, mailed, partyMailed) === 'unsent';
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
  tour,
  artist,
  returnTo,
  language,
  mailed,
  partyMailed,
  empty,
  actions,
  closed,
}: {
  title: string;
  text: Text;
  rows: readonly Suggestion[];
  commitments?: readonly SceneParty[];
  version: number;
  tour: Tour;
  artist?: OfferArtist;
  returnTo: string;
  language: 'en' | 'pt';
  mailed: ReadonlyMap<string, string>;
  partyMailed: ReadonlyMap<string, string>;
  empty?: string;
  actions: boolean;
  closed: boolean;
}) {
  if (rows.length === 0) {
    return empty ? <p className="text-sm text-ozora-cream/60">{empty}</p> : null;
  }
  const months = groupByMonth(rows);
  const monthLabel = monthNames(language);
  return (
    <div className="space-y-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-ozora-cream/55">{title} {rows.length}</h3>
      {months.map(([month, group]) => (
        <div key={`${title}-${month}`}>
          {months.length > 1 ? <p className="mb-2 text-sm font-semibold capitalize text-ozora-cream/70">{monthLabel[Number(month.slice(5, 7)) - 1]} {month.slice(0, 4)}</p> : null}
          <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
            {group.map((row) => {
              const email = row.party.contact?.email;
              const mail = mailHref(email);
              const href = instagramHref(row.party.contact?.instagram);
              const writeTo = partyEmail(row.party);
              const mailState = partyMailState(row.party, mailed, partyMailed);
              const mailedAt = partyMailedAt(row.party, mailed, partyMailed);
              const kind = row.party.relationship === 'friend' ? text.friend : row.party.relationship === 'ours' ? text.ours : directContact(row.party) ? text.contact : text.link;
              const draft = artist ? artistOfferDraft(row.party, tour, artist, language) : undefined;
              const canOffer = Boolean(writeTo && artist && !closed);
              return (
                <li key={row.party.id} className="flex flex-col gap-2 px-4 py-3 max-sm:px-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <AdminLink href={`/bookings/parties/${row.party.id}`} className="font-semibold text-ozora-cream hover:underline">{row.party.title}</AdminLink>
                      <p className="text-xs text-ozora-cream/70">{kind} · {[row.party.city, row.party.country].filter(Boolean).join(', ')} · {shortRange(row.party.startsOn, row.party.endsOn, language)}</p>
                      <p className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
                        <span className={mailStateClass(mailState)}>{mailStateLabel(mailState, text)}{mailedAt ? ` · ${shortMailDate(mailedAt)}` : ''}</span>
                      </p>
                      {dateConflict(row.party, commitments) && <p className="mt-1 text-xs font-semibold text-ozora-yellow">{text.overlap}</p>}
                      <p className="mt-1 flex flex-wrap gap-3 text-sm max-sm:gap-x-3 max-sm:gap-y-0">
                        {email && mail ? <a className="text-ozora-turquoise hover:underline max-sm:basis-full" href={mail}>{email}</a> : null}
                        {canOffer ? <AdminLink className="font-semibold text-ozora-turquoise hover:underline" href={offerMailHref(row.party.id, tour.id)}>{text.offerArtist}</AdminLink> : null}
                        {draft ? <CopyOfferButton text={draft.body} label={text.copyOffer} copiedLabel={text.copied} /> : null}
                        {href ? <a className="text-ozora-turquoise hover:underline" href={href}>{text.instagram}</a> : null}
                        {row.party.sourceUrl?.startsWith('https://') ? <a className="text-ozora-turquoise hover:underline" href={row.party.sourceUrl}>{text.page}</a> : null}
                      </p>
                    </div>
                    {actions ? (
                      <BookingsMutationForm className="bookings-actions flex flex-wrap gap-2 [--bookings-actions:3]">
                        <input type="hidden" name="intent" value="set-pitch" />
                        <input type="hidden" name="version" value={version} />
                        <input type="hidden" name="tourId" value={tour.id} />
                        <input type="hidden" name="scenePartyId" value={row.party.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <StatusButton status="talking" current={row.pitch?.status} label={text.talking} clearLabel={text.clearStatus} />
                        <StatusButton status="booked" current={row.pitch?.status} label={text.booked} clearLabel={text.clearStatus} />
                        <StatusButton status="passed" current={row.pitch?.status} label={text.passed} clearLabel={text.clearStatus} />
                      </BookingsMutationForm>
                    ) : null}
                  </div>
                  {actions ? (
                    <BookingsMutationForm className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="intent" value="save-pitch-note" />
                      <input type="hidden" name="version" value={version} />
                      <input type="hidden" name="tourId" value={tour.id} />
                      <input type="hidden" name="scenePartyId" value={row.party.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <label className="min-w-0 flex-1 text-xs text-ozora-cream/70">{text.pitchNote}<input className={field} name="note" maxLength={500} defaultValue={row.pitch?.note} /></label>
                      <MutationSubmit className="min-h-10 rounded-full bg-white/10 px-3 text-xs font-bold">{text.save}</MutationSubmit>
                    </BookingsMutationForm>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function StatusButton({ status, current, label, clearLabel }: { status: PitchStatus; current?: PitchStatus; label: string; clearLabel: string }) {
  const on = current === status;
  return (
    <MutationSubmit name="status" value={on ? 'open' : status} aria-pressed={on} title={on ? clearLabel : label} className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(status, on)}`}>
      {label}
    </MutationSubmit>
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

function shortMailDate(value: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : value;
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
