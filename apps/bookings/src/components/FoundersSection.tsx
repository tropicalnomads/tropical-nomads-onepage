import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, MapPin } from 'lucide-react';
import { artistInitials, type Artist } from '@/lib/roster';
import { useI18n } from '@/i18n/I18nProvider';

interface FoundersSectionProps {
  founders: Artist[];
}

const FOUNDER_GRADIENTS = [
  'from-ozora-coral/50 to-ozora-yellow/40',
  'from-ozora-turquoise/50 to-ozora-green/40',
  'from-ozora-pink/50 to-ozora-turquoise/40',
];

export function FoundersSection({ founders }: FoundersSectionProps): JSX.Element | null {
  const { t } = useI18n();
  if (founders.length === 0) {
    return null;
  }

  return (
    <section id="founders" className="px-5 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ozora-turquoise">
          {t.foundersEyebrow}
        </p>
        <h2 className="mt-1 text-2xl font-bold text-ozora-cream md:text-3xl">{t.foundersTitle}</h2>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {founders.map((founder, index) => (
            <Link
              key={founder.slug}
              to={`/artist/${founder.slug}`}
              aria-label={t.viewArtistAria(founder.name)}
              className="group flex flex-col rounded-2xl border border-white/10 bg-black/20 p-6 transition hover:-translate-y-0.5 hover:border-ozora-pink/50 hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-pink"
            >
              <span
                aria-hidden="true"
                className={`flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br ${
                  FOUNDER_GRADIENTS[index % FOUNDER_GRADIENTS.length]
                } text-lg font-black text-ozora-cream`}
              >
                {artistInitials(founder.name)}
              </span>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-ozora-yellow">
                {founder.role}
              </p>
              <h3 className="mt-1 text-xl font-black text-ozora-cream group-hover:text-ozora-yellow">
                {founder.name}
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ozora-cream/70">
                <MapPin size={14} aria-hidden="true" />
                {founder.base}
              </p>
              <p className="mt-3 inline-flex items-center gap-2 text-xs text-ozora-cream/60">
                <Instagram size={14} aria-hidden="true" />
                {founder.genres.join(' · ')}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
