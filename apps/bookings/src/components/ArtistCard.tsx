import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { artistInitials, type Artist } from '@/lib/roster';
import { ActBadge } from '@/components/ActBadge';
import { CountryFlag } from '@/components/CountryFlag';
import { useI18n } from '@/i18n/I18nProvider';

const AVATAR_GRADIENTS = [
  'from-ozora-turquoise/50 to-ozora-green/40',
  'from-ozora-coral/50 to-ozora-yellow/40',
  'from-ozora-pink/50 to-ozora-turquoise/40',
  'from-ozora-yellow/50 to-ozora-coral/40',
  'from-ozora-green/50 to-ozora-turquoise/40',
  'from-ozora-pink/50 to-ozora-yellow/40',
];

interface ArtistCardProps {
  artist: Artist;
  index?: number;
}

export function ArtistCard({ artist, index = 0 }: ArtistCardProps): JSX.Element {
  const { t } = useI18n();
  const gradient = AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length];

  return (
    <Link
      to={`/artist/${artist.slug}`}
      aria-label={t.viewArtistAria(artist.name)}
      className="group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-white/10 bg-black/20 p-5 transition hover:-translate-y-0.5 hover:border-ozora-turquoise/50 hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
    >
      <ArrowUpRight
        size={18}
        aria-hidden="true"
        className="absolute right-4 top-4 text-white/20 transition group-hover:text-ozora-yellow"
      />

      {artist.image ? (
        <img
          src={artist.image}
          alt=""
          className="h-12 w-12 rounded-full border border-white/15 object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className={`flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br ${gradient} text-sm font-black text-ozora-cream`}
        >
          {artistInitials(artist.name)}
        </span>
      )}

      <div>
        <h3 className="flex items-center gap-2 text-base font-bold text-ozora-cream">
          {artist.name}
          <CountryFlag isoCountry={artist.isoCountry} className="h-3.5 w-5" />
        </h3>
        <p className="mt-0.5 text-xs uppercase tracking-[0.08em] text-ozora-cream/55">
          {artist.genres.join(' · ')}
        </p>
      </div>

      <div className="mt-1 flex items-center">
        <ActBadge act={artist.act} />
      </div>
    </Link>
  );
}
