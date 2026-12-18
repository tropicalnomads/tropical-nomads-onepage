import { barSpan, tourWindow, type Tour } from 'tropical-nomads-shared';

type TourDates = Pick<Tour, 'startsOn' | 'endsOn' | 'precision'>;

export function toursByYear<T extends { tour: TourDates }>(rows: readonly T[]) {
  const years = new Map<number, { row: T; startsOn: string; endsOn: string; left: number; width: number }[]>();
  const windows = rows.map((row) => ({ row, ...tourWindow(row.tour) }))
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.endsOn.localeCompare(b.endsOn));
  for (const window of windows) {
    if (window.startsOn > window.endsOn) continue;
    const first = Number(window.startsOn.slice(0, 4));
    const last = Number(window.endsOn.slice(0, 4));
    for (let year = first; year <= last; year++) {
      const span = barSpan(window.startsOn, window.endsOn, year);
      if (!span) continue;
      const segments = years.get(year) ?? [];
      segments.push({ ...window, ...span });
      years.set(year, segments);
    }
  }
  return [...years].sort(([a], [b]) => b - a);
}
