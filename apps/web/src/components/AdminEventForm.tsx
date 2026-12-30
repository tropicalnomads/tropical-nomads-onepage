'use client';

import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, ChevronDown, FileText, MapPin, Music2, Pencil, Plus, Star, Ticket, Trash2, UserPlus } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { eventFlyerByteLimit, loteOffers, loteStatuses, type LoteOffer, type LoteStatus } from 'tropical-nomads-shared';
import { savePartyAction, setEventPublicationAction, type PartyFormResult } from '../admin/actions';
import { eventWhenLabel, type EventPhase } from '../admin/event-board';
import { initialEventTab, type EventDashboardModel } from '../admin/event-dashboard';
import type { ParticipantRow } from '../admin/event-participants';
import { eventSchedule, instantFromWall, wallClock } from '../admin/event-time';
import { followingMorning, timezoneForCity, venueIdFor } from '../admin/place-time';
import { timeZoneChoices } from '../admin/time-zones';
import type { AdminEventValues, AdminGuestListField, AdminGuestPersonField } from '../admin/values';
import { removeGuestPersonAction, saveGuestPersonAction } from '../check-in/actions';
import { displayedCountryFlag } from '../artists/flag';
import { lineupArtists, type ArtistProfile } from '../artists/profile';
import { normalizeSearch } from '../events/calendar';
import { adminText, eventText } from '../i18n/copy';
import { useLanguage } from '../i18n/provider';
import { eventCropSize } from '../shop/crop-image';
import type { VenueChoice } from '../venues/load';
import { ArtistEditor } from './admin/ArtistEditor';
import { EventDashboard } from './admin/EventDashboard';
import { EventParticipants } from './admin/EventParticipants';
import { CroppedImageField } from './admin/CroppedImageField';
import { AdminSection, adminFieldClass } from './admin/form';
import { MarkdownField } from './admin/MarkdownField';
import { PendingIcon, PendingLabel, unconfirmedRequest } from './admin/RequestPending';
import { VenueEditor } from './admin/VenueEditor';
import { CountryMark } from './ui/CountryMark';
import { Button, IconButton, TextLink } from './ui/Button';
import { SelectField } from './ui/Select';
import scheduleStyles from './AdminEventSchedule.module.css';

interface LoteDraft {
  name: string;
  amount: string;
  capacity: string;
  endsOn: string;
}

interface TypeDraft {
  name: string;
  lotes: LoteDraft[];
}

interface LineupEntry {
  name: string;
  artistId?: string;
  headliner?: boolean;
}

function blankLote(): LoteDraft {
  return { name: '', amount: '', capacity: '', endsOn: '' };
}

function typesFrom(values: AdminEventValues): TypeDraft[] {
  const zone = values.timezone;
  const types: TypeDraft[] = [];
  for (const offer of values.offers) {
    const typeName = offer.ticket.trim() || offer.name;
    const lote = {
      name: offer.name,
      amount: offer.amount,
      capacity: offer.capacity,
      endsOn: offer.endsAt ? wallClock(offer.endsAt, zone).date : '',
    };
    const current = types[types.length - 1];
    if (current && current.name === typeName && typeName !== '') {
      current.lotes.push(lote);
      continue;
    }
    types.push({ name: typeName, lotes: [lote] });
  }
  return types.length > 0 ? types : [{ name: '', lotes: [blankLote()] }];
}

function catalogFrom(types: readonly TypeDraft[], timeZone: string): LoteOffer[] {
  const offers: LoteOffer[] = [];
  for (const type of types) {
    for (const lote of type.lotes) {
      const amount = Number(lote.amount);
      const capacity = Number(lote.capacity);
      if (lote.name.trim() === '' || !Number.isInteger(capacity) || capacity < 1) {
        continue;
      }
      const endsAt = lote.endsOn ? instantFromWall(lote.endsOn, '23:59', timeZone) : '';
      offers.push({
        name: lote.name.trim(),
        amount,
        currency: 'EUR',
        capacity,
        ...(type.name.trim() ? { ticket: type.name.trim() } : {}),
        ...(endsAt ? { endsAt } : {}),
      });
    }
  }
  return loteOffers(offers);
}

function statusLabel(status: LoteStatus, label: (key: 'onSale' | 'scheduled' | 'soldOut' | 'loteEnded') => string): string {
  switch (status) {
    case 'on-sale':
      return label('onSale');
    case 'scheduled':
      return label('scheduled');
    case 'sold-out':
      return label('soldOut');
    case 'ended':
      return label('loteEnded');
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function statusClass(status: LoteStatus): string {
  switch (status) {
    case 'on-sale':
      return 'border-ozora-turquoise/30 bg-ozora-turquoise/10 text-ozora-turquoise';
    case 'scheduled':
      return 'border-ozora-yellow/25 bg-ozora-yellow/[0.08] text-ozora-yellow';
    case 'sold-out':
      return 'border-ozora-coral/25 bg-ozora-coral/[0.08] text-ozora-coral';
    case 'ended':
      return 'border-white/10 bg-white/[0.04] text-ozora-cream/55';
    default: {
      const unexpected: never = status;
      return unexpected;
    }
  }
}

function ticketEditorText(language: 'en' | 'pt') {
  return language === 'pt'
    ? {
        eyebrow: 'Inventário de ingressos',
        title: 'Ofertas e disponibilidade',
        description: 'Organize os tipos de ingresso e a sequência de lotes que o público verá.',
        groups: 'Tipos',
        tiers: 'Lotes',
        capacity: 'Capacidade',
        sold: 'Vendidos',
        available: 'em lotes abertos',
        onSale: 'lote(s) aberto(s)',
        group: 'Tipo',
        unnamedGroup: 'Tipo sem nome',
        removeType: 'Remover tipo',
        tier: 'Lote',
        soldOf: 'vendidos de',
        inventory: 'ingressos',
        actions: 'Ações do lote',
        saveHelp: 'Salve o rascunho ou publique as ofertas para disponibilizá-las.',
        saveChangesHelp: 'As alterações salvas atualizam a oferta pública.',
      }
    : {
        eyebrow: 'Ticket inventory',
        title: 'Offers and availability',
        description: 'Organize ticket types and the sequence of tiers your audience will see.',
        groups: 'Types',
        tiers: 'Tiers',
        capacity: 'Capacity',
        sold: 'Sold',
        available: 'in open tiers',
        onSale: 'open by schedule',
        group: 'Type',
        unnamedGroup: 'Unnamed type',
        removeType: 'Remove type',
        tier: 'Tier',
        soldOf: 'sold of',
        inventory: 'tickets',
        actions: 'Tier actions',
        saveHelp: 'Save as a draft or publish the offers to make them available.',
        saveChangesHelp: 'Saved changes update the public ticket offers.',
      };
}

function alreadyPublished(phase: EventPhase): boolean {
  switch (phase) {
    case 'draft':
      return false;
    case 'published':
    case 'ended':
      return true;
    default: {
      const unexpected: never = phase;
      return unexpected;
    }
  }
}

const detailsText = {
  en: {
    eyebrow: 'Event setup', title: 'Event details', intro: 'Set what appears on the public event page: the name, description, venue, dates and flyer.',
    essentials: 'Essentials', essentialsHelp: 'Use the public event name and tell guests what to expect.',
    schedule: 'Date and time', scheduleHelp: 'Enter times as they appear at the venue, including the next date if the event ends after midnight.',
    starts: 'Starts', ends: 'Ends (optional)', startDate: 'Start date', startTime: 'Start time', endDate: 'End date', endTime: 'End time',
    venueHelp: 'Choose a saved venue or add a new one. Choosing a venue may set the time zone.',
    flyerHelp: 'Preview the portrait flyer used on the public event page.',
    lineupHelp: 'Manage stages, sets and artist profiles in the Lineup workspace.', openLineup: 'Open Lineup',
    venueRequired: 'Choose a venue before saving.', timezoneRequired: 'Choose the event time zone before saving.',
    invalidSchedule: 'Check the start and end times. The end must be after the start, using a local time that exists in this time zone.',
    saveHelp: 'Save a draft. Publish when the event is ready for www.tropical-nomads.com.', liveHelp: 'Saved changes update the public event page.',
    publishTitle: 'Publish this event?',
    publishBody: 'This event will be public on www.tropical-nomads.com. Anyone can see the name, date, venue, flyer, lineup and tickets. Facebook does not let apps create events, so create the Facebook event and save its URL on Details.',
    publishConfirm: 'Publish event',
    unpublishTitle: 'Unpublish this event?',
    unpublishBody: 'This event will leave www.tropical-nomads.com and stay in admin as a draft. It stays hidden until you publish it again.',
    unpublishConfirm: 'Unpublish event',
    publishCancel: 'Cancel',
  },
  pt: {
    eyebrow: 'Configuração do evento', title: 'Detalhes do evento', intro: 'Define o que aparece na página pública: nome, descrição, local, datas e cartaz.',
    essentials: 'Informações essenciais', essentialsHelp: 'Indica o nome público do evento e explica aos participantes o que esperar.',
    schedule: 'Data e hora', scheduleHelp: 'Indica as horas locais do recinto. Se o evento terminar depois da meia-noite, escolhe a data seguinte.',
    starts: 'Início', ends: 'Fim (opcional)', startDate: 'Data de início', startTime: 'Hora de início', endDate: 'Data de fim', endTime: 'Hora de fim',
    venueHelp: 'Seleciona um local existente ou adiciona um novo. O local pode definir o fuso horário.',
    flyerHelp: 'Pré-visualiza o cartaz vertical usado na página pública do evento.',
    lineupHelp: 'Gere palcos, atuações e perfis dos artistas na área de Lineup.', openLineup: 'Abrir Lineup',
    venueRequired: 'Seleciona um local antes de guardar.', timezoneRequired: 'Seleciona o fuso horário antes de guardar.',
    invalidSchedule: 'Verifica os horários. O fim deve ser depois do início e ambas as horas devem existir neste fuso horário.',
    saveHelp: 'Guarda um rascunho. Publica quando o evento estiver pronto para www.tropical-nomads.com.', liveHelp: 'As alterações guardadas atualizam a página pública do evento.',
    publishTitle: 'Publicar este evento?',
    publishBody: 'Este evento ficará público em www.tropical-nomads.com. Qualquer pessoa poderá ver o nome, a data, o local, o cartaz, o lineup e os ingressos. O Facebook não deixa as apps criar eventos, por isso cria o evento no Facebook e guarda o URL em Detalhes.',
    publishConfirm: 'Publicar evento',
    unpublishTitle: 'Despublicar este evento?',
    unpublishBody: 'Este evento sai de www.tropical-nomads.com e fica no admin como rascunho. Continua oculto até voltares a publicar.',
    unpublishConfirm: 'Despublicar evento',
    publishCancel: 'Cancelar',
  },
} as const;

const phaseClass: Record<EventPhase, string> = {
  draft: 'border-ozora-yellow/20 bg-ozora-yellow/[0.07] text-ozora-yellow',
  published: 'border-ozora-turquoise/20 bg-ozora-turquoise/[0.07] text-ozora-turquoise',
  ended: 'border-white/10 bg-white/[0.04] text-ozora-cream/55',
};

const mobileAction = 'max-md:h-auto max-md:min-h-11 max-md:px-2 max-md:py-2 max-md:text-center';
const mobileIcon = 'max-md:size-11 max-md:shrink-0';
const mobileField = 'max-md:min-w-0 max-md:min-h-11 max-md:px-2.5 max-md:py-2';

export function AdminEventForm({
  values,
  artists,
  venues,
  sold,
  phase,
  initialGuestLists,
  dashboard,
  participants = [],
  publicSlug = '',
  embed,
  sharedLineup = false,
  scheduledArtists = '',
  lineupHref,
}: {
  values: AdminEventValues;
  artists: ArtistProfile[];
  venues: VenueChoice[];
  sold: Record<string, number>;
  phase: EventPhase;
  initialGuestLists: AdminGuestListField[];
  dashboard?: EventDashboardModel;
  participants?: readonly ParticipantRow[];
  publicSlug?: string;
  embed?: 'details' | 'offers' | 'lists';
  sharedLineup?: boolean;
  scheduledArtists?: string;
  lineupHref?: string;
}) {
  const { language } = useLanguage();
  const zones = timeZoneChoices();
  const knownZone = zones.includes(values.timezone) ? values.timezone : '';
  const matchedVenueId = venueIdFor(venues, { id: values.venueId, name: values.venueName, city: values.venueCity });
  const matchedCity = venues.find((place) => place.id === matchedVenueId)?.city || values.venueCity;
  const initialZone = knownZone || timezoneForCity(matchedCity) || '';
  const start = wallClock(values.dateStart, initialZone);
  const end = wallClock(values.dateEnd, initialZone);
  const [tab, setTab] = useState<'dashboard' | 'participants' | 'details' | 'lineup' | 'tickets' | 'lists'>(
    embed === 'offers' ? 'tickets' : embed === 'lists' ? 'lists' : embed === 'details' ? 'details' : initialEventTab(values.id),
  );
  const shown = embed === 'offers' ? 'tickets' : embed === 'lists' ? 'lists' : embed === 'details' ? 'details' : tab;
  const compactDetails = embed === 'details';
  const compactOffers = embed === 'offers';
  const compactLists = embed === 'lists';
  const [title, setTitle] = useState(values.title);
  const [description, setDescription] = useState(values.description);
  const [timezone, setTimezone] = useState(initialZone);
  const [startDate, setStartDate] = useState(start.date);
  const [startTime, setStartTime] = useState(start.time);
  const [endDate, setEndDate] = useState(end.date);
  const [endTime, setEndTime] = useState(end.time);
  const [places, setPlaces] = useState(venues);
  const [venueId, setVenueId] = useState(matchedVenueId);
  const [venueOpen, setVenueOpen] = useState(false);
  const [lineup, setLineup] = useState<LineupEntry[]>(() => {
    const entries = lineupArtists(
      values.artists.split('\n').map((name) => name.trim()).filter((name) => name !== ''),
      artists,
    );
    const title = normalizeSearch(values.title);
    const headliners =
      values.headliners ?? entries.filter((entry) => title.includes(normalizeSearch(entry.name))).map((entry) => entry.name);
    return entries.map((entry) => ({
      ...entry,
      ...(headliners.some((name) => name.toLowerCase() === entry.name.toLowerCase()) ? { headliner: true } : {}),
    }));
  });
  const [catalog, setCatalog] = useState(artists);
  const [query, setQuery] = useState('');
  const [draftName, setDraftName] = useState('');
  const [types, setTypes] = useState<TypeDraft[]>(() => typesFrom(values));
  const [guestLists, setGuestLists] = useState(initialGuestLists);
  const [imageFile, setImageFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [imageRemoved, setImageRemoved] = useState(false);
  const [editing, setEditing] = useState<ArtistProfile | undefined>();
  const [editorOpen, setEditorOpen] = useState(false);
  const [result, setResult] = useState<PartyFormResult | null>(null);
  const [detailsError, setDetailsError] = useState<'venueRequired' | 'timezoneRequired' | 'invalidSchedule'>();
  const [pending, setPending] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const saving = useRef(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const publishTitleId = useId();
  const publishBodyId = useId();
  const publishCancelRef = useRef<HTMLButtonElement>(null);
  const text = (key: Parameters<typeof adminText>[1]) => adminText(language, key);
  const detail = detailsText[language];
  const statuses = useMemo(() => loteStatuses(catalogFrom(types, timezone), sold, new Date()), [sold, timezone, types]);

  useEffect(() => {
    if (!imageFile) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const matches = catalog
    .filter((artist) => artist.name.toLowerCase().includes(query.trim().toLowerCase()) && query.trim() !== '')
    .filter((artist) => !lineup.some((entry) => entry.artistId === artist.id))
    .slice(0, 6);

  function addArtist(artist: ArtistProfile): void {
    setLineup((current) => (current.some((entry) => entry.artistId === artist.id) ? current : [...current, { name: artist.name, artistId: artist.id }]));
    setQuery('');
  }

  function addName(): void {
    const name = draftName.trim();
    if (name === '' || lineup.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
      return;
    }
    const known = catalog.find((artist) => artist.name.toLowerCase() === name.toLowerCase());
    setLineup((current) => [...current, known ? { name: known.name, artistId: known.id } : { name }]);
    setDraftName('');
  }

  function updateGuestList(index: number, patch: Partial<AdminGuestListField>): void {
    setGuestLists((current) =>
      current.map((list, itemIndex) => {
        if (itemIndex !== index || list.locked) {
          return list;
        }
        const next = { ...list, ...patch };
        if (next.channel !== 'online') {
          next.capacity = '';
        }
        return next;
      }),
    );
  }

  function chooseVenue(id: string, city?: string): void {
    setVenueId(id);
    const placeCity = city ?? places.find((place) => place.id === id)?.city ?? '';
    const zone = timezoneForCity(placeCity);
    if (zone) {
      setTimezone(zone);
    }
  }

  function chooseStartDate(value: string): void {
    const previousMorning = followingMorning(startDate);
    setStartDate(value);
    const morning = followingMorning(value);
    if (!morning || (endDate !== '' && (endDate !== previousMorning?.date || endTime !== previousMorning?.time))) {
      return;
    }
    setEndDate(morning.date);
    setEndTime(morning.time);
  }

  function updateType(index: number, next: TypeDraft): void {
    setTypes((current) => current.map((type, typeIndex) => (typeIndex === index ? next : type)));
  }

  function moveLote(typeIndex: number, loteIndex: number, direction: -1 | 1): void {
    setTypes((current) =>
      current.map((type, index) => {
        if (index !== typeIndex) {
          return type;
        }
        const target = loteIndex + direction;
        if (target < 0 || target >= type.lotes.length) {
          return type;
        }
        const lotes = type.lotes.slice();
        const [item] = lotes.splice(loteIndex, 1);
        if (!item) {
          return type;
        }
        lotes.splice(target, 0, item);
        return { ...type, lotes };
      }),
    );
  }

  useEffect(() => {
    if (!publishOpen && !unpublishOpen) {
      return;
    }
    publishCancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving.current) {
        setPublishOpen(false);
        setUnpublishOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [publishOpen, unpublishOpen]);

  async function unpublishEvent(): Promise<void> {
    if (!values.id || saving.current) {
      return;
    }
    saving.current = true;
    setPending(true);
    setResult(null);
    setUnconfirmed(false);
    try {
      const notice = await setEventPublicationAction(values.id, 'draft');
      if (notice === 'saved') {
        window.location.reload();
        return;
      }
      setResult({ notice: 'invalid' });
    } catch {
      setUnconfirmed(true);
    }
    saving.current = false;
    setPending(false);
  }

  async function saveForm(intent: 'save' | 'publish'): Promise<void> {
    if (saving.current) return;
    setResult(null);
    setUnconfirmed(false);
    setDetailsError(undefined);
    const data = new FormData();
    if (values.id) {
      data.set('id', values.id);
    }
    data.set('title', title);
    data.set('description', description);
    if (timezone === '' || venueId === '') {
      if (shown === 'details') setDetailsError(venueId === '' ? 'venueRequired' : 'timezoneRequired');
      setResult({ notice: 'invalid' });
      return;
    }
    data.set('timezone', timezone);
    data.set('venueId', venueId);
    const schedule = eventSchedule({ date: startDate, time: startTime }, { date: endDate, time: endTime }, timezone);
    if (shown === 'details' && !schedule.valid) {
      setDetailsError('invalidSchedule');
      setResult({ notice: 'invalid' });
      return;
    }
    data.set('dateStart', schedule.startsAt);
    data.set('dateEnd', schedule.endsAt);
    const scheduled = scheduledArtists.split('\n').map((name) => name.trim()).filter((name) => name !== '');
    const artistNames = sharedLineup && scheduled.length > 0 ? scheduled : lineup.map((entry) => entry.name);
    const headliners = artistNames.filter((name) => {
      const known = lineup.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
      return known ? known.headliner === true : normalizeSearch(title).includes(normalizeSearch(name));
    });
    data.set('artists', artistNames.join('\n'));
    data.set('headliners', headliners.join('\n'));
    data.set('intent', intent);
    data.set('imageAction', imageRemoved ? 'remove' : 'keep');
    if (imageFile) {
      data.set('image', imageFile);
    }
    for (const type of types) {
      for (const lote of type.lotes) {
        data.append('offerName', lote.name);
        data.append('offerAmount', lote.amount);
        data.append('offerCapacity', lote.capacity);
        data.append('offerTicket', type.name);
        data.append('offerEnds', lote.endsOn === '' ? '' : instantFromWall(lote.endsOn, '23:59', timezone));
      }
    }
    for (const list of guestLists) {
      data.append('guestListId', list.id);
      data.append('guestListName', list.name);
      data.append('guestListAmount', list.locked ? '0' : list.amount);
      data.append('guestListChannel', list.locked ? 'door' : list.channel);
      data.append('guestListCapacity', !list.locked && list.channel === 'online' ? list.capacity : '');
    }
    saving.current = true;
    setPending(true);
    try {
      const saved = await savePartyAction(data);
      setResult(saved);
      if (saved.notice === 'saved' && saved.id && saved.id !== values.id) {
        window.location.assign(`/admin/events/${saved.id}`);
        return;
      }
      if (saved.notice === 'saved' && intent === 'publish') {
        window.location.reload();
        return;
      }
    } catch {
      setUnconfirmed(true);
    }
    saving.current = false;
    setPending(false);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (saving.current) return;
    const submitter = event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null;
    const intent = submitter instanceof HTMLButtonElement && submitter.value === 'publish' ? 'publish' : 'save';
    if (intent === 'publish') {
      setPublishOpen(true);
      return;
    }
    await saveForm('save');
  }

  const whenLabel = eventWhenLabel(
    {
      dateStart: values.dateStart,
      ...(values.dateEnd.trim() !== '' ? { dateEnd: values.dateEnd } : {}),
      ...(values.timezone.trim() !== '' ? { timezone: values.timezone } : {}),
    },
    eventText(language, 'dateLocale'),
  );
  const priced = catalogFrom(types, timezone);
  const ticketCopy = ticketEditorText(language);
  const configuredTypeCount = types.filter((type) => type.name.trim() !== '' || type.lotes.some((lote) => lote.name.trim() !== '')).length;
  const totalCapacity = priced.reduce((total, offer) => total + offer.capacity, 0);
  const totalSold = priced.reduce((total, offer) => total + (sold[offer.name] ?? 0), 0);
  const availableCapacity = priced.reduce((total, offer, index) =>
    statuses[index] === 'on-sale' ? total + Math.max(0, offer.capacity - (sold[offer.name] ?? 0)) : total, 0);
  const onSaleCount = statuses.filter((status) => status === 'on-sale').length;
  const selectedVenue = places.find((place) => place.id === venueId);
  const zoneOptions = zones.map((zone) => ({ value: zone, label: zone }));
  const venueOptions = places.map((place) => ({ value: place.id, label: `${place.name}, ${place.city}` }));
  const scheduleFields = 'grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2';
  const scheduleControl = `${scheduleStyles.control} mt-2`;
  const scheduleInput = `${adminFieldClass} ${scheduleStyles.input} [color-scheme:dark]`;
  const offerField = `${adminFieldClass} mt-1.5 ${compactOffers ? mobileField : ''}`;
  const offerStat = `rounded-2xl border border-white/[0.08] bg-black/20 p-3.5 ${compactOffers ? 'max-md:min-w-0 max-md:rounded-xl max-md:p-2 max-md:[overflow-wrap:anywhere]' : ''}`;
  const offerIcon = compactOffers ? mobileIcon : undefined;

  return (
    <div className={embed ? 'min-w-0' : 'px-5 py-10 md:px-8 md:py-14'}>
      <form onSubmit={onSubmit} className="mx-auto min-w-0 max-w-6xl">
        {embed ? null : (
          <>
        <Button href="/admin/events" tone="back" size="sm">
          {text('back')}
        </Button>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ozora-cream md:text-4xl">
            {title.trim() || text(values.id ? 'editEvent' : 'newEvent')}
          </h1>
          <span className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${phaseClass[phase]}`}>
            {text(phase)}
          </span>
        </div>

        <div className="mt-6 flex flex-wrap gap-2" role="tablist">
          {values.id ? (
            <>
              <Button type="button" role="tab" aria-selected={shown === 'dashboard'} tone={shown === 'dashboard' ? 'primary' : 'ghost'} size="sm" onClick={() => setTab('dashboard')}>
                {text('dashboardTab')}
              </Button>
              <Button type="button" role="tab" aria-selected={shown === 'participants'} tone={shown === 'participants' ? 'primary' : 'ghost'} size="sm" onClick={() => setTab('participants')}>
                {text('participantsTab')}
              </Button>
            </>
          ) : null}
          <Button type="button" role="tab" aria-selected={shown === 'details'} tone={shown === 'details' ? 'primary' : 'ghost'} size="sm" onClick={() => setTab('details')}>
            {text('detailsTab')}
          </Button>
          {!sharedLineup ? (
            <Button type="button" role="tab" aria-selected={shown === 'lineup'} tone={shown === 'lineup' ? 'primary' : 'ghost'} size="sm" onClick={() => setTab('lineup')}>
              {text('lineup')}
            </Button>
          ) : null}
          {values.external ? null : (
            <>
              <Button type="button" role="tab" aria-selected={shown === 'tickets'} tone={shown === 'tickets' ? 'primary' : 'ghost'} size="sm" onClick={() => setTab('tickets')}>
                {text('ticketsTab')}
              </Button>
              <Button type="button" role="tab" aria-selected={shown === 'lists'} tone={shown === 'lists' ? 'primary' : 'ghost'} size="sm" onClick={() => setTab('lists')}>
                {text('guestListsTitle')}
              </Button>
            </>
          )}
        </div>
          </>
        )}

        {shown === 'dashboard' ? (
          dashboard && values.id ? <EventDashboard model={dashboard} slug={publicSlug || values.id} when={whenLabel} timeZone={values.timezone} /> : null
        ) : shown === 'participants' ? (
          values.id ? <EventParticipants rows={participants} eventId={values.id} /> : null
        ) : shown === 'details' ? (
          <fieldset disabled={values.external === true} className={`${embed ? 'mt-2' : 'mt-8'} min-w-0 space-y-5 border-0 p-0 ${compactDetails ? 'max-md:mt-0 max-md:space-y-3' : ''}`}>
            <header className={`rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,rgba(17,94,89,0.22),rgba(4,12,24,0.72)_58%)] p-5 md:p-7 ${compactDetails ? 'max-md:rounded-2xl max-md:p-3' : ''}`}>
              <p className={`text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise ${compactDetails ? 'max-md:hidden' : ''}`}>{detail.eyebrow}</p>
              <h2 className={`mt-2 font-display text-2xl font-bold tracking-tight text-ozora-cream md:text-3xl ${compactDetails ? 'max-md:mt-0 max-md:text-lg' : ''}`}>{detail.title}</h2>
              <p className="mt-1 text-sm leading-6 text-ozora-cream/70">{detail.intro}</p>
            </header>
            <div className={`grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,21rem)] lg:items-start ${compactDetails ? 'max-md:grid-cols-[minmax(0,1fr)] max-md:gap-3' : ''}`}>
              <div className={`min-w-0 space-y-5 ${compactDetails ? 'max-md:space-y-3' : ''}`}>
              <AdminSection icon={<FileText size={20} aria-hidden="true" />} title={detail.essentials} help={detail.essentialsHelp} compactMobile={compactDetails}>
                <label className="block text-sm font-bold">
                  {text('titleLabel')}
                  <input required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} className={`${adminFieldClass} mt-2`} />
                </label>
                <MarkdownField
                  id="event-description"
                  name="description"
                  value={description}
                  maxLength={4000}
                  rows={7}
                  label={text('description')}
                  boldLabel={text('boldText')}
                  italicLabel={text('italicText')}
                  help={text('markdownHelp')}
                  previewLabel={text('preview')}
                  compactMobile={compactDetails}
                  onChange={setDescription}
                />
              </AdminSection>
              <AdminSection icon={<MapPin size={20} aria-hidden="true" />} title={text('place')} help={detail.venueHelp} compactMobile={compactDetails}>
                <div className={`flex flex-wrap items-end gap-3 ${compactDetails ? 'max-md:grid max-md:grid-cols-[minmax(0,1fr)] max-md:gap-2' : ''}`}>
                  <div className={`block min-w-[min(100%,14rem)] flex-1 text-sm font-bold ${compactDetails ? 'max-md:min-w-0' : ''}`}>
                    {text('venue')}
                    <div className="mt-2">
                      <SelectField
                        ariaLabel={text('venue')}
                        value={venueId}
                        placeholder={text('chooseVenue')}
                        searchable
                        wrapOnMobile={compactDetails}
                        searchPlaceholder={text('searchVenue')}
                        emptyLabel={text('noVenue')}
                        onChange={chooseVenue}
                        options={venueOptions}
                      />
                    </div>
                  </div>
                  <Button type="button" tone="ghost" className={`shrink-0 ${compactDetails ? 'max-md:h-auto max-md:min-h-11 max-md:py-2' : ''}`} onClick={() => setVenueOpen(true)}>
                    {text('addVenue')}
                  </Button>
                </div>
                {selectedVenue ? (
                  <p className={`text-sm text-ozora-cream/80 ${compactDetails ? 'max-md:[overflow-wrap:anywhere]' : ''}`}>
                    <span className="font-bold text-ozora-cream">{text('city')}</span> {selectedVenue.city}
                  </p>
                ) : values.venueName ? (
                  <p className={`text-sm text-ozora-cream/55 ${compactDetails ? 'max-md:[overflow-wrap:anywhere]' : ''}`}>{[values.venueName, values.venueCity].filter((part) => part !== '').join(', ')}</p>
                ) : null}
              </AdminSection>
              <AdminSection icon={<CalendarDays size={20} aria-hidden="true" />} title={detail.schedule} help={detail.scheduleHelp} compactMobile={compactDetails}>
                <div className="space-y-4">
                  <fieldset className="min-w-0">
                    <legend className="mb-2 text-sm font-bold text-ozora-turquoise">{detail.starts}</legend>
                    <div className={scheduleFields}>
                      <label className="block min-w-0 text-sm font-bold">
                        {detail.startDate}
                        <span className={scheduleControl}>
                          <input required type="date" value={startDate} onChange={(event) => chooseStartDate(event.target.value)} className={scheduleInput} />
                        </span>
                      </label>
                      <label className="block min-w-0 text-sm font-bold">
                        {detail.startTime}
                        <span className={scheduleControl}>
                          <input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className={scheduleInput} />
                        </span>
                      </label>
                    </div>
                  </fieldset>
                  <fieldset className="min-w-0">
                    <legend className="mb-2 text-sm font-bold text-ozora-turquoise">{detail.ends}</legend>
                    <div className={scheduleFields}>
                      <label className="block min-w-0 text-sm font-bold">
                        {detail.endDate}
                        <span className={scheduleControl}>
                          <input type="date" value={endDate} onChange={(event) => {
                            setEndDate(event.target.value);
                            if (!event.target.value) setEndTime('');
                          }} className={scheduleInput} />
                        </span>
                      </label>
                      <label className="block min-w-0 text-sm font-bold">
                        {detail.endTime}
                        <span className={scheduleControl}>
                          <input type="time" disabled={!endDate} value={endTime} onChange={(event) => setEndTime(event.target.value)} className={`${scheduleInput} disabled:opacity-50`} />
                        </span>
                      </label>
                    </div>
                  </fieldset>
                </div>
                <div className="block text-sm font-bold">
                  {text('timezone')}
                  <div className="mt-2">
                    <SelectField
                      ariaLabel={text('timezone')}
                      value={timezone}
                      placeholder={text('chooseTimezone')}
                      searchable
                      wrapOnMobile={compactDetails}
                      searchPlaceholder={text('searchTimezone')}
                      emptyLabel={text('noTimezone')}
                      onChange={setTimezone}
                      options={zoneOptions}
                    />
                  </div>
                </div>
              </AdminSection>
              </div>
              <div className="min-w-0 space-y-3">
                <p className="px-1 text-sm text-ozora-cream/70">{detail.flyerHelp}</p>
                <CroppedImageField
                  preview={imageRemoved ? undefined : preview || values.imageUrl || undefined}
                  aspect={3 / 4}
                  aspectClass="aspect-[3/4]"
                  compactMobile={compactDetails}
                  output={eventCropSize}
                  fileName="flyer.webp"
                  byteLimit={eventFlyerByteLimit}
                  labels={{
                    title: text('flyer'), ratio: text('flyerRatio'), remove: text('removeImage'), noImage: text('noImage'),
                    placeholder: text('imagePlaceholder'), replace: text('replaceImage'), upload: text('uploadImage'),
                    help: text('imageHelp'), invalid: text('eventImageInvalid'), cropTitle: text('cropImage'), cropHelp: text('cropHelp'),
                    cancel: text('cancel'), zoom: text('zoom'), cropping: text('croppingImage'), use: text('useImage'),
                  }}
                  onChange={(next) => {
                    setImageFile(next.file);
                    setImageRemoved(next.removed);
                  }}
                />
                {lineupHref ? (
                  <aside className="rounded-2xl border border-white/10 bg-ozora-navy/35 p-4 text-sm text-ozora-cream/70">
                    <p>{detail.lineupHelp}</p>
                    <a href={lineupHref} className={`mt-2 inline-flex items-center gap-2 font-bold text-ozora-turquoise hover:underline ${compactDetails ? 'max-md:mt-1 max-md:min-h-11' : ''}`}>
                      {detail.openLineup}<ArrowRight size={15} aria-hidden="true" />
                    </a>
                  </aside>
                ) : null}
              </div>
            </div>
          </fieldset>
        ) : null}
        {shown === 'details' && values.external ? (
          <div className="mt-5">
            <AdminSection icon={<Music2 size={20} aria-hidden="true" />} title={text('lineup')} compactMobile={compactDetails}>
              {lineup.length === 0 ? <p className="text-sm text-ozora-cream/55">{text('lineupEmpty')}</p> : null}
              <div className="space-y-3">
                {lineup.map((entry) => {
                  const artist = catalog.find((item) => item.id === entry.artistId);
                  return (
                    <article key={`${entry.artistId ?? 'name'}-${entry.name}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                      {entry.headliner ? <Star size={16} className="shrink-0 text-ozora-yellow" fill="currentColor" aria-hidden="true" /> : null}
                      <ArtistFace artist={artist} />
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        {entry.artistId ? (
                          <a href={`/admin/artists/${entry.artistId}`} className="flex min-h-11 min-w-0 items-center rounded font-bold text-ozora-cream hover:text-ozora-yellow focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow md:min-h-0">
                            <span className="min-w-0 [overflow-wrap:anywhere] md:truncate">{entry.name}</span>
                          </a>
                        ) : (
                          <p className="min-w-0 font-bold [overflow-wrap:anywhere] md:truncate">{entry.name}</p>
                        )}
                        <CountryMark
                          flag={displayedCountryFlag(artist?.isoCountry, artist?.flag)}
                          className="shrink-0 text-xs text-ozora-cream/55"
                          flagClassName="h-2.5 w-3.5 shrink-0 rounded-[2px]"
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </AdminSection>
          </div>
        ) : null}
        {shown === 'lineup' && !embed && !sharedLineup ? (
            <div className="mt-8">
              <AdminSection icon={<Music2 size={20} aria-hidden="true" />} title={text('lineup')} help={text('lineupHelp')}>
                <label className="block text-sm font-bold">
                  {text('lineupSearch')}
                  <input value={query} onChange={(event) => setQuery(event.target.value)} className={`${adminFieldClass} mt-2`} />
                </label>
                {query.trim() !== '' && matches.length === 0 ? <p className="text-sm text-ozora-cream/55">{text('noArtists')}</p> : null}
                <div className="space-y-2">
                  {matches.map((artist) => (
                    <button
                      key={artist.id}
                      type="button"
                      onClick={() => addArtist(artist)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-left hover:border-ozora-turquoise/50"
                    >
                      <ArtistFace artist={artist} />
                      <span className="min-w-0">
                        <span className="block font-bold">{artist.name}</span>
                        <CountryMark flag={displayedCountryFlag(artist.isoCountry, artist.flag)} className="text-xs text-ozora-cream/55" />
                      </span>
                    </button>
                  ))}
                </div>
                {lineup.length === 0 ? <p className="text-sm text-ozora-cream/55">{text('lineupEmpty')}</p> : null}
                <div className="space-y-3">
                  {lineup.map((entry) => {
                    const artist = catalog.find((item) => item.id === entry.artistId);
                    return (
                      <article key={`${entry.artistId ?? 'name'}-${entry.name}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <button
                          type="button"
                          aria-pressed={entry.headliner === true}
                          aria-label={(entry.headliner ? text('clearHeadliner') : text('markHeadliner')).replaceAll('{name}', entry.name)}
                          onClick={() => setLineup((current) => current.map((item) => (item === entry ? { ...item, headliner: item.headliner !== true } : item)))}
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${entry.headliner ? 'bg-ozora-yellow/15 text-ozora-yellow' : 'text-ozora-cream/40 hover:text-ozora-yellow'}`}
                        >
                          <Star size={16} fill={entry.headliner ? 'currentColor' : 'none'} aria-hidden="true" />
                        </button>
                        <ArtistFace artist={artist} />
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          {entry.artistId ? (
                            <a href={`/artists/${entry.artistId}`} className="min-w-0 truncate font-bold text-ozora-cream hover:text-ozora-yellow">
                              {entry.name}
                            </a>
                          ) : (
                            <p className="min-w-0 truncate font-bold">{entry.name}</p>
                          )}
                          <CountryMark
                            flag={displayedCountryFlag(artist?.isoCountry, artist?.flag)}
                            className="shrink-0 text-xs text-ozora-cream/55"
                            flagClassName="h-2.5 w-3.5 shrink-0 rounded-[2px]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(artist ?? { id: '', name: entry.name, country: '', genres: [], bio: '', soundcloud: '', instagram: '', website: '' });
                            setEditorOpen(true);
                          }}
                          className="text-xs font-bold text-ozora-turquoise"
                        >
                          {text('editArtist')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLineup((current) => current.filter((item) => item !== entry))}
                          className="text-xs font-bold text-ozora-coral"
                        >
                          {text('removeLote')}
                        </button>
                      </article>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder={text('addName')} className={adminFieldClass} />
                  <Button type="button" tone="ghost" className="shrink-0" onClick={addName}>
                    {text('addName')}
                  </Button>
                </div>
              </AdminSection>
            </div>
        ) : null}
        {shown === 'tickets' ? (
          <div className={`mt-8 space-y-5 ${compactOffers ? 'max-md:mt-0 max-md:space-y-3' : ''}`}>
            <header className={`overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,rgba(17,94,89,0.22),rgba(4,12,24,0.72)_58%)] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.18)] md:p-7 ${compactOffers ? 'max-md:rounded-2xl max-md:p-3' : ''}`}>
              <p className={`text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise ${compactOffers ? 'max-md:hidden' : ''}`}>{ticketCopy.eyebrow}</p>
              <div className={`mt-2 flex flex-col gap-3 md:flex-row md:items-end md:justify-between ${compactOffers ? 'max-md:mt-0 max-md:gap-2' : ''}`}>
                <div className="max-w-2xl">
                  <h2 className={`font-display text-2xl font-bold tracking-tight text-ozora-cream md:text-3xl ${compactOffers ? 'max-md:text-lg' : ''}`}>{ticketCopy.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-ozora-cream/55">{ticketCopy.description}</p>
                </div>
                {onSaleCount > 0 ? (
                  <span className="inline-flex w-fit items-center gap-2 rounded-full border border-ozora-turquoise/25 bg-ozora-turquoise/10 px-3 py-1.5 text-xs font-bold text-ozora-turquoise">
                    <span className="h-2 w-2 rounded-full bg-ozora-turquoise" aria-hidden="true" />
                    {onSaleCount} / {priced.length} {ticketCopy.onSale}
                  </span>
                ) : null}
              </div>
              <dl className={`mt-6 grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3 ${compactOffers ? 'max-md:mt-3' : ''}`}>
                <div className={offerStat}>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-wider text-ozora-cream/45">{ticketCopy.groups}</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ozora-cream">{configuredTypeCount}</dd>
                </div>
                <div className={offerStat}>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-wider text-ozora-cream/45">{ticketCopy.tiers}</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ozora-cream">{priced.length}</dd>
                </div>
                <div className={offerStat}>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-wider text-ozora-cream/45">{ticketCopy.capacity}</dt>
                  <dd>
                    <span className="mt-1 block font-display text-2xl font-bold text-ozora-cream">{totalCapacity}</span>
                    <span className="mt-0.5 block text-xs text-ozora-cream/45">{availableCapacity} {ticketCopy.available}</span>
                  </dd>
                </div>
                <div className={offerStat}>
                  <dt className="text-[0.68rem] font-bold uppercase tracking-wider text-ozora-cream/45">{ticketCopy.sold}</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ozora-yellow">{totalSold}</dd>
                </div>
              </dl>
            </header>

            <section aria-label={text('ticketLadder')} className={`space-y-4 ${compactOffers ? 'max-md:space-y-3' : ''}`}>
              {types.map((type, typeIndex) => {
                const validTypeLotes = type.lotes
                  .map((lote) => priced.find((offer) => offer.name === lote.name.trim() && (offer.ticket ?? '') === type.name.trim()))
                  .filter((offer): offer is LoteOffer => offer !== undefined);
                const typeCapacity = validTypeLotes.reduce((total, offer) => total + offer.capacity, 0);
                return (
                  <fieldset key={`type-${typeIndex}`} className={`overflow-hidden rounded-[1.75rem] border border-white/10 bg-ozora-navy/55 shadow-[0_18px_50px_rgba(0,0,0,0.14)] ${compactOffers ? 'max-md:min-w-0 max-md:rounded-2xl' : ''}`}>
                    <legend className="sr-only">{type.name.trim() || `${ticketCopy.group} ${typeIndex + 1}`}</legend>
                    <div className={`border-b border-white/[0.08] bg-white/[0.025] p-4 md:px-5 md:py-4 ${compactOffers ? 'max-md:p-3' : ''}`}>
                      <div className={`flex items-start gap-3 ${compactOffers ? 'max-md:items-end max-md:gap-2' : ''}`}>
                        <span className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ozora-turquoise/10 text-xs font-bold text-ozora-turquoise ${compactOffers ? 'max-md:mb-1.5 max-md:mt-0' : ''}`}>
                          {typeIndex + 1}
                        </span>
                        <label className="min-w-0 flex-1 text-xs font-bold uppercase tracking-wide text-ozora-cream/50">
                          {text('typeName')}
                          <input
                            value={type.name}
                            placeholder={ticketCopy.unnamedGroup}
                            onChange={(event) => updateType(typeIndex, { ...type, name: event.target.value })}
                            className={`${offerField} font-semibold normal-case tracking-normal`}
                          />
                        </label>
                        <IconButton
                          label={ticketCopy.removeType}
                          title={ticketCopy.removeType}
                          className={`mt-5 text-ozora-coral hover:bg-ozora-coral/10 hover:text-ozora-coral ${compactOffers ? `${mobileIcon} max-md:mt-0` : ''}`}
                          onClick={() => setTypes((current) => current.filter((_item, index) => index !== typeIndex))}
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </IconButton>
                      </div>
                      <p className={`mt-2 pl-11 text-xs text-ozora-cream/40 ${compactOffers ? 'max-md:pl-10 max-md:text-ozora-cream/55' : ''}`}>
                        {type.lotes.length} {ticketCopy.tiers.toLowerCase()}
                        {typeCapacity > 0 ? ` · ${typeCapacity} ${ticketCopy.inventory}` : ''}
                      </p>
                    </div>

                    <div className={`space-y-3 p-3 md:p-4 ${compactOffers ? 'max-md:space-y-2 max-md:p-2' : ''}`}>
                      {type.lotes.map((lote, loteIndex) => {
                        const known = priced.findIndex(
                          (item) => item.name === lote.name.trim() && (item.ticket ?? '') === type.name.trim(),
                        );
                        const status = known >= 0 ? statuses[known] : undefined;
                        const soldCount = lote.name.trim() === '' ? 0 : (sold[lote.name.trim()] ?? 0);
                        return (
                          <article key={`lote-${typeIndex}-${loteIndex}`} className={`rounded-2xl border border-white/[0.08] bg-black/20 p-3.5 md:p-4 ${compactOffers ? 'max-md:rounded-xl max-md:p-2' : ''}`}>
                            <div className={`flex items-center gap-2 ${compactOffers ? 'max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-y-1' : ''}`}>
                              <p className="min-w-0 flex-1 text-xs font-bold uppercase tracking-[0.14em] text-ozora-cream/45">
                                {ticketCopy.tier} {loteIndex + 1}
                              </p>
                              {status ? (
                                <span className={`rounded-full border px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wide ${statusClass(status)} ${compactOffers ? 'max-md:col-span-full max-md:row-start-2 max-md:justify-self-start' : ''}`}>
                                  {statusLabel(status, text)}
                                </span>
                              ) : null}
                              <div className={`flex shrink-0 items-center ${compactOffers ? 'max-md:col-start-2 max-md:row-start-1' : ''}`} role="group" aria-label={ticketCopy.actions}>
                                <IconButton
                                  label={text('moveUp')}
                                  title={text('moveUp')}
                                  className={offerIcon}
                                  disabled={loteIndex === 0}
                                  onClick={() => moveLote(typeIndex, loteIndex, -1)}
                                >
                                  <ArrowUp size={16} aria-hidden="true" />
                                </IconButton>
                                <IconButton
                                  label={text('moveDown')}
                                  title={text('moveDown')}
                                  className={offerIcon}
                                  disabled={loteIndex === type.lotes.length - 1}
                                  onClick={() => moveLote(typeIndex, loteIndex, 1)}
                                >
                                  <ArrowDown size={16} aria-hidden="true" />
                                </IconButton>
                                <IconButton
                                  label={text('removeLote')}
                                  title={text('removeLote')}
                                  className={`text-ozora-coral hover:bg-ozora-coral/10 hover:text-ozora-coral ${offerIcon ?? ''}`}
                                  onClick={() => updateType(typeIndex, { ...type, lotes: type.lotes.filter((_item, index) => index !== loteIndex) })}
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                </IconButton>
                              </div>
                            </div>
                            <div className={`mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_7rem_7rem_10rem] ${compactOffers ? 'max-md:mt-2 max-md:grid-cols-2 max-md:gap-2' : ''}`}>
                              <label className={`block text-xs font-bold text-ozora-cream/70 ${compactOffers ? 'max-md:col-span-2' : ''}`}>
                                {text('loteName')}
                                <input value={lote.name} onChange={(event) => {
                                  const lotes = type.lotes.slice();
                                  const current = lotes[loteIndex];
                                  if (!current) return;
                                  lotes[loteIndex] = { ...current, name: event.target.value };
                                  updateType(typeIndex, { ...type, lotes });
                                }} className={offerField} />
                              </label>
                              <label className="block text-xs font-bold text-ozora-cream/70">
                                {text('price')}
                                <input value={lote.amount} onChange={(event) => {
                                  const lotes = type.lotes.slice();
                                  const current = lotes[loteIndex];
                                  if (!current) return;
                                  lotes[loteIndex] = { ...current, amount: event.target.value };
                                  updateType(typeIndex, { ...type, lotes });
                                }} inputMode="decimal" className={offerField} />
                              </label>
                              <label className="block text-xs font-bold text-ozora-cream/70">
                                {text('capacity')}
                                <input value={lote.capacity} onChange={(event) => {
                                  const lotes = type.lotes.slice();
                                  const current = lotes[loteIndex];
                                  if (!current) return;
                                  lotes[loteIndex] = { ...current, capacity: event.target.value };
                                  updateType(typeIndex, { ...type, lotes });
                                }} inputMode="numeric" className={offerField} />
                              </label>
                              <label className={`block text-xs font-bold text-ozora-cream/70 ${compactOffers ? 'max-md:col-span-2' : ''}`}>
                                {text('loteEnds')}
                                <span className={compactOffers ? `${scheduleStyles.control} mt-1.5 md:mt-0` : undefined}>
                                  <input type="date" value={lote.endsOn} onChange={(event) => {
                                    const lotes = type.lotes.slice();
                                    const current = lotes[loteIndex];
                                    if (!current) return;
                                    lotes[loteIndex] = { ...current, endsOn: event.target.value };
                                    updateType(typeIndex, { ...type, lotes });
                                  }} className={`${adminFieldClass} ${compactOffers ? `${scheduleStyles.input} max-md:[color-scheme:dark] md:mt-1.5` : 'mt-1.5'}`} />
                                </span>
                              </label>
                            </div>
                            {lote.capacity.trim() !== '' ? (
                              <p className={`mt-3 text-xs text-ozora-cream/45 ${compactOffers ? 'max-md:mt-2 max-md:[overflow-wrap:anywhere]' : ''}`}>
                                <span className="font-bold text-ozora-cream/70">{soldCount}</span> {ticketCopy.soldOf}{' '}
                                <span className="font-bold text-ozora-cream/70">{lote.capacity}</span>
                              </p>
                            ) : null}
                          </article>
                        );
                      })}
                      <Button
                        type="button"
                        tone="ghost"
                        size="sm"
                        icon={<Plus size={16} aria-hidden="true" />}
                        className={`w-full border-dashed md:w-auto ${compactOffers ? mobileAction : ''}`}
                        onClick={() => updateType(typeIndex, { ...type, lotes: [...type.lotes, blankLote()] })}
                      >
                        {text('addLote')}
                      </Button>
                    </div>
                  </fieldset>
                );
              })}
              <Button
                type="button"
                tone="ghost"
                icon={<Plus size={18} aria-hidden="true" />}
                className={`w-full border-dashed ${compactOffers ? mobileAction : ''}`}
                onClick={() => setTypes((current) => [...current, { name: '', lotes: [blankLote()] }])}
              >
                {text('addType')}
              </Button>
              <p className="px-1 text-xs leading-5 text-ozora-cream/40">{text('ticketHelp')}</p>
            </section>
          </div>
        ) : null}
        {shown === 'lists' ? (
          <div className={`mt-8 space-y-6 ${compactLists ? 'max-md:mt-0' : ''}`}>
            <AdminSection icon={<Ticket size={20} aria-hidden="true" />} title={text('guestListsTitle')} help={text('guestListHelp')} compactMobile={compactLists}>
              <GuestListRows
                lists={guestLists}
                compactMobile={compactLists}
                onPatch={updateGuestList}
                onRemove={(index) => setGuestLists((current) => current.filter((_item, itemIndex) => itemIndex !== index))}
                onParticipants={(id, participants) =>
                  setGuestLists((current) =>
                    current.map((item) => (item.id === id ? { ...item, participants, used: item.used || participants.length > 0 } : item)),
                  )
                }
              />
              <TextLink
                onClick={() =>
                  setGuestLists((current) => [...current, { id: '', name: '', amount: '', channel: 'door', capacity: '', locked: false, used: false, participants: [] }])
                }
                className={`inline-flex items-center gap-2 text-sm ${compactLists ? 'max-md:min-h-11 max-md:w-full max-md:justify-center max-md:rounded-xl max-md:border max-md:border-dashed max-md:border-white/15 max-md:px-2 max-md:py-2 max-md:text-center' : ''}`}
              >
                <Plus size={16} aria-hidden="true" />
                {text('addGuestList')}
              </TextLink>
            </AdminSection>
          </div>
        ) : null}

        {values.external ? <p className="mt-6 text-sm font-semibold text-ozora-coral">{text('externalNote')}</p> : null}

        {!values.external && embed === 'offers' ? (
          <footer className="tn-form-actions mt-6 max-md:mt-4 md:flex md:items-center md:justify-between md:gap-5">
            <div className="mb-3 min-w-0 md:mb-0">
              <div className="flex items-center gap-2 max-md:flex-wrap">
                <p className="font-display text-base font-bold text-ozora-cream">{ticketCopy.title}</p>
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide ${phaseClass[phase]}`}>
                  {text(phase)}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ozora-cream/45">{alreadyPublished(phase) ? ticketCopy.saveChangesHelp : ticketCopy.saveHelp}</p>
              {result?.notice === 'saved' ? <p role="status" className="mt-1 text-xs font-semibold text-emerald-300">{text('saved')}</p> : null}
              {!publishOpen && !unpublishOpen && (unconfirmed || result?.notice === 'invalid' || result?.notice === 'denied') ? <p role="alert" className="mt-1 text-xs font-semibold text-ozora-coral">{unconfirmed ? unconfirmedRequest(language) : text('invalid')}</p> : null}
            </div>
            <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0">
              {alreadyPublished(phase) ? (
                <>
                  <Button type="submit" name="intent" value="save" disabled={pending} className={`min-w-0 md:min-w-32 ${mobileAction}`}>
                    <PendingLabel pending={pending && !publishOpen && !unpublishOpen} label={text('saving')}>{text('saveChanges')}</PendingLabel>
                  </Button>
                  <Button type="button" tone="ghost" disabled={pending} className={`min-w-0 md:min-w-32 ${mobileAction}`} onClick={() => setUnpublishOpen(true)}>
                    {text('unpublish')}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="submit" name="intent" value="save" tone="ghost" disabled={pending} className={`min-w-0 md:min-w-32 ${mobileAction}`}>
                    <PendingLabel pending={pending && !publishOpen && !unpublishOpen} label={text('saving')}>{text('save')}</PendingLabel>
                  </Button>
                  <Button type="button" disabled={pending} className={`min-w-0 md:min-w-32 ${mobileAction}`} onClick={() => setPublishOpen(true)}>
                    {text('publish')}
                  </Button>
                </>
              )}
            </div>
          </footer>
        ) : !values.external && shown !== 'dashboard' && shown !== 'participants' ? (
          <footer className={`tn-form-actions mt-6 flex flex-wrap items-center gap-3 ${embed ? 'max-md:mt-4 max-md:grid max-md:grid-cols-2 max-md:items-stretch max-md:gap-2 max-md:[&>p]:col-span-full' : ''}`}>
            {shown === 'details' ? (
              <div className={`mr-auto min-w-0 ${compactDetails ? 'max-md:col-span-full' : ''}`}>
                <p className="font-display font-bold text-ozora-cream">{detail.title}</p>
                <p className="text-xs text-ozora-cream/70">{alreadyPublished(phase) ? detail.liveHelp : detail.saveHelp}</p>
              </div>
            ) : null}
            {alreadyPublished(phase) ? (
              <>
                <Button type="submit" name="intent" value="save" disabled={pending} className={`min-w-0 sm:min-w-40 ${embed ? mobileAction : ''}`}>
                  <PendingLabel pending={pending && !publishOpen && !unpublishOpen} label={text('saving')}>{text('saveChanges')}</PendingLabel>
                </Button>
                <Button type="button" tone="ghost" disabled={pending} className={`min-w-0 sm:min-w-40 ${embed ? mobileAction : ''}`} onClick={() => setUnpublishOpen(true)}>
                  {text('unpublish')}
                </Button>
              </>
            ) : (
              <>
                <Button type="submit" name="intent" value="save" tone="ghost" disabled={pending} className={`min-w-0 sm:min-w-40 ${embed ? mobileAction : ''}`}>
                  <PendingLabel pending={pending && !publishOpen && !unpublishOpen} label={text('saving')}>{text('save')}</PendingLabel>
                </Button>
                <Button type="button" disabled={pending} className={`min-w-0 sm:min-w-40 ${embed ? mobileAction : ''}`} onClick={() => setPublishOpen(true)}>
                  {text('publish')}
                </Button>
              </>
            )}
            {result?.notice === 'saved' ? <p role="status" className="basis-full text-sm font-semibold text-emerald-300">{text('saved')}</p> : null}
            {!publishOpen && !unpublishOpen && (unconfirmed || result?.notice === 'invalid' || result?.notice === 'denied') ? <p role="alert" className="basis-full text-sm font-semibold text-ozora-coral">{unconfirmed ? unconfirmedRequest(language) : shown === 'details' && detailsError ? detail[detailsError] : text('invalid')}</p> : null}
          </footer>
        ) : null}
      </form>
      {publishOpen || unpublishOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={(event) => {
            if (!saving.current && event.target === event.currentTarget) {
              setPublishOpen(false);
              setUnpublishOpen(false);
            }
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby={publishTitleId} aria-describedby={publishBodyId} className={`w-full max-w-md rounded-3xl border border-white/10 bg-ozora-navy p-6 shadow-2xl ${embed ? 'max-md:max-h-full max-md:overflow-y-auto max-md:p-4' : ''}`}>
            <h2 id={publishTitleId} className="font-display text-2xl font-bold text-ozora-cream">{unpublishOpen ? detail.unpublishTitle : detail.publishTitle}</h2>
            <p id={publishBodyId} className="mt-3 text-sm leading-6 text-ozora-cream/75">{unpublishOpen ? detail.unpublishBody : detail.publishBody}</p>
            {unconfirmed || result?.notice === 'invalid' || result?.notice === 'denied' ? (
              <p role="alert" className="mt-3 text-sm text-ozora-coral">{unconfirmed ? unconfirmedRequest(language) : detailsError ? detail[detailsError] : text('invalid')}</p>
            ) : null}
            <div className={`mt-6 flex flex-wrap justify-end gap-3 ${embed ? 'max-md:mt-4 max-md:grid max-md:grid-cols-2 max-md:gap-2' : ''}`}>
              <button
                ref={publishCancelRef}
                type="button"
                disabled={pending}
                onClick={() => {
                  setPublishOpen(false);
                  setUnpublishOpen(false);
                }}
                className={`min-h-11 rounded-full border border-white/15 px-4 text-sm font-bold text-ozora-cream hover:bg-white/10 ${embed ? mobileAction : ''}`}
              >
                {detail.publishCancel}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (unpublishOpen) {
                    void unpublishEvent();
                    return;
                  }
                  void saveForm('publish');
                }}
                className={`min-h-11 rounded-full px-4 text-sm font-bold text-ozora-ink disabled:opacity-60 ${unpublishOpen ? 'bg-ozora-coral' : 'bg-ozora-yellow'} ${embed ? mobileAction : ''}`}
              >
                <PendingLabel pending={pending} label={text('saving')}>{unpublishOpen ? detail.unpublishConfirm : detail.publishConfirm}</PendingLabel>
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <ArtistEditor
        artist={editing}
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSaved={(artist) => {
          setCatalog((current) => {
            const rest = current.filter((item) => item.id !== artist.id);
            return [...rest, artist].sort((left, right) => left.name.localeCompare(right.name));
          });
          setLineup((current) => {
            const exists = current.some((entry) => entry.artistId === artist.id || entry.name.toLowerCase() === artist.name.toLowerCase());
            if (!exists) {
              return [...current, { name: artist.name, artistId: artist.id }];
            }
            return current.map((entry) =>
              entry.artistId === artist.id || entry.name.toLowerCase() === artist.name.toLowerCase()
                ? { ...entry, name: artist.name, artistId: artist.id }
                : entry,
            );
          });
        }}
      />
      <VenueEditor
        open={venueOpen}
        compactMobile={compactDetails}
        onClose={() => setVenueOpen(false)}
        onSaved={(venue) => {
          setPlaces((current) => {
            const rest = current.filter((place) => place.id !== venue.id);
            return [...rest, venue].sort((left, right) => left.name.localeCompare(right.name));
          });
          chooseVenue(venue.id, venue.city);
        }}
      />
    </div>
  );
}

function GuestListRows({
  lists,
  compactMobile,
  onPatch,
  onRemove,
  onParticipants,
}: {
  lists: AdminGuestListField[];
  compactMobile: boolean;
  onPatch: (index: number, patch: Partial<AdminGuestListField>) => void;
  onRemove: (index: number) => void;
  onParticipants: (id: string, participants: AdminGuestPersonField[]) => void;
}) {
  return (
    <ul className="space-y-2">
      {lists.map((list, index) => (
        <GuestListRow
          key={list.id === '' ? `guest-list-${index}` : list.id}
          list={list}
          compactMobile={compactMobile}
          onPatch={(patch) => onPatch(index, patch)}
          onRemove={() => onRemove(index)}
          onParticipants={(participants) => onParticipants(list.id, participants)}
        />
      ))}
    </ul>
  );
}

function GuestField({ label, compactMobile, className = '', children }: {
  label: string;
  compactMobile: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={compactMobile ? 'mb-1 block text-xs font-bold text-ozora-cream/70 md:sr-only' : 'sr-only'}>{label}</span>
      {children}
    </label>
  );
}

function GuestListRow({
  list,
  compactMobile,
  onPatch,
  onRemove,
  onParticipants,
}: {
  list: AdminGuestListField;
  compactMobile: boolean;
  onPatch: (patch: Partial<AdminGuestListField>) => void;
  onRemove: () => void;
  onParticipants: (participants: AdminGuestPersonField[]) => void;
}) {
  const { language } = useLanguage();
  const text = (key: Parameters<typeof adminText>[1]) => adminText(language, key);
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(list.id === '');
  const [draft, setDraft] = useState({ guestId: '', name: '', email: '', observation: '' });
  const [adding, setAdding] = useState(false);
  const [request, setRequest] = useState<{ type: 'save' } | { type: 'remove'; id: string }>();
  const [failure, setFailure] = useState<'invalid' | 'unconfirmed'>();
  const busy = useRef(false);
  const pending = request !== undefined;
  const price = list.amount.trim() === '' || Number(list.amount) === 0 ? text('listFree') : list.amount;
  const fieldClass = `${adminFieldClass} ${compactMobile ? mobileField : ''}`;
  const personField = `${fieldClass} ${compactMobile ? 'max-md:placeholder:text-transparent' : ''}`;
  const iconClass = compactMobile ? mobileIcon : undefined;
  const expandedId = useId();

  async function updatePerson(next: NonNullable<typeof request>): Promise<void> {
    if (busy.current) return;
    busy.current = true;
    setRequest(next);
    setFailure(undefined);
    try {
      const result = next.type === 'remove'
        ? await removeGuestPersonAction({ listId: list.id, guestId: next.id })
        : await saveGuestPersonAction({
          listId: list.id,
          ...(draft.guestId === '' ? {} : { guestId: draft.guestId }),
          name: draft.name,
          email: draft.email,
          observation: draft.observation,
        });
      if (!result.ok || !result.participants) {
        setFailure('invalid');
        return;
      }
      if (next.type === 'save' || draft.guestId === next.id) {
        setDraft({ guestId: '', name: '', email: '', observation: '' });
      }
      if (next.type === 'save') setAdding(false);
      onParticipants(result.participants);
    } catch {
      setFailure('unconfirmed');
    } finally {
      busy.current = false;
      setRequest(undefined);
    }
  }

  const showForm = list.id !== '' && (adding || draft.guestId !== '');

  return (
    <li className={`rounded-2xl border border-white/10 ${compactMobile ? 'max-md:min-w-0 max-md:bg-black/15' : ''}`}>
      <div className={`flex items-center gap-2 px-3 py-2 ${compactMobile ? 'max-md:grid max-md:grid-cols-[minmax(0,1fr)] max-md:gap-1 max-md:px-2' : ''}`}>
        {editing && !list.locked ? (
          <div className={`grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_8rem_6rem] ${compactMobile ? 'max-md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]' : ''}`}>
            <GuestField label={text('guestListName')} compactMobile={compactMobile} className={compactMobile ? 'max-md:col-span-2' : ''}>
              <input value={list.name} readOnly={list.used} onChange={(event) => onPatch({ name: event.target.value })} className={`${fieldClass} min-w-0`} />
            </GuestField>
            <GuestField label={text('price')} compactMobile={compactMobile}>
              <input
                value={list.amount}
                inputMode="decimal"
                onChange={(event) => onPatch({ amount: event.target.value })}
                className={fieldClass}
              />
            </GuestField>
            <GuestField label={text('listWhere')} compactMobile={compactMobile}>
              <select value={list.channel} disabled={list.used} className={fieldClass} onChange={(event) => {
                const channel = event.target.value === 'online' ? 'online' : 'door';
                onPatch({ channel, capacity: channel === 'online' ? list.capacity : '' });
              }}>
                <option value="door">{text('listDoor')}</option>
                <option value="online">{text('listOnline')}</option>
              </select>
            </GuestField>
            {list.channel === 'online' ? (
              <GuestField label={text('capacity')} compactMobile={compactMobile}>
                <input value={list.capacity} inputMode="numeric" onChange={(event) => onPatch({ capacity: event.target.value })} className={fieldClass} />
              </GuestField>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={expanded ? expandedId : undefined}
            className={`min-w-0 flex-1 truncate px-1 py-2 text-left ${compactMobile ? 'max-md:flex max-md:min-h-11 max-md:items-center max-md:justify-between max-md:gap-2 max-md:whitespace-normal max-md:rounded-lg max-md:[overflow-wrap:anywhere]' : ''}`}
            onClick={() => setExpanded((current) => !current)}
          >
            <span className="min-w-0">
              <span className={`font-semibold text-ozora-cream ${compactMobile ? 'max-md:block' : ''}`}>{list.name || text('guestListName')}</span>
              <span className={`ml-2 text-sm text-ozora-cream/55 ${compactMobile ? 'max-md:ml-0' : ''}`}>{price}</span>
              <span className="ml-2 text-xs text-ozora-cream/45">{list.channel === 'online' ? text('listOnline') : text('listDoor')}</span>
            </span>
            {compactMobile ? <ChevronDown size={16} className={`shrink-0 text-ozora-cream/55 md:hidden ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" /> : null}
          </button>
        )}
        <span className={`flex shrink-0 ${compactMobile ? 'max-md:flex-wrap max-md:justify-end max-md:empty:hidden' : ''}`}>
          {list.locked ? null : (
            <IconButton label={text('editPerson')} className={iconClass} aria-pressed={editing} onClick={() => setEditing((current) => !current)}>
              <Pencil size={16} aria-hidden="true" />
            </IconButton>
          )}
          {list.id === '' ? null : (
            <IconButton
              label={text('addName')}
              className={iconClass}
              disabled={pending}
              onClick={() => {
                setExpanded(true);
                setAdding(true);
                setDraft({ guestId: '', name: '', email: '', observation: '' });
              }}
            >
              <UserPlus size={16} aria-hidden="true" />
            </IconButton>
          )}
          {list.locked || list.used ? null : (
            <IconButton label={text('removeGuestList')} className={iconClass} onClick={onRemove}>
              <Trash2 size={16} aria-hidden="true" />
            </IconButton>
          )}
        </span>
      </div>
      {expanded ? (
        <div id={expandedId} className={`space-y-3 border-t border-white/10 px-4 py-3 ${compactMobile ? 'max-md:px-2 max-md:py-2' : ''}`}>
          <ul className="space-y-1">
            {list.participants.map((person) => (
              <li key={person.id} className={`flex items-center justify-between gap-2 ${compactMobile ? 'max-md:border-b max-md:border-white/10 max-md:py-1 max-md:last:border-b-0' : ''}`}>
                <span className={`min-w-0 ${compactMobile ? 'max-md:[overflow-wrap:anywhere] max-md:[&>span]:whitespace-normal' : ''}`}>
                  <span className="block truncate text-sm font-semibold text-ozora-cream">{person.name}</span>
                  {person.email !== '' ? <span className="block truncate text-xs text-ozora-cream/55">{person.email}</span> : null}
                  {person.observation !== '' ? <span className="block truncate text-xs text-ozora-cream/55">{person.observation}</span> : null}
                </span>
                <span className="flex shrink-0">
                  <IconButton
                    label={text('editPerson')}
                    className={iconClass}
                    disabled={pending}
                    onClick={() => {
                      setAdding(false);
                      setDraft({ guestId: person.id, name: person.name, email: person.email, observation: person.observation });
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </IconButton>
                  <IconButton label={text('removePerson')} className={iconClass} disabled={pending} onClick={() => void updatePerson({ type: 'remove', id: person.id })}>
                    <PendingIcon pending={request?.type === 'remove' && request.id === person.id} label={language === 'pt' ? 'A remover…' : 'Removing…'}><Trash2 size={15} aria-hidden="true" /></PendingIcon>
                  </IconButton>
                </span>
              </li>
            ))}
          </ul>
          {showForm ? (
            <div className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
              <GuestField label={text('personName')} compactMobile={compactMobile}>
                <input value={draft.name} readOnly={pending} placeholder={text('personName')} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className={personField} />
              </GuestField>
              <GuestField label={text('personEmail')} compactMobile={compactMobile}>
                <input value={draft.email} readOnly={pending} inputMode="email" placeholder={text('personEmail')} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} className={personField} />
              </GuestField>
              <GuestField label={text('personNote')} compactMobile={compactMobile}>
                <input value={draft.observation} readOnly={pending} placeholder={text('personNote')} maxLength={500} onChange={(event) => setDraft((current) => ({ ...current, observation: event.target.value }))} className={personField} />
              </GuestField>
              <Button type="button" size="sm" className={compactMobile ? mobileAction : undefined} disabled={pending} onClick={() => void updatePerson({ type: 'save' })}>
                <PendingLabel pending={request?.type === 'save'} label={text('saving')}>{text('savePerson')}</PendingLabel>
              </Button>
            </div>
          ) : null}
          {failure ? <p role="alert" className="text-sm font-semibold text-ozora-coral">{failure === 'unconfirmed' ? unconfirmedRequest(language) : text('personInvalid')}</p> : null}
        </div>
      ) : null}
    </li>
  );
}

function ArtistFace({ artist }: { artist?: ArtistProfile }) {
  if (artist?.photo) {
    return <img src={artist.photo} alt="" className="h-12 w-12 rounded-full object-cover" />;
  }
  return <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-sm font-bold">{artist?.name.slice(0, 1) ?? '+'}</span>;
}
