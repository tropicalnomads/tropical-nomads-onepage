import { useEffect, useState, type FormEvent, type JSX } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, Mail, Send } from 'lucide-react';
import { BOOKING_EMAIL, buildBookingMailto } from '@/lib/mailto';
import { findArtistBySlug, type Artist } from '@/lib/roster';
import { useI18n } from '@/i18n/I18nProvider';

interface ContactSectionProps {
  artists: Artist[];
}

const inputClass =
  'w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-ozora-cream placeholder:text-ozora-cream/40 outline-none transition focus:border-ozora-yellow/60 focus-visible:ring-2 focus-visible:ring-ozora-yellow/40';

export function ContactSection({ artists }: ContactSectionProps): JSX.Element {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [event, setEvent] = useState('');
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');
  const [artist, setArtist] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const slug = searchParams.get('artist');
    if (!slug) {
      return;
    }
    const match = findArtistBySlug(artists, slug);
    if (match) {
      setArtist(match.name);
    }
  }, [searchParams, artists]);

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>): void => {
    formEvent.preventDefault();
    const mailto = buildBookingMailto({ name, email, event, city, date, artist, message });
    window.location.href = mailto;
  };

  const handleCopy = (): void => {
    void navigator.clipboard?.writeText(BOOKING_EMAIL).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <section id="contact" className="px-5 py-8 md:px-8">
      <div className="mx-auto grid max-w-5xl gap-8 rounded-3xl border border-white/10 bg-black/30 p-6 md:grid-cols-2 md:p-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ozora-turquoise">
            {t.contactEyebrow}
          </p>
          <h2 className="mt-2 text-3xl font-black text-ozora-cream md:text-4xl">
            {t.contactTitle}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ozora-cream/80">{t.contactSubtitle}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={`mailto:${BOOKING_EMAIL}`}
              className="inline-flex items-center gap-2 text-sm font-semibold text-ozora-yellow hover:underline"
            >
              <Mail size={16} aria-hidden="true" />
              {BOOKING_EMAIL}
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-ozora-cream/80 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
            >
              <Copy size={13} aria-hidden="true" />
              {copied ? t.copiedMsg : t.copyEmail}
            </button>
          </div>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
          <input
            className={inputClass}
            type="text"
            placeholder={t.formName}
            value={name}
            onChange={(changeEvent) => setName(changeEvent.target.value)}
            aria-label={t.formName}
            required
          />
          <input
            className={inputClass}
            type="email"
            placeholder={t.formEmail}
            value={email}
            onChange={(changeEvent) => setEmail(changeEvent.target.value)}
            aria-label={t.formEmail}
            required
          />
          <input
            className={inputClass}
            type="text"
            placeholder={t.formEvent}
            value={event}
            onChange={(changeEvent) => setEvent(changeEvent.target.value)}
            aria-label={t.formEvent}
          />
          <input
            className={inputClass}
            type="text"
            placeholder={t.formCity}
            value={city}
            onChange={(changeEvent) => setCity(changeEvent.target.value)}
            aria-label={t.formCity}
          />
          <input
            className={inputClass}
            type="text"
            placeholder={t.formDate}
            value={date}
            onChange={(changeEvent) => setDate(changeEvent.target.value)}
            aria-label={t.formDate}
          />
          <input
            className={inputClass}
            type="text"
            placeholder={t.formArtist}
            value={artist}
            onChange={(changeEvent) => setArtist(changeEvent.target.value)}
            aria-label={t.formArtist}
          />
          <textarea
            className={`${inputClass} min-h-[96px] resize-y`}
            placeholder={t.formMessage}
            value={message}
            onChange={(changeEvent) => setMessage(changeEvent.target.value)}
            aria-label={t.formMessage}
            rows={3}
          />
          <p className="text-center text-xs text-ozora-cream/50">{t.formNote}</p>
          <footer className="tn-form-actions">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ozora-yellow px-5 py-3 text-sm font-bold text-ozora-ink transition hover:bg-ozora-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
            >
              <Send size={16} aria-hidden="true" />
              {t.formSubmit}
            </button>
          </footer>
        </form>
      </div>
    </section>
  );
}
