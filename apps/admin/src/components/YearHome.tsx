'use client';

import type { Locale } from 'tropical-nomads-shared';
import { adminText } from '@web/i18n/copy';
import { eventWhenLabel } from '@web/admin/event-board';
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
  productionHref?: string;
  result?: string;
  short?: string;
}

const labels: Record<
  Locale,
  {
    title: string;
    parties: string;
    sold: string;
    sales: string;
    checkedIn: string;
    empty: string;
    open: string;
    tickets: string;
    lists: string;
    production: string;
    result: string;
    sheet: string;
    loose: string;
  }
> = {
  en: {
    title: 'Parties',
    parties: 'Parties',
    sold: 'Tickets sold',
    sales: 'Ticket sales',
    checkedIn: 'Checked in',
    empty: 'No parties in this year.',
    open: 'Open',
    tickets: 'Tickets',
    lists: 'Guest lists',
    production: 'New show',
    result: 'Result',
    sheet: 'Bring the 2025–2026 sheet',
    loose: 'Shows that are not on the public site',
  },
  pt: {
    title: 'Festas',
    parties: 'Festas',
    sold: 'Ingressos vendidos',
    sales: 'Vendas de ingressos',
    checkedIn: 'Validados',
    empty: 'Não há festas neste ano.',
    open: 'Abrir',
    tickets: 'Ingressos',
    lists: 'Listas',
    production: 'Nova festa',
    result: 'Resultado',
    sheet: 'Trazer a planilha de 2025–2026',
    loose: 'Festas fora do site',
  },
};

function money(amount: number): string {
  return `€${amount}`;
}

export function YearHome({
  years,
  year,
  totals,
  rows,
  loose,
  yearResult,
}: {
  years: readonly number[];
  year: number;
  totals: YearCounts;
  rows: readonly YearPartyRow[];
  loose: readonly YearPartyRow[];
  yearResult?: string;
}) {
  const { language } = useLanguage();
  const text = labels[language];
  const own = rows.filter((row) => !row.external);
  const promoted = rows.filter((row) => row.external);
  const figures = [
    { label: text.parties, value: String(totals.parties) },
    { label: adminText(language, 'draft'), value: String(totals.draft) },
    { label: adminText(language, 'published'), value: String(totals.published) },
    { label: adminText(language, 'ended'), value: String(totals.ended) },
    { label: text.sold, value: String(totals.ticketsSold) },
    { label: text.sales, value: money(totals.salesEur) },
    { label: text.checkedIn, value: String(totals.checkedIn) },
    ...(yearResult ? [{ label: text.result, value: yearResult }] : []),
  ];
  return (
    <main className="px-5 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-display text-4xl font-bold tracking-tight text-ozora-cream md:text-5xl">{text.title}</h1>
        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label={text.title}>
          {years.map((item) => {
            const selected = item === year;
            return (
              <a
                key={item}
                href={`/?year=${item}`}
                aria-current={selected ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-sm font-bold ${selected ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/80 hover:bg-white/10'}`}
              >
                {item}
              </a>
            );
          })}
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {figures.map((figure) => (
            <div key={figure.label} className="rounded-3xl border border-white/10 bg-ozora-navy/55 px-4 py-4">
              <dt className="text-xs uppercase tracking-wide text-ozora-cream/60">{figure.label}</dt>
              <dd className="mt-2 font-display text-2xl font-bold text-ozora-cream">{figure.value}</dd>
            </div>
          ))}
        </dl>
        {own.length === 0 ? <p className="mt-8 text-ozora-cream/70">{text.empty}</p> : null}
        <ul className="mt-8 flex flex-col gap-4">
          {own.map((row) => {
            const when = eventWhenLabel(
              {
                dateStart: row.dateStart,
                ...(row.dateEnd ? { dateEnd: row.dateEnd } : {}),
                ...(row.timezone ? { timezone: row.timezone } : {}),
              },
              language,
            );
            return (
            <li key={row.id} className="rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-ozora-turquoise">{adminText(language, row.phase)}</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-ozora-cream">{row.title}</h2>
                  {when !== '' ? <p className="mt-2 text-sm text-ozora-cream/75">{when}</p> : null}
                  {row.place !== '' ? <p className="text-sm text-ozora-cream/75">{row.place}</p> : null}
                  {row.lineup !== '' ? <p className="mt-2 text-sm text-ozora-cream/80">{row.lineup}</p> : null}
                </div>
                <a href={`/admin/events/${row.id}`} className="rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">
                  {text.open}
                </a>
              </div>
              <dl className="mt-4 grid gap-2 text-sm text-ozora-cream/80 sm:grid-cols-2">
                <div>
                  <dt className="text-ozora-cream/50">{text.tickets}</dt>
                  <dd>{row.tickets || '—'}</dd>
                </div>
                <div>
                  <dt className="text-ozora-cream/50">{text.lists}</dt>
                  <dd>{row.lists || '—'}</dd>
                </div>
                {row.result ? (
                  <div>
                    <dt className="text-ozora-cream/50">{text.result}</dt>
                    <dd>{row.result}</dd>
                  </div>
                ) : null}
                {row.short ? (
                  <div className="sm:col-span-2">
                    <dt className="text-ozora-cream/50">{text.result}</dt>
                    <dd className="font-bold text-ozora-yellow">{row.short}</dd>
                  </div>
                ) : null}
              </dl>
            </li>
            );
          })}
        </ul>
        {promoted.length > 0 ? (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold text-ozora-cream">{adminText(language, 'promotedSection')}</h2>
            <p className="mt-2 max-w-2xl text-sm text-ozora-cream/65">{adminText(language, 'promotedHelp')}</p>
            <ul className="mt-4 flex flex-col gap-4">
              {promoted.map((row) => {
                const when = eventWhenLabel(
                  {
                    dateStart: row.dateStart,
                    ...(row.dateEnd ? { dateEnd: row.dateEnd } : {}),
                    ...(row.timezone ? { timezone: row.timezone } : {}),
                  },
                  language,
                );
                return (
                  <li key={row.id} className="rounded-[2rem] border border-white/10 bg-ozora-navy/40 p-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-ozora-turquoise">{adminText(language, 'promotedSection')}</p>
                    <h3 className="mt-1 font-display text-2xl font-bold text-ozora-cream">{row.title}</h3>
                    {when !== '' ? <p className="mt-2 text-sm text-ozora-cream/75">{when}</p> : null}
                    {row.place !== '' ? <p className="text-sm text-ozora-cream/75">{row.place}</p> : null}
                    <a href={`/admin/events/${row.id}`} className="mt-4 inline-flex rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">
                      {text.open}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {loose.length > 0 ? (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold text-ozora-cream">{text.loose}</h2>
            <ul className="mt-4 flex flex-col gap-4">
              {loose.map((row) => (
                <li key={row.id} className="rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-5">
                  <h3 className="font-display text-2xl font-bold text-ozora-cream">{row.title}</h3>
                  <p className="mt-2 text-sm text-ozora-cream/75">{row.place}</p>
                  {row.result ? <p className="mt-2 text-sm font-bold text-ozora-cream">{row.result}</p> : null}
                  {row.short ? <p className="text-sm font-bold text-ozora-yellow">{row.short}</p> : null}
                  <a href={row.productionHref} className="mt-4 inline-flex rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink">
                    {text.open}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <div className="mt-10 flex flex-wrap gap-3">
          <a href="/production/new" className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-ozora-cream">
            {text.production}
          </a>
          <form action={productionFormAction}>
            <input type="hidden" name="intent" value="import" />
            <input type="hidden" name="year" value={String(year)} />
            <button type="submit" className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-ozora-cream">
              {text.sheet}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
