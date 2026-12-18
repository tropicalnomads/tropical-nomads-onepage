import { useMemo, type JSX } from 'react';
import type { Artist } from '@/lib/roster';
import { useI18n } from '@/i18n/I18nProvider';

interface TickerStripProps {
  artists: Artist[];
}

export function TickerStrip({ artists }: TickerStripProps): JSX.Element {
  const { t } = useI18n();

  const items = useMemo(() => {
    const base = [...t.tickerItems];
    if (artists.length > 0) {
      const names = [...artists]
        .map((artist) => artist.name)
        .sort((a, b) => a.localeCompare(b))
        .join(' \u00b7 ');
      base.push(`${t.artistsTickerLabel}: ${names}`);
    }
    return [...base, ...base];
  }, [artists, t]);

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-y border-white/10 bg-ozora-yellow/90 py-2.5"
    >
      <div className="flex w-max animate-[ticker_32s_linear_infinite] whitespace-nowrap">
        {items.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className="mx-8 text-xs font-bold uppercase tracking-[0.18em] text-ozora-ink"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
