'use client';

import { Mail, Send, ShieldCheck, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { ArtistOfferDraft, Locale } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { sendBookingMailAction } from '../bookings-actions';
import { useMutationLock } from './AdminMutationForm';
import { PendingLabel } from './AdminPending';
import { AdminLink } from './AdminLink';
import { BookingsConfirm } from './BookingsConfirm';

const fromAddress = 'Tropical Nomads Bookings <bookings@tropical-nomads.com>';
const mailbox = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

type SendRow = {
  id: string;
  to: string[];
  cc: string[];
  recipient: string;
  subject: string;
  status: 'delivered' | 'failed';
  at: string;
};

const copy = {
  en: {
    kicker: 'Bookings / Mail',
    title: 'Write from bookings',
    intro: 'Send a one-to-one message as bookings@. Replies still arrive in the current inboxes.',
    from: 'From',
    locked: 'This address is fixed.',
    to: 'To',
    cc: 'Cc',
    optional: 'Optional',
    add: 'Add an address and press Enter',
    subject: 'Subject',
    body: 'Message',
    preview: 'Preview',
    previewHelp: 'This is the plain-text message the recipient will read.',
    send: 'Review and send',
    confirmTitle: 'Send this message?',
    confirmBody: 'It will leave as bookings@tropical-nomads.com through Amazon SES.',
    cancel: 'Keep editing',
    confirm: 'Send now',
    sending: 'Sending…',
    sent: 'Message sent.',
    offerStatusFailed: 'Message sent, but the booking status could not be updated.',
    recent: 'Recent sends',
    empty: 'No messages sent from this desk yet.',
    delivered: 'Delivered',
    failed: 'Failed',
    invalid: 'Check the addresses, subject, and message.',
    denied: 'Only an admin can send this mail.',
    limit: 'This desk has reached its hourly send limit.',
    sandbox: 'Mail was not sent. SES may still be in sandbox, or the send was refused.',
    unconfirmed: 'Could not confirm the send. Check recent sends before trying again.',
    remove: 'Remove',
    offer: 'Artist offer',
    offerHelp: 'This draft offers the artist to the party. Edit anything before you send.',
    language: 'Draft language',
    english: 'English',
    portuguese: 'Portuguese',
    pickTour: 'Choose which tour to offer',
    back: 'Back',
    sentBack: 'Back to the tour',
  },
  pt: {
    kicker: 'Bookings / E-mail',
    title: 'Escrever como bookings',
    intro: 'Envie uma mensagem um a um como bookings@. As respostas continuam chegando nas caixas atuais.',
    from: 'De',
    locked: 'Este endereço é fixo.',
    to: 'Para',
    cc: 'Cc',
    optional: 'Opcional',
    add: 'Digite um endereço e pressione Enter',
    subject: 'Assunto',
    body: 'Mensagem',
    preview: 'Prévia',
    previewHelp: 'Esta é a mensagem em texto simples que o destinatário vai ler.',
    send: 'Revisar e enviar',
    confirmTitle: 'Enviar esta mensagem?',
    confirmBody: 'Ela sai como bookings@tropical-nomads.com pelo Amazon SES.',
    cancel: 'Continuar editando',
    confirm: 'Enviar agora',
    sending: 'Enviando…',
    sent: 'Mensagem enviada.',
    offerStatusFailed: 'Mensagem enviada, mas não foi possível atualizar o status do booking.',
    recent: 'Envios recentes',
    empty: 'Nenhuma mensagem saiu desta mesa ainda.',
    delivered: 'Entregue',
    failed: 'Falhou',
    invalid: 'Confira os endereços, o assunto e a mensagem.',
    denied: 'Só um admin pode enviar este e-mail.',
    limit: 'Esta mesa atingiu o limite de envios por hora.',
    sandbox: 'O e-mail não foi enviado. O SES ainda pode estar em sandbox, ou o envio foi recusado.',
    unconfirmed: 'Não foi possível confirmar o envio. Confira os envios recentes antes de tentar novamente.',
    remove: 'Remover',
    offer: 'Oferta de artista',
    offerHelp: 'Este rascunho oferece o artista à festa. Edite o que quiser antes de enviar.',
    language: 'Idioma do rascunho',
    english: 'Inglês',
    portuguese: 'Português',
    pickTour: 'Escolha a tour para oferecer',
    back: 'Voltar',
    sentBack: 'Voltar à tour',
  },
} as const;

const fieldClass = 'min-h-11 w-full rounded-xl border border-white/15 bg-ozora-navy px-3 text-sm text-ozora-cream';

function addAddress(list: string[], value: string): string[] {
  const address = value.trim().toLowerCase();
  if (!mailbox.test(address) || list.includes(address) || list.length >= 5) {
    return list;
  }
  return [...list, address];
}

function noticeFor(error: string, text: (typeof copy)[keyof typeof copy]): string {
  if (error.includes('not allowed')) return text.denied;
  if (error.includes('limit')) return text.limit;
  if (error.includes('not sent')) return text.sandbox;
  return text.invalid;
}

function startingAddresses(value: string | undefined): string[] {
  const address = value?.trim().toLowerCase() ?? '';
  return mailbox.test(address) ? [address] : [];
}

export function MailDesk({
  sends,
  initialTo,
  drafts,
  offer,
  tourChoices = [],
  partyId,
  backHref,
}: {
  sends: readonly SendRow[];
  initialTo?: string;
  drafts?: Record<Locale, ArtistOfferDraft>;
  offer?: { partyId: string; tourId: string; artistId: string; partyTitle: string; artistName: string };
  tourChoices?: readonly { id: string; artist: string }[];
  partyId?: string;
  backHref?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const start = drafts?.[language];
  const [to, setTo] = useState<string[]>(() => startingAddresses(start?.to ?? initialTo));
  const [cc, setCc] = useState<string[]>([]);
  const [toDraft, setToDraft] = useState('');
  const [ccDraft, setCcDraft] = useState('');
  const [draftLanguage, setDraftLanguage] = useState<Locale>(language);
  const [subject, setSubject] = useState(start?.subject ?? '');
  const [body, setBody] = useState(start?.body ?? '');
  const [confirm, setConfirm] = useState(false);
  const { active, lock, run } = useMutationLock<'send'>();
  const pending = active !== null;
  const [notice, setNotice] = useState('');
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const ready = to.length > 0 && subject.trim() !== '' && body.trim() !== '';
  const previewTo = useMemo(() => to.join(', '), [to]);
  const previewCc = useMemo(() => cc.join(', '), [cc]);

  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  function applyDraft(nextLanguage: Locale) {
    if (!drafts) {
      return;
    }
    const next = drafts[nextLanguage];
    setDraftLanguage(nextLanguage);
    setSubject(next.subject);
    setBody(next.body);
  }

  function commit(kind: 'to' | 'cc', value: string) {
    if (kind === 'to') {
      setTo((current) => addAddress(current, value));
      setToDraft('');
      return;
    }
    setCc((current) => addAddress(current, value));
    setCcDraft('');
  }

  function onChipKey(kind: 'to' | 'cc', event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
      event.preventDefault();
      commit(kind, kind === 'to' ? toDraft : ccDraft);
    }
  }

  function closeConfirmation() {
    if (!lock.current) setConfirm(false);
  }

  function send() {
    if (!ready) return;
    return run('send', async () => {
      setNotice('');
      try {
        const result = await sendBookingMailAction({
          to,
          cc,
          subject,
          body,
          ...(offer
            ? { partyId: offer.partyId, tourId: offer.tourId, artistId: offer.artistId }
            : partyId && initialTo && to.includes(initialTo.toLowerCase()) ? { partyId } : {}),
        });
        if (!result.ok) {
          setNotice(noticeFor(result.error, text));
          return;
        }
        setNotice(result.offerStatusFailed ? text.offerStatusFailed : text.sent);
        setTo([]);
        setCc([]);
        setSubject('');
        setBody('');
      } catch {
        setNotice(text.unconfirmed);
      } finally {
        setConfirm(false);
      }
    });
  }

  return (
    <main className="bookings-page mx-auto w-full max-w-6xl space-y-6 px-4 py-6 max-sm:space-y-3 md:px-8">
      <header className="bookings-hero rounded-3xl border border-white/10 bg-gradient-to-br from-ozora-yellow/15 via-ozora-navy/70 to-ozora-navy p-6 sm:p-8">
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ozora-turquoise max-sm:mb-1">{text.kicker}</p>
          <h1 className="font-display text-4xl font-bold text-ozora-cream md:text-5xl">{text.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-ozora-cream/75">{offer ? text.offerHelp : text.intro}</p>
        </div>
        {offer ? <p className="mt-3 text-sm font-semibold text-ozora-yellow">{text.offer}: {offer.artistName} · {offer.partyTitle}</p> : null}
        {backHref ? <AdminLink href={backHref} className="mt-3 inline-block text-sm font-semibold text-ozora-turquoise hover:underline max-sm:mt-0 max-sm:w-fit">{(notice === text.sent || notice === text.offerStatusFailed) && offer ? text.sentBack : text.back}</AdminLink> : null}
      </header>

      {tourChoices.length > 0 && partyId ? (
        <section className="bookings-card rounded-2xl border border-white/10 bg-ozora-navy/60 p-4">
          <h2 className="font-bold">{text.pickTour}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {tourChoices.map((choice) => (
              <li key={choice.id} className="min-w-0">
                <AdminLink href={`/bookings/mail?party=${encodeURIComponent(partyId)}&tour=${encodeURIComponent(choice.id)}`} className="inline-block rounded-full bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/15">{choice.artist}</AdminLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {notice ? <p ref={noticeRef} tabIndex={-1} role={notice === text.sent ? 'status' : 'alert'} className="rounded-2xl border border-white/10 bg-ozora-navy/70 px-4 py-3 text-sm text-ozora-cream">{notice}</p> : null}

      <div className="grid grid-cols-1 gap-6 max-sm:gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
        <section className="bookings-card min-w-0 space-y-4 rounded-3xl border border-white/10 bg-ozora-navy/60 p-4 max-sm:space-y-3 sm:p-6">
          <div>
            <span className="text-sm font-semibold text-ozora-cream/80">{text.from}</span>
            <div className="mt-2 flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-ozora-cream">
              <ShieldCheck size={16} className="shrink-0 text-ozora-turquoise" aria-hidden="true" />
              <span>{fromAddress}</span>
            </div>
            <span className="mt-1 block text-xs text-ozora-cream/55">{text.locked}</span>
          </div>

          <ChipField label={text.to} values={to} draft={toDraft} placeholder={text.add} removeLabel={text.remove}
            onDraft={setToDraft} onCommit={() => commit('to', toDraft)} onKey={(event) => onChipKey('to', event)}
            onRemove={(address) => setTo((current) => current.filter((item) => item !== address))} />
          <ChipField label={`${text.cc} · ${text.optional}`} values={cc} draft={ccDraft} placeholder={text.add} removeLabel={text.remove}
            onDraft={setCcDraft} onCommit={() => commit('cc', ccDraft)} onKey={(event) => onChipKey('cc', event)}
            onRemove={(address) => setCc((current) => current.filter((item) => item !== address))} />

          {drafts ? (
            <div className="bookings-actions flex flex-wrap gap-2 [--bookings-actions:2]">
              <span className="self-center text-sm font-semibold text-ozora-cream/80 max-sm:col-span-full">{text.language}</span>
              {(['en', 'pt'] as const).map((value) => (
                <button key={value} type="button" aria-pressed={draftLanguage === value} onClick={() => applyDraft(value)}
                  className={`min-h-10 rounded-full px-3 text-sm font-bold ${draftLanguage === value ? 'bg-ozora-yellow text-ozora-ink' : 'bg-white/10'}`}>
                  {value === 'en' ? text.english : text.portuguese}
                </button>
              ))}
            </div>
          ) : null}
          <label className="block">
            <span className="text-sm font-semibold text-ozora-cream/80">{text.subject}</span>
            <input className={`${fieldClass} mt-2`} maxLength={140} value={subject} onChange={(event) => setSubject(event.target.value)} />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-ozora-cream/80">{text.body}</span>
            <textarea className={`${fieldClass} mt-2 min-h-48 py-3`} maxLength={8000} value={body} onChange={(event) => setBody(event.target.value)} />
          </label>
          <footer className="bookings-actions tn-form-actions flex justify-end">
            <button type="button" disabled={!ready || pending} onClick={(event) => {
              event.currentTarget.focus();
              setConfirm(true);
            }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ozora-yellow px-5 text-sm font-bold text-ozora-ink disabled:opacity-40">
              <Send size={16} aria-hidden="true" />
              {text.send}
            </button>
          </footer>
        </section>

        <aside className="min-w-0 space-y-4 max-sm:space-y-3">
          <section className="bookings-card rounded-3xl border border-white/10 bg-ozora-navy/60 p-4 sm:p-6">
            <h2 className="font-display text-2xl font-bold">{text.preview}</h2>
            <p className="mt-1 text-sm text-ozora-cream/65">{text.previewHelp}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div><dt className="text-ozora-cream/55">{text.from}</dt><dd>{fromAddress}</dd></div>
              <div><dt className="text-ozora-cream/55">{text.to}</dt><dd>{previewTo || '—'}</dd></div>
              {previewCc ? <div><dt className="text-ozora-cream/55">{text.cc}</dt><dd>{previewCc}</dd></div> : null}
              <div><dt className="text-ozora-cream/55">{text.subject}</dt><dd>{subject || '—'}</dd></div>
            </dl>
            <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-black/20 p-4 text-sm text-ozora-cream/90 max-sm:mt-3 max-sm:p-3">{body || '—'}</pre>
          </section>

          <section className="bookings-card rounded-3xl border border-white/10 bg-ozora-navy/60 p-4 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold"><Mail size={20} aria-hidden="true" />{text.recent}</h2>
            {sends.length === 0 ? <p className="mt-3 text-sm text-ozora-cream/65">{text.empty}</p> : (
              <ul className="mt-4 space-y-3">
                {sends.map((send) => (
                  <li key={send.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <p className="font-semibold text-ozora-cream">{send.subject}</p>
                    <p className="mt-1 text-sm text-ozora-cream/70">{send.to.join(', ')}</p>
                    <p className="mt-2 text-xs text-ozora-cream/55">
                      {new Date(send.at).toLocaleString(language === 'pt' ? 'pt-BR' : 'en-GB')} · {send.status === 'delivered' ? text.delivered : text.failed}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {confirm ? (
        <BookingsConfirm titleId="mail-confirm-title" descriptionId="mail-confirm-description" onClose={closeConfirmation}>
          <h2 id="mail-confirm-title" className="font-display text-2xl font-bold">{text.confirmTitle}</h2>
          <p id="mail-confirm-description" className="mt-2 text-sm text-ozora-cream/75">{text.confirmBody}</p>
          <p className="mt-4 text-sm text-ozora-cream">{previewTo}</p>
          <p className="text-sm font-semibold text-ozora-cream">{subject}</p>
          <div className="bookings-actions mt-6 flex flex-wrap justify-end gap-2 [--bookings-actions:2] max-sm:mt-4">
            <button type="button" disabled={pending} onClick={closeConfirmation} className="min-h-11 rounded-full border border-white/20 px-4 text-sm font-bold disabled:opacity-60">{text.cancel}</button>
            <button type="button" disabled={pending} onClick={() => void send()} className="min-h-11 rounded-full bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink disabled:opacity-60">
              <PendingLabel pending={pending} label={text.sending}>{text.confirm}</PendingLabel>
            </button>
          </div>
        </BookingsConfirm>
      ) : null}
    </main>
  );
}

function ChipField({
  label, values, draft, placeholder, removeLabel, onDraft, onCommit, onKey, onRemove,
}: {
  label: string;
  values: readonly string[];
  draft: string;
  placeholder: string;
  removeLabel: string;
  onDraft: (value: string) => void;
  onCommit: () => void;
  onKey: (event: KeyboardEvent<HTMLInputElement>) => void;
  onRemove: (address: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-ozora-cream/80">{label}</label>
      <div className="mt-2 flex min-h-11 min-w-0 flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-ozora-navy px-2 py-2 max-sm:gap-1.5 max-sm:py-0">
        {values.map((address) => (
          <span key={address} className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-full bg-ozora-yellow/15 px-2 py-1 text-xs font-semibold text-ozora-yellow max-sm:rounded-xl max-sm:py-0 max-sm:pr-0">
            <span className="min-w-0">{address}</span>
            <button type="button" className="max-sm:grid max-sm:w-11 max-sm:shrink-0 max-sm:place-items-center max-sm:rounded-xl" aria-label={`${removeLabel} ${address}`} onClick={() => onRemove(address)}><X size={12} aria-hidden="true" /></button>
          </span>
        ))}
        <input id={id} inputMode="email" autoCapitalize="none" spellCheck={false} className="min-h-8 min-w-40 flex-1 bg-transparent text-sm text-ozora-cream outline-none max-sm:basis-full" value={draft} placeholder={placeholder}
          onChange={(event) => onDraft(event.target.value)} onBlur={onCommit} onKeyDown={onKey} />
      </div>
    </div>
  );
}
