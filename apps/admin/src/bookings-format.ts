import type { Locale, TourPrecision } from 'tropical-nomads-shared';

export function tourFormDate(value: string, precision: TourPrecision, edge: 'start' | 'end'): string {
  if (precision !== 'month' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return value;
  const bounds = monthBounds(Number(value.slice(0, 4)), Number(value.slice(5)));
  return bounds[edge];
}

export function shortRange(start: string, end: string, language: Locale): string {
  const part = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  if (start === end) {
    return part(start);
  }
  return language === 'pt' ? `${part(start)} a ${part(end)}` : `${part(start)} – ${part(end)}`;
}

const monthLabels = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  pt: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
} as const;

export function tourDateRange(start: string, end: string, precision: TourPrecision, language: Locale): string {
  const startYear = start.slice(0, 4);
  const endYear = end.slice(0, 4);
  const separator = language === 'pt' ? ' a ' : ' – ';
  if (precision === 'month') {
    const month = (iso: string) => monthLabels[language][Number(iso.slice(5, 7)) - 1];
    if (start.slice(0, 7) === end.slice(0, 7)) return `${month(start)} ${startYear}`;
    if (startYear === endYear) return `${month(start)}${separator}${month(end)} · ${startYear}`;
    return `${month(start)} ${startYear}${separator}${month(end)} ${endYear}`;
  }
  if (startYear === endYear) return `${shortRange(start, end, language)} · ${startYear}`;
  return `${shortRange(start, start, language)}/${startYear}${separator}${shortRange(end, end, language)}/${endYear}`;
}

export function monthNames(language: Locale): string[] {
  return [...monthLabels[language]];
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function yearFrom(value: string | undefined, today: string): number {
  if (value && /^\d{4}$/.test(value)) {
    const year = Number(value);
    if (year >= 2000 && year <= 2100) {
      return year;
    }
  }
  return Number(today.slice(0, 4));
}

export function monthBounds(year: number, month: number): { start: string; end: string } {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  return { start: `${year}-${mm}-01`, end: `${year}-${mm}-${String(last).padStart(2, '0')}` };
}
