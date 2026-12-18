'use client';

import { ArrowDownRight, ArrowRight, ArrowUpRight, ChartNoAxesCombined, ChevronDown, ChevronLeft, ChevronRight, List, MapPin, ReceiptText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  formatMoney,
  type CostCategory,
  type Locale,
  type ProductionCurrency,
} from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import {
  financeHref,
  financeViews,
  type FinanceBook,
  type FinanceCategory,
  type FinanceParty,
  type FinanceScope,
  type FinanceView,
  type FinanceYear,
} from '../finance-year';

const labels = {
  en: {
    title: 'Finances',
    intro: 'Recorded revenue and expenses, by event year.',
    overview: 'Overview', reports: 'Finance reports', annual: 'Year result', byCategory: 'Costs by category',
    profit: 'Profit', loss: 'Loss', previous: 'Previous show', next: 'Next show', details: 'Open event costs',
    filtered: '{shown} of {total} shows', averageHint: 'Recorded revenue per reported ticket',
    years: 'Year',
    scope: 'Which shows',
    held: 'Already held',
    includeUpcoming: 'Include upcoming',
    upcomingOne: '1 upcoming show stays out of these totals.',
    upcomingMany: '{count} upcoming shows stay out of these totals.',
    upcomingRecorded: 'Upcoming shows count only money already recorded.',
    result: 'Result',
    revenue: 'Revenue',
    expenses: 'Expenses',
    margin: 'Margin',
    shows: 'Shows',
    heads: 'Headcount',
    average: 'Average ticket',
    best: 'Best night',
    worst: 'Worst night',
    chart: 'Through the year',
    chartCaption: 'Each bar is one show. The line is the running total.',
    cities: 'Cities',
    allCities: 'All cities',
    noCity: 'No city',
    parties: 'Shows',
    running: 'Running total',
    runningHint: 'The running total still follows the whole year.',
    face: 'Ticket value',
    tickets: 'tickets',
    upcoming: 'Upcoming',
    costs: 'Costs',
    most: 'Most',
    noCategory: 'No category',
    noCosts: 'No costs recorded.',
    empty: 'No shows match this year and scope.',
    noEuro: 'No euro shows in this year.',
    noCityShows: 'No shows in {city}.',
    pounds: 'Pounds',
    otherCurrency: 'These shows are not in the euro result.',
  },
  pt: {
    title: 'Finanças',
    intro: 'Receitas e despesas registradas, por ano da festa.',
    overview: 'Visão geral', reports: 'Relatórios financeiros', annual: 'Resultado do ano', byCategory: 'Custos por categoria',
    profit: 'Lucro', loss: 'Prejuízo', previous: 'Festa anterior', next: 'Próxima festa', details: 'Abrir custos da festa',
    filtered: '{shown} de {total} festas', averageHint: 'Receita registrada por ingresso contabilizado',
    years: 'Ano',
    scope: 'Quais festas',
    held: 'Já realizadas',
    includeUpcoming: 'Incluir futuras',
    upcomingOne: '1 festa futura fica de fora destes totais.',
    upcomingMany: '{count} festas futuras ficam de fora destes totais.',
    upcomingRecorded: 'Festas futuras entram apenas com valores já registrados.',
    result: 'Resultado',
    revenue: 'Receita',
    expenses: 'Despesas',
    margin: 'Margem',
    shows: 'Festas',
    heads: 'Ingressos',
    average: 'Ticket médio',
    best: 'Melhor festa',
    worst: 'Pior festa',
    chart: 'Ao longo do ano',
    chartCaption: 'Cada barra é uma festa. A linha é o acumulado.',
    cities: 'Cidades',
    allCities: 'Todas as cidades',
    noCity: 'Sem cidade',
    parties: 'Festas',
    running: 'Acumulado',
    runningHint: 'O acumulado mantém o total do ano, mesmo com o filtro de cidade.',
    face: 'Valor dos lotes',
    tickets: 'ingressos',
    upcoming: 'Futura',
    costs: 'Custos',
    most: 'Maior',
    noCategory: 'Sem categoria',
    noCosts: 'Ainda não há custos registrados.',
    empty: 'Nenhuma festa para este ano e filtro.',
    noEuro: 'Não há festas em euro neste ano.',
    noCityShows: 'Não há festas em {city}.',
    pounds: 'Libras',
    otherCurrency: 'Estas festas não entram no resultado em euro.',
  },
} satisfies Record<Locale, Record<string, string>>;

const categories: Record<Locale, Record<CostCategory, string>> = {
  en: {
    food: 'Food', art: 'Art', audiovisual: 'Audiovisual', decor: 'Decor', lineup: 'Lineup', marketing: 'Marketing',
    operations: 'Operations', transport: 'Transport', venue: 'Venue', accommodation: 'Accommodation',
  },
  pt: {
    food: 'Alimentação', art: 'Artes', audiovisual: 'Audiovisual', decor: 'Decoração', lineup: 'Lineup', marketing: 'Marketing',
    operations: 'Operações', transport: 'Transporte', venue: 'Local', accommodation: 'Alojamento',
  },
};

const monthNames: Record<Locale, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
};

const chip = 'rounded-full px-4 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow';
const chipOn = `${chip} bg-ozora-yellow text-ozora-ink`;
const chipOff = `${chip} text-ozora-cream/75 hover:bg-white/10`;
const panel = 'rounded-2xl border border-white/10 bg-black/15';
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow';
const viewIcons = { overview: ChartNoAxesCombined, parties: List, cities: MapPin, costs: ReceiptText };

export function FinanceHome({ years, report, city, view }: { years: readonly number[]; report: FinanceYear; city: string | undefined; view: FinanceView }) {
  const { language } = useLanguage();
  const text = labels[language];
  const quiet = report.euro.shows === 0 && report.others.length === 0;
  const upcomingNote = report.upcomingCount === 1 ? text.upcomingOne : text.upcomingMany.replace('{count}', String(report.upcomingCount));
  return (
    <main className="px-4 py-6 sm:px-7 md:py-9">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-ozora-cream">{text.title}</h1>
            <p className="mt-2 text-sm text-ozora-cream/75">{text.intro}</p>
          </div>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ozora-cream/75">{text.years}</p>
              <nav className="flex flex-wrap gap-1 rounded-full bg-black/20 p-1" aria-label={text.years}>
              {years.map((item) => {
                const selected = item === report.year;
                return (
                  <a key={item} href={financeHref(item, report.scope, undefined, view)} aria-current={selected ? 'page' : undefined} className={selected ? chipOn : chipOff}>
                    {item}
                  </a>
                );
              })}
              </nav>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ozora-cream/75">{text.scope}</p>
              <nav className="flex flex-wrap gap-1 rounded-full bg-black/20 p-1" aria-label={text.scope}>
                <ScopeLink year={report.year} scope="held" city={city} view={view} current={report.scope}>{text.held}</ScopeLink>
                <ScopeLink year={report.year} scope="all" city={city} view={view} current={report.scope}>{text.includeUpcoming}</ScopeLink>
              </nav>
            </div>
          </div>
        </div>
        {report.scope === 'held' && report.upcomingCount > 0 ? <p className="mt-4 text-sm text-ozora-cream/60">{upcomingNote}</p> : null}
        {report.scope === 'all' && report.upcomingCount > 0 ? <p className="mt-4 text-sm text-ozora-cream/60">{text.upcomingRecorded}</p> : null}
        <nav className="mb-5 mt-5 flex flex-wrap gap-x-1 border-b border-white/15" aria-label={text.reports}>
          {financeViews.map((item) => {
            const Icon = viewIcons[item];
            const selected = view === item;
            const label = item === 'costs' ? text.byCategory : text[item];
            return (
              <a key={item} href={financeHref(report.year, report.scope, item === 'parties' ? city : undefined, item)} aria-current={selected ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-t-lg border-b-2 px-3 text-sm font-semibold ${focus} ${selected ? 'border-ozora-yellow bg-ozora-yellow/10 text-ozora-yellow' : 'border-transparent text-ozora-cream/75 hover:bg-white/10'}`}>
                <Icon size={16} aria-hidden="true" />{label}
              </a>
            );
          })}
        </nav>
        {quiet ? <p className={`${panel} px-6 py-12 text-center text-sm text-ozora-cream/75`}>{text.empty}</p> : null}
        {report.euro.shows > 0 ? <BookView book={report.euro} year={report.year} scope={report.scope} city={city} view={view} text={text} language={language} names={categories[language]} /> : null}
        {report.euro.shows === 0 && report.others.length > 0 ? <p className="mt-8 text-sm text-ozora-cream/60">{text.noEuro}</p> : null}
        {report.others.map((book) => (
          <section key={book.currency} className="mt-14 border-t border-white/10 pt-10">
            <h2 className="font-display text-2xl font-bold text-ozora-cream">{currencyName(book.currency, text)}</h2>
            <p className="mt-2 max-w-xl text-sm text-ozora-cream/55">{text.otherCurrency}</p>
            <BookView book={book} year={report.year} scope={report.scope} city={city} view={view} text={text} language={language} names={categories[language]} />
          </section>
        ))}
      </div>
    </main>
  );
}

function ScopeLink({ year, scope, city, view, current, children }: { year: number; scope: FinanceScope; city: string | undefined; view: FinanceView; current: FinanceScope; children: ReactNode }) {
  const selected = scope === current;
  return (
    <a href={financeHref(year, scope, city, view)} aria-current={selected ? 'page' : undefined} className={selected ? chipOn : chipOff}>
      {children}
    </a>
  );
}

type Copy = (typeof labels)[Locale];

function BookView({
  book,
  year,
  scope,
  city,
  text,
  language,
  names,
}: {
  book: FinanceBook;
  year: number;
  scope: FinanceScope;
  city: string | undefined;
  text: Copy;
  language: Locale;
  names: Record<CostCategory, string>;
}) {
  const visible = city === undefined ? book.parties : book.parties.filter((party) => sameCity(party.city, city));
  const metrics: { label: string; value: string; tone?: string }[] = [
    { label: text.revenue, value: formatMoney(book.revenueCents, book.currency) },
    { label: text.expenses, value: formatMoney(book.expenseCents, book.currency) },
    { label: text.margin, value: formatMargin(book.margin), tone: book.margin === undefined ? undefined : moneyClass(book.resultCents) },
    { label: text.shows, value: String(book.shows) },
    { label: text.heads, value: groupDigits(book.heads) },
    { label: text.average, value: book.averageTicketCents === undefined ? '—' : formatMoney(book.averageTicketCents, book.currency) },
  ];
  return (
    <div>
      <div className="mt-8 grid gap-3 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className={`rounded-3xl border px-6 py-6 ${resultFrame(book.resultCents)}`}>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ozora-cream/50">{text.result}</p>
          <p className={`mt-2 font-display text-4xl font-bold tracking-tight tabular-nums ${moneyClass(book.resultCents)}`}>{formatMoney(book.resultCents, book.currency)}</p>
          {book.best !== undefined && book.worst !== undefined ? (
            <div className="mt-5 space-y-2 text-sm">
              <Extreme label={text.best} title={book.best.title} cents={book.best.resultCents} currency={book.currency} href={book.best.href} />
              <Extreme label={text.worst} title={book.worst.title} cents={book.worst.resultCents} currency={book.currency} href={book.worst.href} />
            </div>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4">
              <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/45">{metric.label}</dt>
              <dd className={`mt-2 font-display text-xl font-bold tabular-nums ${metric.tone ?? 'text-ozora-cream'}`}>{metric.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <section className="mt-8" aria-labelledby={`finance-chart-${book.currency}`}>
        <h2 id={`finance-chart-${book.currency}`} className="font-display text-xl font-bold text-ozora-cream">{text.chart}</h2>
        <ResultChart parties={book.parties} currency={book.currency} language={language} text={text} />
      </section>
      <div className="mt-10 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <section aria-labelledby={`finance-cities-${book.currency}`}>
          <h2 id={`finance-cities-${book.currency}`} className="text-[11px] font-bold uppercase tracking-[0.16em] text-ozora-cream/45">{text.cities}</h2>
          <nav className="mt-3 flex flex-col gap-1" aria-label={text.cities}>
            <a href={financeHref(year, scope)} aria-current={city === undefined ? 'page' : undefined} className={cityLink(city === undefined)}>
              {text.allCities}
            </a>
            {book.cities.map((item) => {
              const selected = city !== undefined && sameCity(item.city, city);
              if (item.city === '') {
                return (
                  <div key="no-city" className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm text-ozora-cream/75">
                    <span>{text.noCity}<span className="mt-0.5 block text-xs text-ozora-cream/40">{item.shows} · {groupDigits(item.heads)}</span></span>
                    <span className={`shrink-0 font-bold tabular-nums ${moneyClass(item.resultCents)}`}>{formatMoney(item.resultCents, book.currency)}</span>
                  </div>
                );
              }
              return (
                <a key={item.city} href={financeHref(year, scope, item.city)} aria-current={selected ? 'page' : undefined} className={cityLink(selected)}>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{item.city}</span>
                    <span className={`mt-0.5 block text-xs ${selected ? 'text-ozora-cream/50' : 'text-ozora-cream/40'}`}>{item.shows} · {groupDigits(item.heads)}</span>
                  </span>
                  <span className={`shrink-0 font-bold tabular-nums ${moneyClass(item.resultCents)}`}>{formatMoney(item.resultCents, book.currency)}</span>
                </a>
              );
            })}
          </nav>
        </section>
        <section aria-labelledby={`finance-shows-${book.currency}`}>
          <h2 id={`finance-shows-${book.currency}`} className="font-display text-xl font-bold text-ozora-cream">{text.parties}</h2>
          {city !== undefined ? <p className="mt-2 text-sm text-ozora-cream/50">{text.runningHint}</p> : null}
          {visible.length === 0 ? <p className="mt-4 text-sm text-ozora-cream/60">{text.noCityShows.replace('{city}', city ?? '')}</p> : (
            <>
              <div className="mt-4 hidden px-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/40 md:grid md:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(6.5rem,0.75fr))] md:gap-3">
                <span />
                <span className="text-right">{text.revenue}</span>
                <span className="text-right">{text.expenses}</span>
                <span className="text-right">{text.result}</span>
                <span className="text-right">{text.running}</span>
              </div>
              <ol className="mt-2 flex flex-col gap-2">
                {visible.map((party) => <PartyRow key={party.id} party={party} text={text} language={language} />)}
              </ol>
            </>
          )}
        </section>
      </div>
      <CostList book={book} text={text} names={names} />
    </div>
  );
}

function Extreme({ label, title, cents, currency, href }: { label: string; title: string; cents: number; currency: ProductionCurrency; href: string }) {
  return (
    <a href={href} className="flex items-baseline justify-between gap-3 rounded-lg text-ozora-cream/80 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow">
      <span className="min-w-0 truncate">{label} · {title}</span>
      <span className={`shrink-0 font-bold tabular-nums ${moneyClass(cents)}`}>{formatMoney(cents, currency)}</span>
    </a>
  );
}

function PartyRow({ party, text, language }: { party: FinanceParty; text: Copy; language: Locale }) {
  const meta = [showDate(party.dateStart, language), party.city, party.heads > 0 ? `${groupDigits(party.heads)} ${text.tickets}` : ''].filter((part) => part !== '').join(' · ');
  return (
    <li id={`show-${party.id}`} className="scroll-mt-6">
      <a href={party.href} className={`grid gap-3 rounded-2xl border bg-white/[0.03] px-4 py-4 transition hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow md:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(6.5rem,0.75fr))] md:items-center ${party.held ? 'border-white/10' : 'border-dashed border-ozora-yellow/35'}`}>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-ozora-cream">{party.title}</span>
            {party.held ? null : <span className="rounded-full border border-ozora-yellow/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ozora-yellow">{text.upcoming}</span>}
          </span>
          <span className="mt-1 block text-sm text-ozora-cream/55">{meta}</span>
          {party.faceCents === undefined ? null : <span className="mt-1 block text-xs text-ozora-cream/40">{text.face} {formatMoney(party.faceCents, party.currency)}</span>}
        </span>
        <Amount label={text.revenue} cents={party.revenueCents} currency={party.currency} colored={false} />
        <Amount label={text.expenses} cents={party.expenseCents} currency={party.currency} colored={false} />
        <Amount label={text.result} cents={party.resultCents} currency={party.currency} colored />
        <Amount label={text.running} cents={party.runningCents} currency={party.currency} colored />
      </a>
    </li>
  );
}

function Amount({ label, cents, currency, colored }: { label: string; cents: number; currency: ProductionCurrency; colored: boolean }) {
  return (
    <span className="flex items-baseline justify-between gap-3 md:block md:text-right">
      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ozora-cream/40 md:sr-only">{label}</span>
      <span className={`font-display text-lg font-bold tabular-nums ${colored ? moneyClass(cents) : 'text-ozora-cream'}`}>{formatMoney(cents, currency)}</span>
    </span>
  );
}

function CostList({ book, text, names }: { book: FinanceBook; text: Copy; names: Record<CostCategory, string> }) {
  const empty = book.categories.length === 0 && book.uncategorized === undefined;
  return (
    <section className="mt-12" aria-labelledby={`finance-costs-${book.currency}`}>
      <h2 id={`finance-costs-${book.currency}`} className="font-display text-xl font-bold text-ozora-cream">{text.costs}</h2>
      {empty ? <p className="mt-3 text-sm text-ozora-cream/55">{text.noCosts}</p> : (
        <div className="mt-3 divide-y divide-white/10">
          {book.categories.map((category) => (
            <SpendRow key={category.category} title={names[category.category]} cents={category.cents} share={category.share} currency={book.currency} top={category.top} parties={category.parties} text={text} />
          ))}
          {book.uncategorized === undefined ? null : (
            <SpendRow title={text.noCategory} cents={book.uncategorized.cents} share={book.uncategorized.share} currency={book.currency} top={book.uncategorized.top} parties={book.uncategorized.parties} text={text} />
          )}
        </div>
      )}
    </section>
  );
}

function SpendRow({
  title,
  cents,
  share,
  currency,
  top,
  parties,
  text,
}: {
  title: string;
  cents: number;
  share: number;
  currency: ProductionCurrency;
  top: FinanceCategory['top'];
  parties: FinanceCategory['parties'];
  text: Copy;
}) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-start gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-semibold text-ozora-cream">{title}</span>
            <span className="shrink-0 font-bold tabular-nums text-ozora-cream">{formatMoney(cents, currency)}</span>
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-ozora-yellow" style={{ width: barWidth(share) }} />
          </span>
          <span className="mt-1 block text-xs text-ozora-cream/45">{text.most} · {top.title} · {formatMoney(top.cents, currency)}</span>
        </span>
        <ChevronDown size={16} className="mt-1 shrink-0 text-ozora-cream/50 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="mb-3 space-y-1 pl-1">
        {parties.map((party) => (
          <li key={party.id}>
            <a href={party.href} className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-1 text-sm text-ozora-cream/75 hover:bg-white/10 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow">
              <span className="min-w-0 truncate">{party.title}</span>
              <span className="shrink-0 tabular-nums">{formatMoney(party.cents, currency)}</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ResultChart({ parties, currency, language, text }: { parties: readonly FinanceParty[]; currency: ProductionCurrency; language: Locale; text: Copy }) {
  if (parties.length === 0) {
    return null;
  }
  const width = 720;
  const height = 248;
  const padLeft = 68;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 32;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;
  let min = 0;
  let max = 0;
  for (const party of parties) {
    min = Math.min(min, party.resultCents, party.runningCents);
    max = Math.max(max, party.resultCents, party.runningCents);
  }
  if (min === max) {
    max += 1;
  }
  const span = max - min;
  const yOf = (cents: number) => padTop + ((max - cents) / span) * innerHeight;
  const slot = innerWidth / parties.length;
  const barWidthPx = Math.min(22, slot * 0.62);
  const zero = yOf(0);
  const ticks = axisTicks(min, max, yOf);
  let lastMonth = '';
  let lastLabelX = -100;
  const months: { x: number; label: string }[] = [];
  const points: string[] = [];
  for (let index = 0; index < parties.length; index += 1) {
    const party = parties[index];
    if (party === undefined) {
      continue;
    }
    const x = padLeft + slot * index + slot / 2;
    const month = party.dateStart.slice(0, 7);
    if (month !== lastMonth && x - lastLabelX >= 36) {
      months.push({ x, label: monthLabel(party.dateStart, language) });
      lastMonth = month;
      lastLabelX = x;
    }
    points.push(`${x},${yOf(party.runningCents)}`);
  }
  return (
    <figure className="mt-4 overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="min-w-[40rem] font-sans" role="group" aria-label={text.chartCaption}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padLeft} x2={width - padRight} y1={yOf(tick)} y2={yOf(tick)} className={tick === 0 ? 'stroke-white/25' : 'stroke-white/10'} />
            <text x={padLeft - 8} y={yOf(tick)} textAnchor="end" dominantBaseline="middle" className="fill-ozora-cream/50" fontSize={11}>
              {axisMoney(tick, currency)}
            </text>
          </g>
        ))}
        {parties.map((party, index) => {
          const x = padLeft + slot * index + slot / 2;
          const resultY = yOf(party.resultCents);
          const top = Math.min(zero, resultY);
          const barHeight = Math.max(Math.abs(zero - resultY), 2);
          const label = `${party.title}, ${showDate(party.dateStart, language)}, ${text.result} ${formatMoney(party.resultCents, currency)}, ${text.running} ${formatMoney(party.runningCents, currency)}`;
          return (
            <g key={party.id}>
              <title>{label}</title>
              <rect x={x - barWidthPx / 2} y={top} width={barWidthPx} height={barHeight} rx={3} className={barClass(party.resultCents)} />
            </g>
          );
        })}
        <polyline points={points.join(' ')} fill="none" className="stroke-ozora-yellow" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
        {parties.map((party, index) => {
          const x = padLeft + slot * index + slot / 2;
          return <circle key={party.id} cx={x} cy={yOf(party.runningCents)} r={3.5} className="fill-ozora-yellow" pointerEvents="none" />;
        })}
        {months.map((month) => (
          <text key={`${month.x}-${month.label}`} x={month.x} y={height - 8} textAnchor="middle" className="fill-ozora-cream/50" fontSize={11}>
            {month.label}
          </text>
        ))}
      </svg>
      <figcaption className="mt-2 text-xs text-ozora-cream/45">{text.chartCaption}</figcaption>
    </figure>
  );
}

function cityLink(selected: boolean): string {
  return `flex items-baseline justify-between gap-3 rounded-xl border-l-2 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow ${selected ? 'border-ozora-yellow bg-white/10 text-ozora-cream' : 'border-transparent text-ozora-cream/75 hover:bg-white/10'}`;
}

function moneyClass(cents: number): string {
  if (cents < 0) {
    return 'text-ozora-coral';
  }
  if (cents > 0) {
    return 'text-ozora-turquoise';
  }
  return 'text-ozora-cream/55';
}

function resultFrame(cents: number): string {
  if (cents < 0) {
    return 'border-ozora-coral/35 bg-ozora-coral/[0.07]';
  }
  if (cents > 0) {
    return 'border-ozora-turquoise/35 bg-ozora-turquoise/[0.07]';
  }
  return 'border-white/10 bg-white/[0.03]';
}

function barClass(cents: number): string {
  if (cents < 0) {
    return 'fill-ozora-coral';
  }
  if (cents > 0) {
    return 'fill-ozora-turquoise';
  }
  return 'fill-ozora-cream/30';
}

function formatMargin(margin: number | undefined): string {
  if (margin === undefined || !Number.isFinite(margin)) {
    return '—';
  }
  const percent = margin * 100;
  const sign = percent < 0 ? '−' : '';
  const absolute = Math.abs(percent);
  const digits = absolute >= 100 ? absolute.toFixed(0) : absolute.toFixed(1);
  return `${sign}${digits.replace('.', ',')}%`;
}

function barWidth(share: number): string {
  if (!Number.isFinite(share) || share <= 0) {
    return '0%';
  }
  return `${Math.min(100, share * 100)}%`;
}

function sameCity(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function groupDigits(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function dateParts(dateStart: string): { year: string; month: string; day: string } | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStart);
  if (match === null) {
    return undefined;
  }
  return { year: match[1] ?? '', month: match[2] ?? '', day: match[3] ?? '' };
}

function monthWord(dateStart: string, language: Locale): string {
  const parts = dateParts(dateStart);
  if (parts === undefined) {
    return '';
  }
  return monthNames[language][Number(parts.month) - 1] ?? parts.month;
}

function showDate(dateStart: string, language: Locale): string {
  const parts = dateParts(dateStart);
  if (parts === undefined) {
    return dateStart;
  }
  const month = monthWord(dateStart, language);
  const day = String(Number(parts.day));
  switch (language) {
    case 'en':
      return `${month} ${day}, ${parts.year}`;
    case 'pt':
      return `${day} ${month} ${parts.year}`;
    default: {
      const unexpected: never = language;
      return unexpected;
    }
  }
}

function monthLabel(dateStart: string, language: Locale): string {
  return monthWord(dateStart, language);
}

function axisMoney(cents: number, currency: ProductionCurrency): string {
  if (cents === 0) {
    return currency === 'GBP' ? '£0' : '€0';
  }
  const sign = cents < 0 ? '−' : '';
  const symbol = currency === 'GBP' ? '£' : '€';
  const units = Math.abs(cents) / 100;
  if (units >= 1000) {
    const thousands = units / 1000;
    const rounded = thousands >= 10 ? Math.round(thousands) : Math.round(thousands * 10) / 10;
    return `${sign}${symbol}${String(rounded).replace('.', ',')}k`;
  }
  return formatMoney(cents, currency);
}

function axisTicks(min: number, max: number, yOf: (cents: number) => number): number[] {
  const ticks: number[] = [];
  for (const tick of [max, 0, min]) {
    if (ticks.some((existing) => Math.abs(yOf(existing) - yOf(tick)) < 18)) {
      continue;
    }
    ticks.push(tick);
  }
  return ticks;
}

function currencyName(currency: ProductionCurrency, text: Copy): string {
  switch (currency) {
    case 'EUR':
      return 'Euro';
    case 'GBP':
      return text.pounds;
    default: {
      const unexpected: never = currency;
      return unexpected;
    }
  }
}
