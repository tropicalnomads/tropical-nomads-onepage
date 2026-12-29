'use client';

import { ArrowRight, MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
import { formatMoney, type Locale, type Production } from 'tropical-nomads-shared';
import { eventDateStub, eventWhenLabel } from '@web/admin/event-board';
import { adminText, eventText } from '@web/i18n/copy';
import { useLanguage } from '@web/i18n/provider';
import { showsInYear, startYear, type EventActivity, type YearCounts, type summarizeEventActivity } from '../year-board';
import { upcomingSpotlight, type UpcomingEntry, type UpcomingTiming } from '../upcoming';
import { beginEventAction } from '@web/admin/actions';
import { AdminMutationForm, MutationSubmit, ProductionMutationForm } from './AdminMutationForm';

export interface YearPartyRow {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string;
  timezone?: string;
  place: string;
  phase: 'draft' | 'published' | 'ended';
  external: boolean;
  cancelled?: boolean;
  productionHref?: string;
  flyerSrc?: string;
  activity?: EventActivity;
  finance?: {
    currency: Production['currency'];
    resultCents: number;
    incomeCents?: number;
    costCents?: number;
  };
}

const labels: Record<
  Locale,
  {
    title: string;
    shows: string;
    sold: string;
    sales: string;
    checkedIn: string;
    attendanceCoverage: string;
    averageTickets: string;
    salesCoverage: string;
    empty: string;
    production: string;
    result: string;
    net: string;
    income: string;
    ticketMoney: string;
    went: string;
    externalTicketing: string;
    costs: string;
    sheet: string;
    loose: string;
    cancelled: string;
    years: string;
    upcoming: string;
    nextShow: string;
    daysToGo: string;
    dayToGo: string;
    today: string;
    todayHint: string;
    tomorrow: string;
    underway: string;
    lastDay: string;
    dayLeft: string;
    daysLeft: string;
    endsTomorrow: string;
    endsIn: string;
    inDays: string;
    daysLeftCount: string;
    also: string;
    more: string;
  }
> = {
  en: {
    title: 'Events overview',
    shows: 'Events',
    sold: 'Tickets sold',
    sales: 'Ticket sales',
    checkedIn: 'Checked in',
    attendanceCoverage: 'Across {count} events with attendance records',
    averageTickets: 'Avg. tickets per past event',
    salesCoverage: 'Across {count} past events with sales records',
    empty: 'No events in this year.',
    production: 'New event',
    result: 'Result',
    net: 'Recorded net',
    income: 'Recorded revenue',
    ticketMoney: 'Ticket money',
    went: 'People who went',
    externalTicketing: 'External ticketing',
    costs: 'Recorded costs',
    sheet: 'Bring the 2025–2026 sheet',
    loose: 'Not on the public site',
    cancelled: 'Cancelled',
    years: 'Year',
    upcoming: 'Upcoming',
    nextShow: 'Next event',
    daysToGo: 'days to go',
    dayToGo: 'day to go',
    today: 'Today',
    todayHint: 'Starts today',
    tomorrow: 'Tomorrow',
    underway: 'On now',
    lastDay: 'Last day',
    dayLeft: 'day left',
    daysLeft: 'days left',
    endsTomorrow: 'Ends tomorrow',
    endsIn: 'Ends in {count} days',
    inDays: 'in {count} days',
    daysLeftCount: '{count} days left',
    also: 'Also coming',
    more: '{count} more',
  },
  pt: {
    title: 'Visão geral de eventos',
    shows: 'Eventos',
    sold: 'Ingressos vendidos',
    sales: 'Vendas de ingressos',
    checkedIn: 'Validados',
    attendanceCoverage: 'Em {count} eventos com público registrado',
    averageTickets: 'Média de ingressos por evento passado',
    salesCoverage: 'Em {count} eventos passados com vendas registradas',
    empty: 'Não há eventos neste ano.',
    production: 'Novo evento',
    result: 'Resultado',
    net: 'Saldo registrado',
    income: 'Receita registrada',
    ticketMoney: 'Dinheiro dos ingressos',
    went: 'Pessoas que foram',
    externalTicketing: 'Bilheteria externa',
    costs: 'Custos registrados',
    sheet: 'Trazer a planilha de 2025–2026',
    loose: 'Fora do site',
    cancelled: 'Cancelada',
    years: 'Ano',
    upcoming: 'Próximas',
    nextShow: 'Próximo evento',
    daysToGo: 'dias para a próxima',
    dayToGo: 'dia para a próxima',
    today: 'Hoje',
    todayHint: 'Começa hoje',
    tomorrow: 'Amanhã',
    underway: 'A decorrer',
    lastDay: 'Último dia',
    dayLeft: 'dia até o fim',
    daysLeft: 'dias até o fim',
    endsTomorrow: 'Termina amanhã',
    endsIn: 'Termina em {count} dias',
    inDays: 'em {count} dias',
    daysLeftCount: '{count} dias até o fim',
    also: 'Também a seguir',
    more: 'e mais {count}',
  },
};

type RowKind = 'party' | 'production';

function moneyClass(cents: number | undefined): string {
  if (cents === undefined || cents === 0) {
    return 'text-ozora-cream/55';
  }
  if (cents < 0) {
    return 'text-ozora-coral';
  }
  return 'text-ozora-turquoise';
}

function showsRange(when: string): boolean {
  return when.includes('–');
}

function resultFrame(cents: number | undefined): string {
  if (cents === undefined || cents === 0) {
    return 'border-white/10 bg-white/[0.03]';
  }
  if (cents < 0) {
    return 'border-ozora-coral/35 bg-ozora-coral/[0.07]';
  }
  return 'border-ozora-turquoise/35 bg-ozora-turquoise/[0.07]';
}

function EventMetrics({
  row,
  text,
  locale,
  className,
  compact = false,
}: {
  row: YearPartyRow;
  text: YearCopy;
  locale: string;
  className: string;
  compact?: boolean;
}) {
  const metrics: { label: string; value: string; color?: string }[] = [];
  const numbers = new Intl.NumberFormat(locale);
  if (row.activity?.ticketsSold !== undefined) {
    metrics.push({ label: text.sold, value: numbers.format(row.activity.ticketsSold) });
  }
  if (row.activity?.attendance !== undefined) {
    metrics.push({ label: text.went, value: numbers.format(row.activity.attendance) });
  }
  if (row.activity?.checkedIn !== undefined) {
    metrics.push({ label: text.checkedIn, value: numbers.format(row.activity.checkedIn) });
  }
  const finance = row.finance;
  if (finance !== undefined) {
    for (const [label, cents] of [[row.activity?.externalTicketing ? text.ticketMoney : text.income, finance.incomeCents], [text.costs, finance.costCents]] as const) {
      if (cents !== undefined) {
        metrics.push({
          label,
          value: formatMoney(cents, finance.currency),
          ...(cents < 0 ? { color: moneyClass(cents) } : {}),
        });
      }
    }
  }
  const net = compact && finance ? finance : undefined;
  const count = metrics.length + (net ? 1 : 0);
  if (count === 0) {
    return null;
  }
  const columns = count === 1 ? 'grid-cols-1' : !net && count === 3 ? 'grid-cols-3' : 'grid-cols-2';
  const layout = compact ? `grid ${columns} gap-x-2 gap-y-1 sm:flex sm:gap-x-6 sm:gap-y-3` : 'flex gap-x-4 gap-y-2 sm:gap-x-6 sm:gap-y-3';
  const compactCell = 'max-sm:flex max-sm:flex-wrap max-sm:items-baseline max-sm:justify-between max-sm:gap-x-1.5 max-sm:px-1';
  const compactValue = 'max-sm:ml-auto max-sm:mt-0 max-sm:text-[13px] max-sm:leading-4';
  return (
    <dl className={`min-w-0 flex-wrap ${layout} ${className} ${metrics.length === 0 ? 'sm:hidden' : ''}`}>
      {metrics.map(({ label, value, color }, index) => (
        <div key={label} className={`min-w-0 max-w-full [overflow-wrap:anywhere] ${compact ? compactCell : ''} ${net && count % 2 === 1 && index === 0 ? 'max-sm:col-span-2' : ''}`}>
          <dt className="text-xs text-ozora-cream/65">{label}</dt>
          <dd className={`mt-0.5 text-sm font-bold tabular-nums ${color ?? 'text-ozora-cream'} ${compact ? compactValue : ''}`}>{value}</dd>
        </div>
      ))}
      {net ? (
        <div className={`min-w-0 rounded-md py-0.5 [overflow-wrap:anywhere] sm:hidden ${compactCell} ${resultFrame(net.resultCents)}`}>
          <dt className="text-xs font-medium text-ozora-cream/65">{text.net}</dt>
          <dd className={`text-sm font-bold tabular-nums ${compactValue} ${moneyClass(net.resultCents)}`}>{formatMoney(net.resultCents, net.currency)}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function RecordedNet({ finance, label }: { finance: NonNullable<YearPartyRow['finance']>; label: string }) {
  return (
    <span className={`inline-flex max-w-full flex-col gap-0.5 rounded-lg border px-2.5 py-1 [overflow-wrap:anywhere] sm:rounded-xl sm:px-3 sm:py-2 ${resultFrame(finance.resultCents)}`}>
      <span className="text-xs font-medium text-ozora-cream/65">{label}</span>
      <span className={`font-display text-base font-bold tabular-nums sm:text-lg ${moneyClass(finance.resultCents)}`}>
        {formatMoney(finance.resultCents, finance.currency)}
      </span>
    </span>
  );
}

function startTime(row: YearPartyRow): number {
  const time = Date.parse(row.dateStart);
  return Number.isNaN(time) ? 0 : time;
}

function byDate(rows: readonly YearPartyRow[], direction: 'asc' | 'desc'): YearPartyRow[] {
  return [...rows].sort((left, right) => {
    const delta = startTime(left) - startTime(right);
    switch (direction) {
      case 'asc':
        return delta;
      case 'desc':
        return -delta;
      default: {
        const unexpected: never = direction;
        return unexpected;
      }
    }
  });
}

function destination(row: YearPartyRow, kind: RowKind): string | undefined {
  switch (kind) {
    case 'party':
      return row.external ? `/admin/events/${row.id}?part=details` : `/admin/events/${row.id}`;
    case 'production':
      return row.productionHref;
    default: {
      const unexpected: never = kind;
      return unexpected;
    }
  }
}

function phaseClass(phase: YearPartyRow['phase']): string {
  switch (phase) {
    case 'draft':
      return 'border-ozora-yellow/25 bg-ozora-yellow/10 text-ozora-yellow';
    case 'published':
      return 'border-ozora-turquoise/25 bg-ozora-turquoise/10 text-ozora-turquoise';
    case 'ended':
      return 'border-white/10 bg-white/5 text-ozora-cream/50';
    default: {
      const unexpected: never = phase;
      return unexpected;
    }
  }
}

type YearCopy = (typeof labels)['en'];

function fill(template: string, count: number): string {
  return template.replaceAll('{count}', String(count));
}

function partyWhen(row: YearPartyRow): { dateStart: string; dateEnd?: string; timezone?: string } {
  return {
    dateStart: row.dateStart,
    ...(row.dateEnd ? { dateEnd: row.dateEnd } : {}),
    ...(row.timezone ? { timezone: row.timezone } : {}),
  };
}

function statusBadge(row: YearPartyRow, language: Locale, cancelledLabel: string): string | undefined {
  if (row.cancelled === true) {
    return cancelledLabel;
  }
  if (row.external) {
    return adminText(language, 'promotedSection');
  }
  switch (row.phase) {
    case 'draft':
    case 'published':
      return adminText(language, row.phase);
    case 'ended':
      return undefined;
    default: {
      const unexpected: never = row.phase;
      return unexpected;
    }
  }
}

function badgeClass(row: YearPartyRow): string {
  if (row.cancelled === true) {
    return 'border-ozora-coral/30 bg-ozora-coral/10 text-ozora-coral';
  }
  if (row.external) {
    return 'border-ozora-turquoise/30 bg-ozora-turquoise/10 text-ozora-turquoise';
  }
  return phaseClass(row.phase);
}

function countdownFace(timing: UpcomingTiming, text: YearCopy): { value: string; caption: string; live: boolean } {
  switch (timing.kind) {
    case 'ahead':
      return { value: String(timing.days), caption: timing.days === 1 ? text.dayToGo : text.daysToGo, live: false };
    case 'today':
      if (timing.daysUntilEnd > 0) {
        return { value: text.today, caption: timing.daysUntilEnd === 1 ? text.endsTomorrow : fill(text.endsIn, timing.daysUntilEnd), live: timing.started };
      }
      return { value: text.today, caption: timing.started ? text.underway : text.todayHint, live: timing.started };
    case 'underway':
      if (timing.daysUntilEnd === 0) {
        return { value: text.lastDay, caption: text.underway, live: true };
      }
      return { value: String(timing.daysUntilEnd), caption: timing.daysUntilEnd === 1 ? text.dayLeft : text.daysLeft, live: true };
    default: {
      const unexpected: never = timing;
      return unexpected;
    }
  }
}

function relativeWhen(timing: UpcomingTiming, text: YearCopy): string {
  switch (timing.kind) {
    case 'ahead':
      return timing.days === 1 ? text.tomorrow : fill(text.inDays, timing.days);
    case 'today':
      return text.today;
    case 'underway':
      if (timing.daysUntilEnd === 0) {
        return text.lastDay;
      }
      return timing.daysUntilEnd === 1 ? `1 ${text.dayLeft}` : fill(text.daysLeftCount, timing.daysUntilEnd);
    default: {
      const unexpected: never = timing;
      return unexpected;
    }
  }
}

function chipStamp(row: YearPartyRow, locale: string, nowYear: number): string {
  const stub = eventDateStub(partyWhen(row), locale);
  if (stub === undefined) {
    return '';
  }
  const eventYear = startYear(row.dateStart);
  const suffix = eventYear !== undefined && eventYear !== nowYear ? ` ${eventYear}` : '';
  return `${stub.day} ${stub.month}${suffix}`;
}

function UpcomingFeature({
  entry,
  language,
  text,
}: {
  entry: UpcomingEntry<YearPartyRow>;
  language: Locale;
  text: YearCopy;
}) {
  const row = entry.show;
  const href = destination(row, 'party');
  const face = countdownFace(entry.timing, text);
  const when = eventWhenLabel(partyWhen(row), language);
  const badge = statusBadge(row, language, text.cancelled);
  const numeric = /^\d+$/.test(face.value);
  const body = (
    <>
      <span className="col-start-2 row-start-1 inline-flex min-w-0 flex-wrap items-baseline justify-end gap-x-1.5 gap-y-0.5 text-right md:col-start-1 md:row-span-2 md:block md:self-center md:text-left">
        <span className={`font-display font-bold tracking-tight text-ozora-yellow [overflow-wrap:anywhere] md:block ${numeric ? 'text-2xl leading-none tabular-nums md:text-7xl' : 'text-base leading-tight md:text-5xl'}`}>{face.value}</span>
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-ozora-cream/75 [overflow-wrap:anywhere] md:mt-3 md:text-sm">
          {face.live ? <span className="h-2 w-2 shrink-0 rounded-full bg-ozora-turquoise" aria-hidden="true" /> : null}
          {face.caption}
        </span>
      </span>
      <span className="col-start-1 row-start-1 self-center text-[11px] font-bold uppercase tracking-[0.12em] text-ozora-cream/65 md:col-start-2 md:row-start-1 md:self-end md:tracking-[0.16em]">{text.nextShow}</span>
      <div className="col-span-2 row-start-2 min-w-0 [overflow-wrap:anywhere] md:col-span-1 md:col-start-2">
        <span className="flex items-start justify-between gap-2 md:gap-3">
          <span className="min-w-0 font-display text-xl font-bold leading-tight text-ozora-cream transition group-hover:text-ozora-yellow sm:text-2xl md:text-3xl">{row.title}</span>
          <ArrowRight size={18} className="mt-1 shrink-0 text-ozora-cream/30 transition group-hover:translate-x-0.5 group-hover:text-ozora-turquoise" aria-hidden="true" />
        </span>
        <div className="mt-1.5 space-y-0.5 text-xs text-ozora-cream/70 md:mt-2 md:space-y-1 md:text-sm">
          {row.place !== '' ? <span className="block">{row.place}</span> : null}
          {when !== '' ? <time className="block" dateTime={row.dateStart}>{when}</time> : null}
        </div>
        {badge ? <span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide md:mt-3 ${badgeClass(row)}`}>{badge}</span> : null}
        <EventMetrics row={row} text={text} locale={language} className="mt-2 border-t border-white/10 pt-2 md:mt-4 md:pt-3" />
      </div>
    </>
  );
  const className = 'group grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-t-[inherit] p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ozora-yellow sm:p-5 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-x-6 md:p-7';
  if (href === undefined) {
    return <div className={className}>{body}</div>;
  }
  return <a href={href} className={className}>{body}</a>;
}

function UpcomingQueue({
  entries,
  hidden,
  locale,
  nowYear,
  text,
}: {
  entries: readonly UpcomingEntry<YearPartyRow>[];
  hidden: number;
  locale: string;
  nowYear: number;
  text: YearCopy;
}) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <div className="border-t border-white/10 px-3.5 py-3 sm:px-5 sm:py-4 md:px-7">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ozora-cream/65">{text.also}</p>
      <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:mt-3 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] sm:gap-2">
        {entries.map((entry) => {
          const href = destination(entry.show, 'party');
          const stamp = chipStamp(entry.show, locale, nowYear);
          const label = (
            <>
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {stamp !== '' ? <span className="block text-[10px] font-bold uppercase tracking-wider text-ozora-turquoise">{stamp}</span> : null}
                <span className="mt-0.5 block text-sm font-semibold leading-tight text-ozora-cream sm:text-base">{entry.show.title}</span>
              </span>
              <span className="max-w-[35%] shrink-0 text-right text-xs font-bold leading-tight tabular-nums text-ozora-yellow [overflow-wrap:anywhere] sm:text-sm">{relativeWhen(entry.timing, text)}</span>
            </>
          );
          const className = 'flex min-h-11 items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-2.5 py-1.5 transition hover:border-ozora-turquoise/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow sm:gap-3 sm:rounded-2xl sm:px-3 sm:py-2';
          return (
            <li key={entry.show.id} className="min-w-0">
              {href === undefined ? <div className={className}>{label}</div> : <a href={href} className={className}>{label}</a>}
            </li>
          );
        })}
      </ul>
      {hidden > 0 ? <p className="mt-3 text-sm text-ozora-cream/55">{fill(text.more, hidden)}</p> : null}
    </div>
  );
}

function UpcomingSection({
  spotlight,
  nowYear,
  locale,
  language,
  text,
}: {
  spotlight: { next: UpcomingEntry<YearPartyRow>; after: UpcomingEntry<YearPartyRow>[]; count: number };
  nowYear: number;
  locale: string;
  language: Locale;
  text: YearCopy;
}) {
  const preview = spotlight.after.slice(0, 3);
  return (
    <section className="mt-5 md:mt-10" aria-labelledby="events-upcoming">
      <SectionHeading id="events-upcoming" title={text.upcoming} count={spotlight.count} />
      <div className="mt-2.5 rounded-2xl border border-ozora-yellow/30 bg-[linear-gradient(135deg,rgba(17,94,89,0.34),rgba(4,12,24,0.72)_58%)] md:mt-4 md:rounded-3xl">
        <UpcomingFeature entry={spotlight.next} language={language} text={text} />
        <UpcomingQueue entries={preview} hidden={spotlight.after.length - preview.length} locale={locale} nowYear={nowYear} text={text} />
      </div>
    </section>
  );
}

function SectionHeading({ title, count, id }: { title: string; count: number; id?: string }) {
  return (
    <div className="flex items-center gap-3">
      <h2 id={id} className="font-display text-lg font-bold text-ozora-cream md:text-xl">{title}</h2>
      <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/[0.07] px-2 text-xs font-bold text-ozora-cream/60">{count}</span>
      <div className="h-px flex-1 bg-white/10" />
    </div>
  );
}

function ShowRow({
  row,
  kind,
  badge,
  locale,
  language,
  text,
  compact,
}: {
  row: YearPartyRow;
  kind: RowKind;
  badge?: string;
  locale: string;
  language: Locale;
  text: YearCopy;
  compact: boolean;
}) {
  const href = destination(row, kind);
  const [failedFlyer, setFailedFlyer] = useState<string>();
  const flyerSrc = row.flyerSrc !== failedFlyer ? row.flyerSrc : undefined;
  const when = eventWhenLabel(
    {
      dateStart: row.dateStart,
      ...(row.dateEnd ? { dateEnd: row.dateEnd } : {}),
      ...(row.timezone ? { timezone: row.timezone } : {}),
    },
    language,
  );
  const stub = eventDateStub(
    {
      dateStart: row.dateStart,
      ...(row.timezone ? { timezone: row.timezone } : {}),
    },
    locale,
  );
  const placeLine = [row.place, !flyerSrc && (showsRange(when) || stub === undefined) ? when : ''].filter((part) => part !== '').join(' · ');
  const body = (
    <>
      {flyerSrc ? (
        <img
          src={flyerSrc}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedFlyer(flyerSrc)}
          className="col-start-1 row-start-1 aspect-[3/4] w-full rounded-lg border border-white/10 bg-black/25 object-contain sm:row-span-2 sm:self-center"
        />
      ) : (
        <time dateTime={stub ? row.dateStart : undefined} className="col-start-1 row-start-1 flex h-12 w-full flex-col items-center justify-center rounded-xl border border-ozora-turquoise/15 bg-ozora-turquoise/[0.06] sm:row-span-2 sm:h-[4.25rem] sm:self-center sm:rounded-2xl">
          {stub ? (
            <>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-ozora-turquoise">{stub.month}</span>
              <span className="mt-0.5 font-display text-xl font-bold leading-none text-ozora-cream sm:mt-1 sm:text-2xl">{stub.day}</span>
            </>
          ) : (
            <span className="text-ozora-cream/35">—</span>
          )}
        </time>
      )}
      <span className="col-start-2 row-start-1 min-w-0 self-center [overflow-wrap:anywhere]">
        {flyerSrc && when ? <time dateTime={row.dateStart} className={`mb-0.5 block text-xs font-semibold text-ozora-turquoise sm:mb-1 ${compact ? 'max-sm:leading-[14px]' : ''}`}>{when}</time> : null}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`min-w-0 font-display text-base font-bold leading-tight text-ozora-cream transition group-hover:text-ozora-yellow sm:text-lg sm:leading-snug ${compact ? 'max-sm:leading-[18px]' : ''}`}>{row.title}</span>
          {badge ? (
            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${badgeClass(row)}`}>
              {badge}
            </span>
          ) : null}
          {row.activity?.externalTicketing ? (
            <span className="inline-flex rounded-full border border-ozora-yellow/30 bg-ozora-yellow/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ozora-yellow">
              {text.externalTicketing}
            </span>
          ) : null}
        </span>
        {placeLine !== '' ? (
          <span className={`mt-1 flex items-start gap-1.5 text-xs text-ozora-cream/65 sm:mt-1.5 sm:text-sm ${compact ? 'max-sm:leading-[14px]' : ''}`}>
            {row.place !== '' ? <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> : null}
            <span className="min-w-0">{placeLine}</span>
          </span>
        ) : null}
      </span>
      {href ? <ArrowRight size={18} className="col-start-3 row-start-1 mt-1 text-ozora-cream/40 transition group-hover:translate-x-0.5 group-hover:text-ozora-turquoise sm:col-start-4 sm:row-span-2 sm:mt-0 sm:self-center" aria-hidden="true" /> : null}
      <div className={`col-span-full row-start-2 min-w-0 border-t border-white/10 empty:hidden sm:contents ${compact ? 'pt-1.5' : 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2'}`}>
        <EventMetrics row={row} text={text} locale={locale} compact={compact} className="sm:col-start-2 sm:row-start-2 sm:border-t sm:border-white/10 sm:pt-3" />
        {row.finance ? (
          <span className={`min-w-0 max-w-full sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-center ${compact ? 'max-sm:hidden' : ''}`}>
            <RecordedNet finance={row.finance} label={text.net} />
          </span>
        ) : null}
      </div>
    </>
  );
  const className =
    `group grid min-h-11 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5 transition sm:grid-cols-[4rem_minmax(0,1fr)_minmax(0,auto)_auto] sm:gap-x-3 sm:rounded-2xl sm:p-5 ${compact ? 'max-sm:gap-y-1.5' : ''} ${href ? 'hover:border-ozora-turquoise/35 hover:bg-ozora-navy/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise' : ''}`;
  if (href === undefined) {
    return <div className={className}>{body}</div>;
  }
  return (
    <a href={href} className={className}>
      {body}
    </a>
  );
}

function ShowSection({
  title,
  help,
  rows,
  kind,
  badgeFor,
  locale,
  language,
  text,
  compact = false,
}: {
  title: string;
  help?: string;
  rows: readonly YearPartyRow[];
  kind: RowKind;
  badgeFor?: (row: YearPartyRow) => string | undefined;
  locale: string;
  language: Locale;
  text: (typeof labels)['en'];
  compact?: boolean;
}) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <section className="mt-6 md:mt-10">
      <SectionHeading title={title} count={rows.length} />
      {help ? <p className="mt-2 max-w-2xl text-sm text-ozora-cream/55">{help}</p> : null}
      <ul className="mt-3 flex flex-col gap-2 md:mt-4">
        {rows.map((row) => (
          <li key={row.id}>
            <ShowRow
              row={row}
              kind={kind}
              {...(badgeFor ? { badge: badgeFor(row) } : {})}
              locale={locale}
              language={language}
              text={text}
              compact={compact}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function YearHome({
  years,
  year,
  totals,
  performance,
  rows,
  schedule,
  now,
  loose,
  yearResult,
  yearResultCents,
}: {
  years: readonly number[];
  year: number;
  totals: YearCounts;
  performance: ReturnType<typeof summarizeEventActivity>;
  rows: readonly YearPartyRow[];
  schedule: readonly YearPartyRow[];
  now: string;
  loose: readonly YearPartyRow[];
  yearResult?: string;
  yearResultCents?: number;
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const locale = eventText(language, 'dateLocale');
  const clock = new Date(now);
  const spotlight = Number.isNaN(clock.getTime()) ? undefined : upcomingSpotlight(showsInYear(schedule, year), clock);
  const nowYear = Number.isNaN(clock.getTime()) ? year : clock.getUTCFullYear();
  const own = rows.filter((row) => !row.external);
  const promoted = byDate(
    rows.filter((row) => row.external),
    'desc',
  );
  const coming = byDate(
    own.filter((row) => row.phase !== 'ended'),
    'asc',
  );
  const past = byDate(
    own.filter((row) => row.phase === 'ended'),
    'desc',
  );
  const offSite = byDate(loose, 'desc');
  const quiet = coming.length + past.length + promoted.length + offSite.length === 0;
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const euro = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  const metrics = [
    { label: text.sold, value: numbers.format(performance.ticketsSold), hint: performance.externalTickets > 0 ? `${text.externalTicketing}: ${numbers.format(performance.externalTickets)}` : undefined },
    { label: `${text.sales} (EUR)`, value: euro.format(performance.salesEurCents / 100), hint: performance.externalSalesEurCents > 0 ? `${text.externalTicketing}: ${euro.format(performance.externalSalesEurCents / 100)}` : undefined },
    { label: text.went, value: performance.attendanceEvents ? numbers.format(performance.attendance) : '—', hint: performance.attendanceEvents ? fill(text.attendanceCoverage, performance.attendanceEvents) : undefined },
    { label: text.averageTickets, value: performance.averageTickets === undefined ? '—' : numbers.format(performance.averageTickets), hint: performance.reportedPastEvents ? fill(text.salesCoverage, performance.reportedPastEvents) : undefined },
  ];
  const phaseLine = `${totals.draft} ${adminText(language, 'draft')} · ${totals.published} ${adminText(language, 'published')} · ${totals.ended} ${adminText(language, 'ended')}`;
  const ghost = 'min-h-11 max-w-full rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-ozora-cream transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow';
  return (
    <main className="px-4 pb-8 pt-5 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2.5 md:items-end md:gap-y-4 [&>form]:justify-self-end">
          <h1 className="col-span-full font-display text-[1.75rem] font-bold leading-tight tracking-tight text-ozora-cream md:text-5xl">{text.title}</h1>
          <nav className="flex flex-wrap gap-0.5 sm:gap-2" aria-label={text.years}>
            {years.map((item) => {
              const selected = item === year;
              return (
                <a
                  key={item}
                  href={`/events?year=${item}`}
                  aria-current={selected ? 'page' : undefined}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-1.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-ozora-navy sm:px-4 ${selected ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/75 hover:bg-white/10'}`}
                >
                  {item}
                </a>
              );
            })}
          </nav>
          <AdminMutationForm action={beginEventAction}>
            <MutationSubmit leadingIcon={<Plus size={17} aria-hidden="true" />} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow">
              {text.production}
            </MutationSubmit>
          </AdminMutationForm>
        </div>
        <div className="mt-3 grid rounded-2xl border border-white/10 bg-white/[0.03] sm:gap-3 sm:rounded-none sm:border-0 sm:bg-transparent md:mt-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div className={`grid grid-cols-[minmax(0,5fr)_minmax(0,4fr)] items-center gap-x-2 rounded-t-[inherit] px-3 py-2 [overflow-wrap:anywhere] sm:block sm:rounded-3xl sm:border sm:px-6 sm:py-6 ${resultFrame(yearResultCents)}`}>
            <div>
              <p className="text-[11px] font-bold uppercase leading-tight tracking-wider text-ozora-cream/65 sm:tracking-[0.16em]">{text.result}</p>
              <p className={`mt-0.5 font-display text-[clamp(1.125rem,5.6vw,1.875rem)] font-bold leading-tight tracking-tight tabular-nums sm:mt-2 sm:text-4xl ${moneyClass(yearResultCents)}`}>{yearResult ?? '—'}</p>
            </div>
            <div className="text-right sm:mt-4 sm:text-left">
              <p className="text-xs font-semibold text-ozora-cream/80 sm:text-sm sm:font-normal">{numbers.format(totals.parties)} {text.shows.toLowerCase()}</p>
              <p className="mt-0.5 text-xs leading-tight text-ozora-cream/65 sm:mt-1 sm:text-sm">{phaseLine}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 border-t border-white/10 sm:grid-cols-4 sm:rounded-3xl sm:border sm:bg-white/[0.03]">
            {metrics.map((metric, index) => (
              <div
                key={metric.label}
                className={`min-w-0 px-3 py-1.5 [overflow-wrap:anywhere] sm:px-5 sm:py-5 ${index % 2 === 1 ? 'border-l border-white/10' : ''} ${index >= 2 ? 'border-t border-white/10 sm:border-t-0' : ''} ${index > 0 ? 'sm:border-l sm:border-white/10' : ''}`}
              >
                <dt className="text-xs font-semibold leading-tight text-ozora-cream/65 sm:text-[11px] sm:font-bold sm:uppercase sm:tracking-[0.14em]">{metric.label}</dt>
                <dd className="mt-0.5 font-display text-lg font-bold leading-tight tabular-nums text-ozora-cream sm:mt-2 sm:text-2xl">{metric.value}</dd>
                {metric.hint ? <dd className="mt-0.5 text-xs leading-tight text-ozora-cream/65 sm:mt-1">{metric.hint}</dd> : null}
              </div>
            ))}
          </dl>
        </div>
        {spotlight ? <UpcomingSection spotlight={spotlight} nowYear={nowYear} locale={locale} language={language} text={text} /> : null}
        {quiet ? <p className="mt-8 rounded-3xl border border-dashed border-white/15 px-6 py-16 text-center text-sm text-ozora-cream/65">{text.empty}</p> : null}
        <ShowSection
          title={adminText(language, 'comingUp')}
          rows={coming}
          kind="party"
          badgeFor={(row) => (row.phase === 'ended' ? undefined : adminText(language, row.phase))}
          locale={locale}
          language={language}
          text={text}
        />
        <ShowSection title={adminText(language, 'endedSection')} rows={past} kind="party" locale={locale} language={language} text={text} compact />
        <ShowSection
          title={adminText(language, 'promotedSection')}
          help={adminText(language, 'promotedHelp')}
          rows={promoted}
          kind="party"
          badgeFor={() => adminText(language, 'promotedSection')}
          locale={locale}
          language={language}
          text={text}
        />
        <ShowSection title={text.loose} rows={offSite} kind="production" badgeFor={(row) => (row.cancelled ? text.cancelled : undefined)} locale={locale} language={language} text={text} />
        <ProductionMutationForm className="mt-10 border-t border-white/10 pt-5">
          <input type="hidden" name="intent" value="import" />
          <input type="hidden" name="year" value={String(year)} />
          <MutationSubmit className={ghost}>{text.sheet}</MutationSubmit>
        </ProductionMutationForm>
      </div>
    </main>
  );
}
