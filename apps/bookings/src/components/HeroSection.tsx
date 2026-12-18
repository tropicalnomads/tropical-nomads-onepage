import type { JSX } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Ticket } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function HeroSection(): JSX.Element {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <section id="home" className="px-5 py-8 md:px-8">
      <div className="relative mx-auto max-w-3xl overflow-hidden rounded-3xl border border-white/10 bg-black/30 p-7 text-center shadow-2xl backdrop-blur-sm md:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-ozora-turquoise/20 blur-3xl"
        />

        <div className="relative">
          <img
            src="/branding/tropical-bookings-logo-horizontal-white.png"
            alt="Tropical Nomads Bookings"
            className="mx-auto h-16 w-auto object-contain md:h-20"
          />

          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-ozora-turquoise md:text-sm">
            {t.heroEyebrow}
          </p>

          <h1 className="mt-4 text-3xl font-black tracking-tight text-ozora-cream md:text-5xl">
            {t.heroTitleLine1}{' '}
            <span className="text-ozora-yellow">{t.heroTitleLine2}</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ozora-cream/85 md:text-lg">
            {t.heroDescription}
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/artists"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ozora-green px-5 py-3 text-sm font-bold text-ozora-ink transition hover:bg-ozora-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-ozora-navy sm:w-auto"
            >
              {t.heroViewRoster}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => navigate({ pathname: '/', hash: '#contact' })}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-ozora-pink/50 bg-ozora-pink/10 px-5 py-3 text-sm font-semibold text-ozora-cream transition hover:border-ozora-yellow hover:bg-ozora-yellow/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow sm:w-auto"
            >
              <Ticket size={16} aria-hidden="true" />
              {t.heroBookNow}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
