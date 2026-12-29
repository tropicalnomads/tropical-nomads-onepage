import { barSpan, type Locale, type Tour } from 'tropical-nomads-shared';
import { monthBounds, monthNames, tourDateRange } from '../bookings-format';
import { toursByYear } from '../tours-timeline';
import { AdminLink } from './AdminLink';

type TourRow = { tour: Tour; artist: string; talking: number; booked: number };
const columns = 'grid-cols-[11rem_minmax(0,1fr)] max-sm:grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[15rem_minmax(0,1fr)]';

export function ToursTimeline({ rows, language, labels }: {
  rows: readonly TourRow[];
  language: Locale;
  labels: Record<'timeline' | 'open' | 'closed' | 'month' | 'dates' | 'talking' | 'booked', string>;
}) {
  return (
    <div className="space-y-6">
      {toursByYear(rows).map(([year, segments]) => {
        const months = monthNames(language).map((label, index) => {
          const month = monthBounds(year, index + 1);
          return { label, ...barSpan(month.start, month.end, year) };
        });
        return (
          <section key={year} aria-labelledby={`tour-year-${year}`}>
            <h2 id={`tour-year-${year}`} className="mb-2 flex items-center gap-3 font-display text-2xl font-bold">
              {year}<span className="rounded-full bg-white/10 px-2.5 py-1 text-xs tabular-nums text-ozora-cream/75">{segments.length}</span>
            </h2>
            <div role="region" aria-label={`${labels.timeline} ${year}`} tabIndex={0} className="bookings-timeline overflow-x-auto rounded-2xl border border-white/10 bg-ozora-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-ozora-yellow">
              <div className="min-w-[48rem] max-sm:min-w-[44rem]">
                <div aria-hidden="true" className={`grid ${columns}`}>
                  <div className="sticky left-0 z-10 bg-ozora-navy" />
                  <div className="relative h-9">
                    {months.map(({ label, left, width }) => (
                      <span key={label} style={{ left: `${left}%`, width: `${width}%` }} className="absolute inset-y-0 border-l border-white/10 px-2 py-2 text-xs font-semibold text-ozora-cream/75">{label}</span>
                    ))}
                  </div>
                </div>
                <ul>
                  {segments.map(({ row: { tour, artist, talking, booked }, startsOn, endsOn, left, width }) => (
                    <li key={tour.id} className="border-t border-white/10">
                      <AdminLink href={`/bookings/tours/${tour.id}`} className={`group grid hover:bg-white/5 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ozora-yellow ${columns}`}>
                        <div className="sticky left-0 z-10 min-w-0 border-r border-white/10 bg-ozora-navy px-3 py-3 group-hover:text-ozora-yellow max-sm:px-2 max-sm:py-2">
                          <span className="block break-words font-bold">{artist}</span>
                          <span className="block text-xs text-ozora-cream/75">{tourDateRange(startsOn, endsOn, tour.precision, language)}</span>
                          <span className="block text-xs text-ozora-cream/65">{labels[tour.availability]} · {labels[tour.precision]}</span>
                          <span className="block text-xs text-ozora-cream/65">{talking} {labels.talking} · {booked} {labels.booked}</span>
                        </div>
                        <div aria-hidden="true" className="relative min-h-14">
                          {months.slice(1).map(({ label, left: line }) => <span key={label} style={{ left: `${line}%` }} className="absolute inset-y-0 border-l border-white/10" />)}
                          <span style={{ left: `${left}%`, width: `${width}%` }} className={`absolute top-1/2 h-3 -translate-y-1/2 rounded-sm ${tour.availability === 'open' ? 'bg-ozora-turquoise' : 'bg-ozora-yellow'} ${tour.precision === 'month' ? 'opacity-60' : ''}`} />
                        </div>
                      </AdminLink>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
