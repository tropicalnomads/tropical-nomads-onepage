import type { JSX } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function EventsSection(): JSX.Element {
  const { t } = useI18n();

  return (
    <section id="events" className="px-5 py-8 md:px-8">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-black/30 p-7 md:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ozora-turquoise">
          {t.eventsEyebrow}
        </p>
        <h2 className="mt-2 text-2xl font-black text-ozora-cream md:text-3xl">{t.eventsTitle}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ozora-cream/80">
          {t.eventsBody}
        </p>

        <a
          href="https://www.tropical-nomads.com"
          target="_blank"
          rel="noreferrer noopener"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-ozora-green px-5 py-3 text-sm font-bold text-ozora-ink transition hover:bg-ozora-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-ozora-navy"
        >
          {t.eventsCta}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
