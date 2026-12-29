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
import { costDonut } from '../cost-donut';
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
import { AdminLink } from './AdminLink';

const labels = {
  en: {
    title: 'Finances',
    intro: 'Recorded revenue and expenses, by event year.',
    overview: 'Overview', reports: 'Finance reports', annual: 'Year result', byCategory: 'Costs by category',
    profit: 'Profit', loss: 'Loss', previous: 'Previous event', next: 'Next event', details: 'Open event costs',
    filtered: '{shown} of {total} events', averageHint: 'Recorded revenue per reported ticket',
    years: 'Year',
    scope: 'Which events',
    held: 'Already held',
    includeUpcoming: 'Include upcoming',
    upcomingOne: '1 upcoming event stays out of these totals.',
    upcomingMany: '{count} upcoming events stay out of these totals.',
    upcomingRecorded: 'Upcoming events count only money already recorded.',
    result: 'Result',
    revenue: 'Revenue',
    expenses: 'Expenses',
    margin: 'Margin',
    shows: 'Events',
    heads: 'Headcount',
    average: 'Average ticket',
    best: 'Best night',
    worst: 'Worst night',
    chart: 'Through the year',
    chartCaption: 'Each bar is one event. The line is the running total.',
    cities: 'Cities',
    allCities: 'All cities',
    noCity: 'No city',
    parties: 'Events',
    running: 'Running total',
    runningHint: 'The running total still follows the whole year.',
    face: 'Ticket value',
    tickets: 'tickets',
    upcoming: 'Upcoming',
    costs: 'Costs',
    most: 'Most',
    noCategory: 'No category',
    costShare: 'Share of recorded expenses',
    costTotal: 'Total',
    noCosts: 'No costs recorded.',
    empty: 'No events match this year and scope.',
    noEuro: 'No euro events in this year.',
    noCityShows: 'No events in {city}.',
    pounds: 'Pounds',
    otherCurrency: 'These events are not in the euro result.',
  },
  pt: {
    title: 'Finanças',
    intro: 'Receitas e despesas registradas, por ano do evento.',
    overview: 'Visão geral', reports: 'Relatórios financeiros', annual: 'Resultado do ano', byCategory: 'Custos por categoria',
    profit: 'Lucro', loss: 'Prejuízo', previous: 'Evento anterior', next: 'Próximo evento', details: 'Abrir custos do evento',
    filtered: '{shown} de {total} eventos', averageHint: 'Receita registrada por ingresso contabilizado',
    years: 'Ano',
    scope: 'Quais eventos',
    held: 'Já realizadas',
    includeUpcoming: 'Incluir futuras',
    upcomingOne: '1 evento futuro fica de fora destes totais.',
    upcomingMany: '{count} eventos futuros ficam de fora destes totais.',
    upcomingRecorded: 'Eventos futuros entram apenas com valores já registrados.',
    result: 'Resultado',
    revenue: 'Receita',
    expenses: 'Despesas',
    margin: 'Margem',
    shows: 'Eventos',
    heads: 'Ingressos',
    average: 'Ticket médio',
    best: 'Melhor evento',
    worst: 'Pior evento',
    chart: 'Ao longo do ano',
    chartCaption: 'Cada barra é um evento. A linha é o acumulado.',
    cities: 'Cidades',
    allCities: 'Todas as cidades',
    noCity: 'Sem cidade',
    parties: 'Eventos',
    running: 'Acumulado',
    runningHint: 'O acumulado mantém o total do ano, mesmo com o filtro de cidade.',
    face: 'Valor dos lotes',
    tickets: 'ingressos',
    upcoming: 'Futura',
    costs: 'Custos',
    most: 'Maior',
    noCategory: 'Sem categoria',
    costShare: 'Distribuição das despesas registradas',
    costTotal: 'Total',
    noCosts: 'Ainda não há custos registrados.',
    empty: 'Nenhum evento para este ano e filtro.',
    noEuro: 'Não há eventos em euro neste ano.',
    noCityShows: 'Não há eventos em {city}.',
    pounds: 'Libras',
    otherCurrency: 'Estes eventos não entram no resultado em euro.',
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
const partyColumns = 'md:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))] md:gap-x-4';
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
                  <AdminLink key={item} href={financeHref(item, report.scope, undefined, view)} aria-current={selected ? 'page' : undefined} className={selected ? chipOn : chipOff}>
                    {item}
                  </AdminLink>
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
              <AdminLink key={item} href={financeHref(report.year, report.scope, item === 'parties' ? city : undefined, item)} aria-current={selected ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-t-lg border-b-2 px-3 text-sm font-semibold ${focus} ${selected ? 'border-ozora-yellow bg-ozora-yellow/10 text-ozora-yellow' : 'border-transparent text-ozora-cream/75 hover:bg-white/10'}`}>
                <Icon size={16} aria-hidden="true" />{label}
              </AdminLink>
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
    <AdminLink href={financeHref(year, scope, city, view)} aria-current={selected ? 'page' : undefined} className={selected ? chipOn : chipOff}>
      {children}
    </AdminLink>
  );
}

type Copy = (typeof labels)[Locale];

function BookView({
  book,
  year,
  scope,
  city,
  view,
  text,
  language,
  names,
}: {
  book: FinanceBook;
  year: number;
  scope: FinanceScope;
  city: string | undefined;
  view: FinanceView;
  text: Copy;
  language: Locale;
  names: Record<CostCategory, string>;
}) {
  if (view === 'parties') return <PartyList book={book} year={year} scope={scope} city={city} text={text} language={language} />;
  if (view === 'cities') return <CityList book={book} year={year} scope={scope} text={text} />;
  if (view === 'costs') return <CostList book={book} text={text} names={names} />;
  return <FinanceOverview key={`${year}-${scope}-${book.currency}`} book={book} year={year} scope={scope} text={text} language={language} />;
}

function FinanceOverview({ book, year, scope, text, language }: { book: FinanceBook; year: number; scope: FinanceScope; text: Copy; language: Locale }) {
  const money = (cents: number) => formatMoney(cents, book.currency);
  const ResultIcon = book.resultCents < 0 ? ArrowDownRight : ArrowUpRight;
  const stats = [
    { label: text.revenue, value: money(book.revenueCents) },
    { label: text.expenses, value: money(book.expenseCents) },
    { label: text.shows, value: groupDigits(book.shows) },
    { label: text.heads, value: groupDigits(book.heads) },
    { label: text.average, value: book.averageTicketCents === undefined ? '—' : money(book.averageTicketCents), hint: text.averageHint },
  ];
  return (
    <div className="space-y-4">
      <div className={`grid overflow-hidden rounded-2xl border ${resultFrame(book.resultCents)} md:grid-cols-[minmax(0,1.05fr)_minmax(0,1.6fr)]`}>
        <div className="p-5 sm:p-6">
          <p className="text-sm font-semibold text-ozora-cream/75">{text.annual} · {year} <span className="text-ozora-cream/60">/ {book.currency}</span></p>
          <p className={`mt-2 break-words text-4xl font-bold tracking-tight tabular-nums sm:text-5xl ${moneyClass(book.resultCents)}`}>{money(book.resultCents)}</p>
          {book.margin === undefined ? null : <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-xs font-semibold text-ozora-cream/80"><ResultIcon size={14} aria-hidden="true" />{text.margin} {formatMargin(book.margin)}</p>}
        </div>
        <dl className="grid grid-cols-6 border-t border-white/10 bg-black/10 md:border-l md:border-t-0">
          {stats.map((stat, index) => (
            <div key={stat.label} className={`${index < 2 ? 'col-span-3 border-b' : 'col-span-2'} border-white/10 px-3 py-3.5 even:bg-black/10 sm:px-5`} title={stat.hint}>
              <dt className="text-xs font-medium text-ozora-cream/75">{stat.label}</dt>
              <dd className="mt-1 break-words text-base font-semibold tabular-nums text-ozora-cream sm:text-xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <section className={`${panel} p-4 sm:p-5`} aria-labelledby={`finance-chart-${book.currency}`}>
        <h2 id={`finance-chart-${book.currency}`} className="text-lg font-bold text-ozora-cream">{text.chart}</h2>
        <ResultChart parties={book.parties} currency={book.currency} language={language} text={text} />
      </section>
      <div className="grid gap-3 md:grid-cols-2">
        {book.best && book.worst ? <>
          <Extreme label={text.best} title={book.best.title} cents={book.best.resultCents} currency={book.currency} href={book.best.href} />
          <Extreme label={text.worst} title={book.worst.title} cents={book.worst.resultCents} currency={book.currency} href={book.worst.href} />
        </> : null}
      </div>
      <AdminLink href={financeHref(year, scope, undefined, 'parties')} className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-ozora-yellow ${focus}`}>
        {text.parties}<ArrowRight size={16} aria-hidden="true" />
      </AdminLink>
    </div>
  );
}

function CityList({ book, year, scope, text }: { book: FinanceBook; year: number; scope: FinanceScope; text: Copy }) {
  return (
    <section aria-label={text.cities} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {book.cities.map((item) => {
        const content = <>
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold text-ozora-cream"><MapPin size={16} aria-hidden="true" />{item.city || text.noCity}</h2>
            <span className={`shrink-0 font-bold tabular-nums ${moneyClass(item.resultCents)}`}>{formatMoney(item.resultCents, book.currency)}</span>
          </div>
          <p className="mt-1 text-sm text-ozora-cream/70">{item.shows} {text.shows.toLowerCase()} · {groupDigits(item.heads)} {text.tickets}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-xs">
            <div><dt className="text-ozora-cream/70">{text.revenue}</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatMoney(item.revenueCents, book.currency)}</dd></div>
            <div><dt className="text-ozora-cream/70">{text.expenses}</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatMoney(item.expenseCents, book.currency)}</dd></div>
          </dl>
        </>;
        return item.city ?
          <AdminLink key={item.city} href={financeHref(year, scope, item.city, 'parties')} className={`${panel} block p-4 hover:bg-white/10 ${focus}`}>{content}</AdminLink> :
          <div key={item.city} className={`${panel} p-4`}>{content}</div>;
      })}
    </section>
  );
}

function PartyList({ book, year, scope, city, text, language }: { book: FinanceBook; year: number; scope: FinanceScope; city?: string; text: Copy; language: Locale }) {
  const visible = city === undefined ? book.parties : book.parties.filter((party) => sameCity(party.city, city));
  return (
    <section aria-labelledby={`finance-shows-${book.currency}`}>
      <h2 id={`finance-shows-${book.currency}`} className="text-lg font-bold text-ozora-cream">{text.parties} <span className="ml-1 text-sm font-medium text-ozora-cream/70">{text.filtered.replace('{shown}', String(visible.length)).replace('{total}', String(book.shows))}</span></h2>
      <nav className="my-3 flex flex-wrap gap-1" aria-label={text.cities}>
        <AdminLink href={financeHref(year, scope, undefined, 'parties')} aria-current={!city ? 'page' : undefined} className={city ? chipOff : chipOn}>{text.allCities}</AdminLink>
        {book.cities.filter((item) => item.city).map((item) => {
          const selected = city !== undefined && sameCity(item.city, city);
          return <AdminLink key={item.city} href={financeHref(year, scope, item.city, 'parties')} aria-current={selected ? 'page' : undefined} className={selected ? chipOn : chipOff}>{item.city}</AdminLink>;
        })}
      </nav>
      {city ? <p className="mb-3 text-xs text-ozora-cream/75">{text.runningHint}</p> : null}
      {visible.length === 0 ? <p className={`${panel} p-5 text-sm text-ozora-cream/75`}>{text.noCityShows.replace('{city}', city ?? '')}</p> : (
        <div className={panel}>
          <div aria-hidden="true" className={`hidden border-b border-white/10 px-4 py-3 text-xs font-semibold text-ozora-cream/75 md:grid ${partyColumns}`}>
            <span>{text.parties}</span>
            <span className="text-right">{text.revenue}</span>
            <span className="text-right">{text.expenses}</span>
            <span className="text-right">{text.result}</span>
            <span className="text-right">{text.running}</span>
          </div>
          <ol className="divide-y divide-white/10">
            {visible.map((party) => <PartyRow key={party.id} party={party} text={text} language={language} />)}
          </ol>
        </div>
      )}
    </section>
  );
}

function Extreme({ label, title, cents, currency, href }: { label: string; title: string; cents: number; currency: ProductionCurrency; href: string }) {
  return (
    <AdminLink href={href} className={`${panel} flex items-center justify-between gap-3 p-4 text-ozora-cream hover:bg-white/10 ${focus}`}>
      <span className="min-w-0"><span className="block text-xs text-ozora-cream/75">{label}</span><span className="mt-1 block break-words text-sm font-semibold">{title}</span></span>
      <span className={`shrink-0 font-bold tabular-nums ${moneyClass(cents)}`}>{formatMoney(cents, currency)}</span>
    </AdminLink>
  );
}

function PartyRow({ party, text, language }: { party: FinanceParty; text: Copy; language: Locale }) {
  const meta = [showDate(party.dateStart, language), party.city, party.heads > 0 ? `${groupDigits(party.heads)} ${text.tickets}` : ''].filter((part) => part !== '').join(' · ');
  return (
    <li id={`show-${party.id}`} className="scroll-mt-6">
      <AdminLink href={party.href} className={`grid grid-cols-2 gap-3 px-4 py-3.5 transition hover:bg-white/10 md:items-center ${focus} ${partyColumns} ${party.held ? '' : 'bg-ozora-yellow/5'}`}>
        <span className="col-span-2 min-w-0 md:col-span-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="break-words font-semibold text-ozora-cream">{party.title}</span>
            {party.held ? null : <span className="rounded-full border border-ozora-yellow/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ozora-yellow">{text.upcoming}</span>}
          </span>
          <span className="mt-1 block text-xs text-ozora-cream/75">{meta}</span>
          {party.faceCents === undefined ? null : <span className="mt-1 block text-xs text-ozora-cream/65">{text.face} {formatMoney(party.faceCents, party.currency)}</span>}
        </span>
        <Amount label={text.revenue} cents={party.revenueCents} currency={party.currency} colored={false} />
        <Amount label={text.expenses} cents={party.expenseCents} currency={party.currency} colored={false} />
        <Amount label={text.result} cents={party.resultCents} currency={party.currency} colored />
        <Amount label={text.running} cents={party.runningCents} currency={party.currency} colored />
      </AdminLink>
    </li>
  );
}

function Amount({ label, cents, currency, colored }: { label: string; cents: number; currency: ProductionCurrency; colored: boolean }) {
  return (
    <span className="min-w-0 md:text-right">
      <span className="block text-xs text-ozora-cream/75 md:sr-only">{label}</span>
      <span className={`break-words text-sm font-semibold tabular-nums sm:text-base ${colored ? moneyClass(cents) : 'text-ozora-cream'}`}>{formatMoney(cents, currency)}</span>
    </span>
  );
}

function CostList({ book, text, names }: { book: FinanceBook; text: Copy; names: Record<CostCategory, string> }) {
  const empty = book.categories.length === 0 && book.uncategorized === undefined;
  const segments = costDonut([
    ...book.categories.map(({ category, cents }) => ({ id: category, name: names[category], cents })),
    ...(book.uncategorized ? [{ id: 'uncategorized', name: text.noCategory, cents: book.uncategorized.cents }] : []),
  ], book.expenseCents);
  return (
    <section aria-labelledby={`finance-costs-${book.currency}`}>
      <div className={`${panel} flex flex-wrap items-baseline justify-between gap-2 p-4`}>
        <h2 id={`finance-costs-${book.currency}`} className="text-lg font-bold text-ozora-cream">{text.byCategory}</h2>
        <p className="text-sm text-ozora-cream/75">{text.expenses} <strong className="ml-1 tabular-nums text-ozora-cream">{formatMoney(book.expenseCents, book.currency)}</strong></p>
      </div>
      {segments.length > 0 ? (
        <figure className={`${panel} mt-3 p-4 sm:p-5`}>
          <figcaption className="mb-4 text-sm font-medium text-ozora-cream/75">{text.costShare}</figcaption>
          <div className="grid items-center gap-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="relative grid size-44 place-items-center justify-self-center sm:size-48">
              <div aria-hidden="true" className="absolute inset-0 rounded-full" style={{
                backgroundImage: `conic-gradient(${segments.flatMap(({ color, start, end }) => [`${color} ${start * 100}%`, `${color} ${end * 100}%`]).join(', ')})`,
                maskImage: 'radial-gradient(circle closest-side, transparent 70%, black 71%)',
              }} />
              <p className="relative text-center">
                <span className="block text-xs font-semibold uppercase tracking-widest text-ozora-cream/70">{text.costTotal}</span>
                <strong className="mt-1 block font-display text-base tabular-nums text-ozora-cream">{formatMoney(book.expenseCents, book.currency)}</strong>
              </p>
            </div>
            <ul className="grid gap-x-6 gap-y-2 lg:grid-cols-2">
              {segments.map(({ id, name, color, share }) => (
                <li key={id} className="flex items-baseline gap-2 text-sm text-ozora-cream/80">
                  <span aria-hidden="true" className="size-2.5 shrink-0 self-center rounded-sm" style={{ backgroundColor: color }} />
                  <span className="min-w-0 flex-1">{name}</span>
                  <strong className="shrink-0 tabular-nums text-ozora-cream">{formatMargin(share)}</strong>
                </li>
              ))}
            </ul>
          </div>
        </figure>
      ) : null}
      {empty ? <p className="mt-3 text-sm text-ozora-cream/55">{text.noCosts}</p> : (
        <div className={`${panel} mt-3 divide-y divide-white/10 px-4`}>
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
            <span className="shrink-0 text-right font-bold tabular-nums text-ozora-cream">{formatMoney(cents, currency)} <span className="ml-1 text-xs font-medium text-ozora-cream/75">{formatMargin(share)}</span></span>
          </span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-ozora-yellow" style={{ width: barWidth(share) }} />
          </span>
          <span className="mt-1 block text-xs text-ozora-cream/75">{text.most} · {top.title} · {formatMoney(top.cents, currency)}</span>
        </span>
        <ChevronDown size={16} className="mt-1 shrink-0 text-ozora-cream/50 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="mb-3 space-y-1 pl-1">
        {parties.map((party) => (
          <li key={party.id}>
            <AdminLink href={party.href} className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-1 text-sm text-ozora-cream/75 hover:bg-white/10 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow">
              <span className="min-w-0 truncate">{party.title}</span>
              <span className="shrink-0 tabular-nums">{formatMoney(party.cents, currency)}</span>
            </AdminLink>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ResultChart({ parties, currency, language, text }: { parties: readonly FinanceParty[]; currency: ProductionCurrency; language: Locale; text: Copy }) {
  const [picked, setPicked] = useState<number>();
  const selected = Math.min(picked ?? parties.length - 1, parties.length - 1);
  const active = parties[selected];
  if (!active) {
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
  const step = chartStep(max - min);
  const ticks = axisTicks(min, max, step);
  min = ticks[0] ?? 0;
  max = ticks[ticks.length - 1] ?? step;
  const span = max - min;
  const yOf = (cents: number) => padTop + ((max - cents) / span) * innerHeight;
  const slot = innerWidth / parties.length;
  const barWidthPx = Math.min(22, slot * 0.62);
  const zero = yOf(0);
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
    <figure className="mt-2">
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ozora-cream/75">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-ozora-turquoise" />{text.profit}</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-ozora-coral" />{text.loss}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 bg-ozora-yellow" />{text.running}</span>
        <span className="sr-only">{text.chartCaption}</span>
      </figcaption>
      <div className="mt-2 overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[22rem] max-h-[20rem] font-sans" role="img" aria-label={text.chartCaption}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padLeft} x2={width - padRight} y1={yOf(tick)} y2={yOf(tick)} className={tick === 0 ? 'stroke-white/25' : 'stroke-white/10'} />
            <text x={padLeft - 8} y={yOf(tick)} textAnchor="end" dominantBaseline="middle" className="fill-ozora-cream/75" fontSize={12}>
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
            <g key={party.id} className="cursor-pointer" onPointerEnter={(event) => { if (event.pointerType === 'mouse') setPicked(index); }} onClick={() => setPicked(index)}>
              <title>{label}</title>
              <rect x={x - slot / 2} y={padTop} width={slot} height={innerHeight} fill="transparent" />
              {index === selected ? <line x1={x} x2={x} y1={padTop} y2={height - padBottom} className="stroke-white/35" strokeDasharray="3 4" /> : null}
              <rect x={x - barWidthPx / 2} y={top} width={barWidthPx} height={barHeight} rx={3} className={barClass(party.resultCents)} />
            </g>
          );
        })}
        <polyline points={points.join(' ')} fill="none" className="stroke-ozora-yellow" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
        {parties.map((party, index) => {
          const x = padLeft + slot * index + slot / 2;
          return <circle key={party.id} cx={x} cy={yOf(party.runningCents)} r={index === selected ? 5 : 3} className="fill-ozora-yellow" pointerEvents="none" />;
        })}
        {months.map((month) => (
          <text key={`${month.x}-${month.label}`} x={month.x} y={height - 8} textAnchor="middle" className="fill-ozora-cream/75" fontSize={13}>
            {month.label}
          </text>
        ))}
      </svg>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/15 p-3">
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-xs text-ozora-cream/75">{showDate(active.dateStart, language)}{active.city ? ` · ${active.city}` : ''}{active.held ? '' : ` · ${text.upcoming}`}</p>
          <AdminLink href={active.href} className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-ozora-cream hover:text-ozora-yellow ${focus}`}>
            {active.title}<ArrowRight size={14} className="shrink-0" aria-hidden="true" /><span className="sr-only"> — {text.details}</span>
          </AdminLink>
        </div>
        <dl className="flex flex-wrap gap-x-4 text-xs text-ozora-cream/75" aria-live="polite">
          <div><dt>{text.result}</dt><dd className={`font-semibold tabular-nums ${moneyClass(active.resultCents)}`}>{formatMoney(active.resultCents, currency)}</dd></div>
          <div><dt>{text.running}</dt><dd className="font-semibold tabular-nums text-ozora-yellow">{formatMoney(active.runningCents, currency)}</dd></div>
        </dl>
        <div className="flex gap-1">
          <button type="button" aria-label={text.previous} disabled={selected === 0} onClick={() => setPicked(selected - 1)} className={`grid size-10 place-items-center rounded-lg border border-white/15 hover:bg-white/10 disabled:opacity-40 ${focus}`}><ChevronLeft size={17} aria-hidden="true" /></button>
          <button type="button" aria-label={text.next} disabled={selected === parties.length - 1} onClick={() => setPicked(selected + 1)} className={`grid size-10 place-items-center rounded-lg border border-white/15 hover:bg-white/10 disabled:opacity-40 ${focus}`}><ChevronRight size={17} aria-hidden="true" /></button>
        </div>
      </div>
    </figure>
  );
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

function chartStep(span: number): number {
  if (span === 0) return 100;
  const target = Math.max(1, span / 4);
  const base = 10 ** Math.floor(Math.log10(target));
  return ([1, 2, 5, 10].find((factor) => factor * base >= target) ?? 10) * base;
}

function axisTicks(min: number, max: number, step: number): number[] {
  const first = Math.floor(min / step);
  const last = Math.max(first + 1, Math.ceil(max / step));
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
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
