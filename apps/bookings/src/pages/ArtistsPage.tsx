import { useEffect, useMemo, useState, type JSX } from 'react';
import { ArtistCard } from '@/components/ArtistCard';
import { EmptyState } from '@/components/EmptyState';
import { loadRoster, type Artist } from '@/lib/roster';
import { useI18n } from '@/i18n/I18nProvider';

export function ArtistsPage(): JSX.Element {
  const { t } = useI18n();
  const [artists, setArtists] = useState<Artist[]>([]);

  useEffect(() => {
    let active = true;
    loadRoster()
      .then((roster) => {
        if (active) {
          setArtists(roster);
        }
      })
      .catch(() => {
        // Leave roster empty on failure; EmptyState communicates the absence.
      });
    return () => {
      active = false;
    };
  }, []);

  const sortedArtists = useMemo(
    () => [...artists].sort((a, b) => a.name.localeCompare(b.name)),
    [artists],
  );

  return (
    <main className="px-5 py-10 md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ozora-turquoise">
          {t.artistsEyebrow}
        </p>
        <h1 className="mt-1 text-3xl font-black text-ozora-cream md:text-4xl">{t.artistsTitle}</h1>
        <p className="mt-2 max-w-2xl text-sm text-ozora-cream/75">{t.artistsSubtitle}</p>

        {sortedArtists.length === 0 ? (
          <div className="mt-8">
            <EmptyState title={t.artistsTitle} description={t.artistsSubtitle} />
          </div>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedArtists.map((artist, index) => (
              <ArtistCard key={artist.slug} artist={artist} index={index} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
