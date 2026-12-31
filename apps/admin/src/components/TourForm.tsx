'use client';

import { CalendarRange, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { foldName, type BoardArtist, type Tour } from 'tropical-nomads-shared';
import type { ArtistProfile } from '@web/artists/profile';
import { ArtistEditor } from '@web/components/admin/ArtistEditor';
import { useLanguage } from '@web/i18n/provider';
import { artistGroupLabels, artistGroups, type ArtistGroup } from '../artist-groups';
import { groupArtistCatalog } from '../bookings-roster';
import { BookingsMutationForm, MutationSubmit } from './AdminMutationForm';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

const copy = {
  en: { artist: 'Artist', choose: 'Select an artist', search: 'Search artist catalog', noResults: 'No artists match. Try another name or add an artist.', addArtist: 'Add artist', added: (name: string) => `${name} added and selected.`, dates: 'Europe dates', month: 'Approximate months', exact: 'Exact dates', from: 'From', to: 'To', availability: 'Booking availability', open: 'Available for offers', closed: 'Dates locked', notes: 'Logistics notes', hint: 'Base city, preferred countries, travel days or other constraints.', create: 'Create tour', save: 'Save changes', saving: 'Saving…', cancel: 'Cancel' },
  pt: { artist: 'Artista', choose: 'Selecione um artista', search: 'Buscar no catálogo de artistas', noResults: 'Nenhum artista encontrado. Tente outro nome ou adicione um artista.', addArtist: 'Adicionar artista', added: (name: string) => `${name}: artista adicionado e selecionado.`, dates: 'Datas na Europa', month: 'Meses aproximados', exact: 'Datas exatas', from: 'De', to: 'Até', availability: 'Disponibilidade para bookings', open: 'Disponível para propostas', closed: 'Datas fechadas', notes: 'Notas de logística', hint: 'Cidade-base, países preferidos, dias de viagem ou outras restrições.', create: 'Criar tour', save: 'Salvar alterações', saving: 'Salvando…', cancel: 'Cancelar' },
};

const input = 'mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-ozora-navy px-3 py-2 text-sm text-ozora-cream [color-scheme:dark]';
type TourArtist = BoardArtist & { group?: ArtistGroup };

export function TourForm({ tour, artists, presetArtistId, version }: {
  tour?: Tour; artists: readonly TourArtist[]; presetArtistId?: string; version: number;
}) {
  const { language } = useLanguage();
  const t = copy[language];
  const [query, setQuery] = useState('');
  const [artistId, setArtistId] = useState(artists.some(({ id }) => id === presetArtistId) ? presetArtistId ?? '' : '');
  const [precision, setPrecision] = useState(tour?.precision ?? 'month');
  const [start, setStart] = useState(tour?.startsOn ?? '');
  const [end, setEnd] = useState(tour?.endsOn ?? '');
  const [artistDraft, setArtistDraft] = useState<ArtistProfile>();
  const [createdArtists, setCreatedArtists] = useState<TourArtist[]>([]);
  const [addedName, setAddedName] = useState('');
  const [savingTour, setSavingTour] = useState(false);
  const search = foldName(query);
  const catalog = createdArtists.length > 0
    ? [...artists, ...createdArtists.filter(({ id }) => !artists.some((artist) => artist.id === id))]
        .sort((a, b) => a.name.localeCompare(b.name))
    : artists;
  const matched = catalog.filter(({ name }) => foldName(name).includes(search));
  const selected = catalog.find(({ id }) => id === artistId);
  const options = selected && !matched.includes(selected) ? [selected, ...matched] : matched;
  const dateValue = (value: string) => precision === 'month' ? value.slice(0, 7) : value.length === 7 ? `${value}-01` : value;

  const form = (
    <BookingsMutationForm onPendingChange={setSavingTour} className={`bookings-card space-y-5 rounded-3xl border border-white/10 bg-ozora-navy/60 p-5 max-sm:space-y-3 sm:p-7 ${tour ? 'bookings-inline-form' : ''}`}>
      <input type="hidden" name="intent" value="save-tour" />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="returnTo" value={tour ? `/bookings/tours/${tour.id}` : `/bookings/tours/new${presetArtistId ? `?artist=${encodeURIComponent(presetArtistId)}` : ''}`} />
      {tour ? <><input type="hidden" name="id" value={tour.id} /><input type="hidden" name="artistId" value={tour.artistId} /></> : (
        <div className="space-y-2" data-bookings-artist-editor={artistDraft ? '' : undefined}>
          <label className="flex items-center gap-2 rounded-xl border border-white/15 px-3"><Search size={16} className="shrink-0" aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t.search} placeholder={t.search} className="min-h-11 w-full bg-transparent text-sm" /></label>
          <label className="block text-sm font-semibold">{t.artist}<NativeSelect className={input} name="artistId" required value={artistId} onChange={(event) => setArtistId(event.target.value)}>
            <option value="">{t.choose}</option>
            {artistGroups.map((group) => {
              const members = options.filter((option) => (option.group ?? 'guest') === group);
              return members.length > 0 && <optgroup key={group} label={artistGroupLabels[language][group]}>
                {members.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </optgroup>;
            })}
          </NativeSelect></label>
          {matched.length === 0 && <p role="status" className="text-sm text-ozora-cream/65">{t.noResults}</p>}
          <button type="button" disabled={savingTour} onClick={() => {
            setAddedName('');
            setArtistDraft({ id: '', name: matched.length === 0 ? query.trim().slice(0, 80) : '', country: '', genres: [], bio: '', soundcloud: '', instagram: '', website: '' });
          }} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-left text-sm font-bold text-ozora-turquoise hover:bg-white/10 disabled:opacity-60">
            <Plus size={16} className="shrink-0" aria-hidden="true" />{t.addArtist}
          </button>
          <p role="status" className="sr-only">{addedName ? t.added(addedName) : ''}</p>
        </div>
      )}
      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-2 inline-flex items-center gap-2 font-bold"><CalendarRange size={17} aria-hidden="true" />{t.dates}</legend>
        <div className="bookings-actions flex flex-wrap gap-2 [--bookings-actions:2]">
          {(['month', 'dates'] as const).map((value) => <label key={value} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${precision === value ? 'border-ozora-yellow/60 bg-ozora-yellow/10' : 'border-white/15'}`}><input type="radio" name="precision" value={value} checked={precision === value} onChange={() => setPrecision(value)} />{value === 'month' ? t.month : t.exact}</label>)}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm font-semibold">{t.from}<span className="bookings-date"><input className={input} name="startsOn" type={precision === 'month' ? 'month' : 'date'} required value={dateValue(start)} onChange={(event) => setStart(event.target.value)} /></span></label>
          <label className="min-w-0 text-sm font-semibold">{t.to}<span className="bookings-date"><input className={input} name="endsOn" type={precision === 'month' ? 'month' : 'date'} required min={dateValue(start) || undefined} value={dateValue(end)} onChange={(event) => setEnd(event.target.value)} /></span></label>
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">{t.availability}<NativeSelect className={input} name="availability" defaultValue={tour?.availability ?? 'open'}><option value="open">{t.open}</option><option value="closed">{t.closed}</option></NativeSelect></label>
      <label className="block text-sm font-semibold">{t.notes}<textarea className={input} name="note" rows={3} maxLength={500} placeholder={t.hint} defaultValue={tour?.note} /></label>
      <footer className={`bookings-actions tn-form-actions flex flex-wrap items-center justify-end gap-4 ${tour ? '' : '[--bookings-actions:2]'}`}>
        <MutationSubmit pendingLabel={t.saving} className="min-h-11 rounded-full bg-ozora-yellow px-5 text-sm font-bold text-ozora-ink">{tour ? t.save : t.create}</MutationSubmit>
        {!tour && <AdminLink className="text-sm text-ozora-cream/70 hover:underline max-sm:bg-white/5" href="/bookings/tours">{t.cancel}</AdminLink>}
      </footer>
    </BookingsMutationForm>
  );
  if (tour) return form;

  // Keep the editor a React sibling too: submit events from portals still bubble through React.
  return (
    <>
      {form}
      <ArtistEditor
        artist={artistDraft}
        open={!!artistDraft}
        createOnly
        onClose={() => setArtistDraft(undefined)}
        onSaved={(saved) => {
          const [artist] = groupArtistCatalog([saved], []);
          setCreatedArtists((current) => [...current.filter(({ id }) => id !== artist.id), artist]);
          setArtistId(saved.id);
          setQuery('');
          setAddedName(saved.name);
        }}
      />
    </>
  );
}
