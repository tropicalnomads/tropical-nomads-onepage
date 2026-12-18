'use client';

import { ArrowRight, Plus } from 'lucide-react';
import type { Locale } from 'tropical-nomads-shared';
import { eventDateStub, eventWhenLabel } from '@web/admin/event-board';
import { adminText, eventText } from '@web/i18n/copy';
import { useLanguage } from '@web/i18n/provider';
import type { YearCounts } from '../year-board';
import { productionFormAction } from '../production-actions';

export interface YearPartyRow {
  id: string;
  title: string;
  dateStart: string;
  dateEnd?: string;
  timezone?: string;
  place: string;
  lineup: string;
  phase: 'draft' | 'published' | 'ended';
  tickets: string;
  lists: string;
  external: boolean;
  cancelled?: boolean;
  productionHref?: string;
  result?: string;
  resultCents?: number;
  short?: string;
}

const labels: Record<
  Locale,
  {
    title: string;
    shows: string;
    sold: string;
    sales: string;
    checkedIn: string;
    empty: string;
    tickets: string;
    lists: string;
    production: string;
    result: string;
    short: string;
    sheet: string;
    loose: string;
    cancelled: string;
    years: string;
  }
> = {
  en: {
    title: 'Events overview',
    shows: 'Shows',
    sold: 'Tickets sold',
    sales: 'Ticket sales',
    checkedIn: 'Checked in',
    empty: 'No shows in this year.',
    tickets: 'Tickets',
    lists: 'Guest lists',
    production: 'New show',
    result: 'Result',
    short: 'Still short',
    sheet: 'Bring the 2025–2026 sheet',
    loose: 'Not on the public site',
    cancelled: 'Cancelled',
    years: 'Year',
  },
  pt: {
    title: 'Visão geral de eventos',
    shows: 'Festas',
    sold: 'Ingressos vendidos',
    sales: 'Vendas de ingressos',
    checkedIn: 'Validados',
    empty: 'Não há festas neste ano.',
    tickets: 'Ingressos',
    lists: 'Listas',
    production: 'Nova festa',
    result: 'Resultado',
    short: 'Em aberto',
    sheet: 'Trazer a planilha de 2025–2026',
    loose: 'Fora do site',
    cancelled: 'Cancelada',
    years: 'Ano',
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

function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className="font-display text-xl font-bold text-ozora-cream">{title}</h2>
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
  ticketsLabel,
  listsLabel,
  shortLabel,
}: {
  row: YearPartyRow;
  kind: RowKind;
  badge?: string;
  locale: string;
  language: Locale;
  ticketsLabel: string;
  listsLabel: string;
  shortLabel: string;
}) {
  const href = destination(row, kind);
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
  const placeLine = [row.place, showsRange(when) || stub === undefined ? when : ''].filter((part) => part !== '').join(' · ');
  const meta = [
    row.tickets ? `${ticketsLabel} · ${row.tickets}` : '',
    row.lists ? `${listsLabel} · ${row.lists}` : '',
  ].filter((part) => part !== '');
  const body = (
    <>
      <span className="col-start-1 row-start-1 flex h-[4.25rem] w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/25">
        {stub ? (
          <>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-ozora-turquoise">{stub.month}</span>
            <span className="mt-1 font-display text-2xl font-bold leading-none text-ozora-cream">{stub.day}</span>
          </>
        ) : (
          <span className="text-ozora-cream/35">—</span>
        )}
      </span>
      <span className="col-start-2 row-start-1 min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-lg font-bold leading-snug text-ozora-cream transition group-hover:text-ozora-yellow">{row.title}</span>
          {badge ? (
            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${row.cancelled ? 'border-ozora-coral/30 bg-ozora-coral/10 text-ozora-coral' : row.external ? 'border-ozora-turquoise/30 bg-ozora-turquoise/10 text-ozora-turquoise' : phaseClass(row.phase)}`}>
              {badge}
            </span>
          ) : null}
        </span>
        {placeLine !== '' ? <span className="mt-1 block truncate text-sm text-ozora-cream/60">{placeLine}</span> : null}
        {row.lineup !== '' ? <span className="mt-1 block truncate text-sm text-ozora-cream/45">{row.lineup}</span> : null}
        {meta.length > 0 ? <span className="mt-2 block text-xs font-semibold text-ozora-cream/45">{meta.join(' · ')}</span> : null}
        {row.short ? (
          <span className="mt-2 block text-sm text-ozora-yellow">
            <span className="font-medium text-ozora-cream/45">{shortLabel} </span>
            {row.short}
          </span>
        ) : null}
      </span>
      <span className="col-start-2 row-start-2 flex items-center justify-end gap-3 sm:col-start-3 sm:row-start-1 sm:self-center">
        {row.result ? <span className={`font-display text-xl font-bold tabular-nums ${moneyClass(row.resultCents)}`}>{row.result}</span> : null}
        <ArrowRight size={18} className="shrink-0 text-ozora-cream/30 transition group-hover:translate-x-0.5 group-hover:text-ozora-turquoise" aria-hidden="true" />
      </span>
    </>
  );
  const className =
    'group grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-ozora-turquoise/35 hover:bg-ozora-navy/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center';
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
}: {
  title: string;
  help?: string;
  rows: readonly YearPartyRow[];
  kind: RowKind;
  badgeFor?: (row: YearPartyRow) => string | undefined;
  locale: string;
  language: Locale;
  text: (typeof labels)['en'];
}) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <section className="mt-10">
      <SectionHeading title={title} count={rows.length} />
      {help ? <p className="mt-2 max-w-2xl text-sm text-ozora-cream/55">{help}</p> : null}
      <ul className="mt-4 flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.id}>
            <ShowRow
              row={row}
              kind={kind}
              {...(badgeFor ? { badge: badgeFor(row) } : {})}
              locale={locale}
              language={language}
              ticketsLabel={text.tickets}
              listsLabel={text.lists}
              shortLabel={text.short}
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
  rows,
  loose,
  yearResult,
  yearResultCents,
}: {
  years: readonly number[];
  year: number;
  totals: YearCounts;
  rows: readonly YearPartyRow[];
  loose: readonly YearPartyRow[];
  yearResult?: string;
  yearResultCents?: number;
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const locale = eventText(language, 'dateLocale');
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
  const metrics = [
    { label: text.shows, value: String(totals.parties) },
    { label: text.sold, value: String(totals.ticketsSold) },
    { label: text.sales, value: `€${totals.salesEur}` },
    { label: text.checkedIn, value: String(totals.checkedIn) },
  ];
  const phaseLine = `${totals.draft} ${adminText(language, 'draft')} · ${totals.published} ${adminText(language, 'published')} · ${totals.ended} ${adminText(language, 'ended')}`;
  const ghost = 'rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-ozora-cream transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow';
  return (
    <main className="px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-ozora-cream md:text-5xl">{text.title}</h1>
            <nav className="mt-4 flex flex-wrap gap-2" aria-label={text.years}>
              {years.map((item) => {
                const selected = item === year;
                return (
                  <a
                    key={item}
                    href={`/events?year=${item}`}
                    aria-current={selected ? 'page' : undefined}
                    className={`rounded-full px-4 py-2 text-sm font-bold transition ${selected ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/75 hover:bg-white/10'}`}
                  >
                    {item}
                  </a>
                );
              })}
            </nav>
          </div>
          <a href="/production/new" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-ozora-yellow px-4 text-sm font-bold text-ozora-ink transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow">
            <Plus size={17} aria-hidden="true" />{text.production}
          </a>
        </div>
        <div className="mt-8 grid gap-3 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div className={`rounded-3xl border px-6 py-6 ${resultFrame(yearResultCents)}`}>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ozora-cream/50">{text.result}</p>
            <p className={`mt-2 font-display text-4xl font-bold tracking-tight tabular-nums ${moneyClass(yearResultCents)}`}>{yearResult ?? '—'}</p>
            <p className="mt-4 text-sm text-ozora-cream/55">{phaseLine}</p>
          </div>
          <dl className="grid grid-cols-2 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] sm:grid-cols-4">
            {metrics.map((metric, index) => (
              <div
                key={metric.label}
                className={`px-5 py-5 ${index % 2 === 1 ? 'border-l border-white/10' : ''} ${index >= 2 ? 'border-t border-white/10 sm:border-t-0' : ''} ${index > 0 ? 'sm:border-l sm:border-white/10' : ''}`}
              >
                <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/45">{metric.label}</dt>
                <dd className="mt-2 font-display text-2xl font-bold tabular-nums text-ozora-cream">{metric.value}</dd>
              </div>
            ))}
          </dl>
        </div>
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
        <ShowSection title={adminText(language, 'endedSection')} rows={past} kind="party" locale={locale} language={language} text={text} />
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
        <form action={productionFormAction} className="mt-10 border-t border-white/10 pt-5">
          <input type="hidden" name="intent" value="import" />
          <input type="hidden" name="year" value={String(year)} />
          <button type="submit" className={ghost}>{text.sheet}</button>
        </form>
      </div>
    </main>
  );
}
