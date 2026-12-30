'use client';

import type { Production } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { CountryMark } from '@web/components/ui/CountryMark';
import { ProductionMutationForm, MutationSubmit } from './AdminMutationForm';
import { NativeSelect } from '@web/components/ui/NativeSelect';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    back: 'Back to lineup', profile: 'Artist profile', profileMissing: 'Add nationality, genres, and biography', heading: 'Artist booking', contact: 'Contact & contract',
    phone: 'Phone / WhatsApp', email: 'Email', contract: 'Contract status', undecided: 'Not decided',
    notNeeded: 'Not needed', needed: 'Required', signed: 'Signed', payment: 'Payment', fee: 'Agreed fee',
    paid: 'Amount paid', travel: 'Travel & accommodation', arrival: 'Arrival', departure: 'Departure',
    costHint: 'Booking amounts are tracked here. Record expenses in Costs to include them in the event balance.',
    stay: 'Where they’re staying', logistics: 'Travel and pickup notes', travelHint: 'Use local event time. Leave these blank for local artists who don’t need arrangements.',
    rider: 'Technical rider', riderNotes: 'Equipment, soundcheck, and stage notes', files: 'Files',
    noFiles: 'No files attached.', contractFile: 'Contract', riderFile: 'Technical rider', otherFile: 'Other',
    attach: 'Attach a file (up to 5 MB)', fileKind: 'File type', remove: 'Remove', save: 'Save booking',
    saved: 'Booking saved.', invalid: 'Couldn’t save the booking. Check the fields and file size and try again.',
    conflict: 'This event changed while you were editing. Review the current booking and try again.',
  },
  pt: {
    back: 'Voltar ao lineup', profile: 'Perfil do artista', profileMissing: 'Adicionar nacionalidade, estilos e biografia', heading: 'Reserva do artista', contact: 'Contato e contrato',
    phone: 'Telefone / WhatsApp', email: 'E-mail', contract: 'Status do contrato', undecided: 'A definir',
    notNeeded: 'Não necessário', needed: 'Necessário', signed: 'Assinado', payment: 'Pagamento', fee: 'Cachê acordado',
    paid: 'Valor pago', travel: 'Viagem e hospedagem', arrival: 'Chegada', departure: 'Partida',
    costHint: 'Os valores da reserva ficam aqui. Registre as despesas em Custos para incluí-las no balanço do evento.',
    stay: 'Local de hospedagem', logistics: 'Notas de viagem e transporte', travelHint: 'Use o horário local do evento. Deixe em branco para artistas locais que não precisem de logística.',
    rider: 'Rider técnico', riderNotes: 'Equipamento, passagem de som e notas de palco', files: 'Arquivos',
    noFiles: 'Nenhum arquivo anexado.', contractFile: 'Contrato', riderFile: 'Rider técnico', otherFile: 'Outro',
    attach: 'Anexar arquivo (até 5 MB)', fileKind: 'Tipo de arquivo', remove: 'Remover', save: 'Salvar reserva',
    saved: 'Reserva salva.', invalid: 'Não foi possível salvar. Verifique os campos e o tamanho do arquivo.',
    conflict: 'O evento mudou durante a edição. Confira a reserva atual e tente novamente.',
  },
};

const card = 'min-w-0 rounded-2xl border border-white/10 bg-ozora-navy/45 p-3 sm:p-5';
const field = 'mt-1 block w-full min-w-0 rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-sm text-ozora-cream [color-scheme:dark]';
const label = 'block min-w-0 text-sm font-medium text-ozora-cream/85';
const title = 'mb-4 font-display text-lg font-bold text-ozora-cream';

export function ArtistBookingPanel({ production, base, artist, notice }: {
  production: Production;
  base: string;
  artist: { key: string; name: string; profileId?: string; country?: string; flag?: string; genres?: readonly string[] };
  notice: string | undefined;
}) {
  const { language } = useLanguage();
  const t = copy[language];
  const booking = production.artistBookings?.find((item) => item.id === artist.key);
  const currency = production.currency;
  return (
    <div key={`${artist.key}:${production.version}`} className="space-y-3 sm:space-y-5">
      <AdminLink href={`${base}?part=lineup`} className="text-sm font-semibold text-ozora-turquoise hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">← {t.back}</AdminLink>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-ozora-cream/65">{t.heading}</p>
        <h2 className="break-words font-display text-2xl font-bold text-ozora-cream sm:text-3xl">{artist.name}</h2>
        {artist.profileId ? (
          <AdminLink href={`/admin/artists/${artist.profileId}`} className="mt-1 inline-flex flex-wrap items-center gap-2 break-words text-sm text-ozora-turquoise hover:underline max-sm:min-h-11">
            {t.profile}
            {artist.flag || artist.country ? <CountryMark flag={artist.flag} country={artist.country} /> : null}
            {artist.genres?.length ? <span className="text-ozora-cream/70">{artist.genres.join(' · ')}</span> : null}
          </AdminLink>
        ) : <AdminLink href={`/admin/artists/guest?${new URLSearchParams({ name: artist.name })}`} className="mt-1 inline-flex items-center text-sm font-semibold text-ozora-yellow hover:underline max-sm:min-h-11">{t.profileMissing}</AdminLink>}
      </div>
      {notice === 'saved' ? <p role="status" className="text-sm text-ozora-turquoise">{t.saved}</p> : null}
      {notice === 'invalid' || notice === 'conflict' ? <p role="alert" className="text-sm text-ozora-coral">{t[notice]}</p> : null}
      <ProductionMutationForm className="grid gap-4 lg:grid-cols-2">
        <button type="submit" name="saveBooking" value="true" hidden>{t.save}</button>
        <input type="hidden" name="id" value={production.id} />
        <input type="hidden" name="version" value={production.version} />
        <input type="hidden" name="returnTo" value={base} />
        <input type="hidden" name="section" value="lineup" />
        <input type="hidden" name="intent" value="save-artist-booking" />
        <input type="hidden" name="bookingId" value={artist.key} />
        <input type="hidden" name="bookingName" value={artist.name} />
        <section className={card}>
          <h3 className={title}>{t.contact}</h3>
          <div className="grid gap-3">
            <label className={label}>{t.phone}<input className={field} name="phone" type="tel" maxLength={80} defaultValue={booking?.phone} /></label>
            <label className={label}>{t.email}<input className={field} name="email" type="email" maxLength={254} defaultValue={booking?.email} /></label>
            <label className={label}>{t.contract}
              <NativeSelect className={field} name="contract" defaultValue={booking?.contract ?? 'undecided'}>
                <option value="undecided">{t.undecided}</option><option value="not-needed">{t.notNeeded}</option>
                <option value="needed">{t.needed}</option><option value="signed">{t.signed}</option>
              </NativeSelect>
            </label>
          </div>
        </section>
        <section className={card}>
          <h3 className={title}>{t.payment}</h3>
          <div className="grid gap-3">
            <label className={label}>{t.fee} ({currency})<input className={field} name="fee" type="number" min="0" step="0.01" defaultValue={booking?.feeCents === undefined ? '' : booking.feeCents / 100} /></label>
            <label className={label}>{t.paid} ({currency})<input className={field} name="paid" type="number" min="0" step="0.01" defaultValue={booking?.paidCents === undefined ? '' : booking.paidCents / 100} /></label>
            <p className="text-xs text-ozora-cream/70">{t.costHint}</p>
          </div>
        </section>
        <section className={card}>
          <h3 className={title}>{t.travel}</h3>
          <p className="mb-3 text-xs text-ozora-cream/70">{t.travelHint}</p>
          <div className="grid gap-3">
            <label className={label}>{t.arrival}<input className={field} name="arrivesAt" type="datetime-local" defaultValue={booking?.arrivesAt} /></label>
            <label className={label}>{t.departure}<input className={field} name="departsAt" type="datetime-local" defaultValue={booking?.departsAt} /></label>
            <label className={label}>{t.stay}<input className={field} name="stay" maxLength={500} defaultValue={booking?.stay} /></label>
            <label className={label}>{t.logistics}<textarea className={field} name="logistics" rows={3} maxLength={6000} defaultValue={booking?.logistics} /></label>
          </div>
        </section>
        <section className={card}>
          <h3 className={title}>{t.rider}</h3>
          <label className={label}>{t.riderNotes}<textarea className={field} name="rider" rows={4} maxLength={6000} defaultValue={booking?.rider} /></label>
          <h3 className={`${title} mt-5 border-t border-white/10 pt-4`}>{t.files}</h3>
          {booking?.files.length ? (
            <ul className="mb-4 divide-y divide-white/10">
              {booking.files.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <a className="min-w-0 [overflow-wrap:anywhere] text-ozora-turquoise hover:underline max-sm:grid max-sm:min-h-11 max-sm:content-center" href={`/api/artist-booking-file?${new URLSearchParams({ production: production.id, file: file.id })}`}>
                    {file.name}<span className="block text-xs text-ozora-cream/70">{file.kind === 'contract' ? t.contractFile : file.kind === 'rider' ? t.riderFile : t.otherFile}</span>
                  </a>
                  <MutationSubmit formNoValidate name="removeFile" value={file.id} aria-label={`${t.remove}: ${file.name}`} className="shrink-0 rounded-lg border border-white/15 px-2 py-1 hover:text-ozora-coral max-sm:min-h-11">{t.remove}</MutationSubmit>
                </li>
              ))}
            </ul>
          ) : <p className="mb-3 text-sm text-ozora-cream/70">{t.noFiles}</p>}
          <div className="grid gap-3">
            <label className={label}>{t.fileKind}
              <NativeSelect className={field} name="fileKind" defaultValue="other">
                <option value="contract">{t.contractFile}</option><option value="rider">{t.riderFile}</option><option value="other">{t.otherFile}</option>
              </NativeSelect>
            </label>
            <label className={label}>{t.attach}<input className={field} name="file" type="file" /></label>
          </div>
        </section>
        <footer className="tn-form-actions flex justify-end lg:col-span-2">
          <MutationSubmit name="saveBooking" value="true" className="rounded-full bg-ozora-yellow px-5 py-2.5 text-sm font-bold text-ozora-ink max-sm:min-h-11 max-sm:w-full max-sm:rounded-xl">{t.save}</MutationSubmit>
        </footer>
      </ProductionMutationForm>
    </div>
  );
}
