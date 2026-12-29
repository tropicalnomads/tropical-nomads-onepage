'use client';

import { ArrowUpRight, CalendarClock, ClipboardList, DoorOpen, Music2, Plus, Wallet, type LucideIcon } from 'lucide-react';
import type { Production } from 'tropical-nomads-shared';
import type { EventDashboardModel } from '@web/admin/event-dashboard';
import { useLanguage } from '@web/i18n/provider';
import { eventOverview } from '../event-overview';
import { AdminLink } from './AdminLink';

const copy = {
  en: {
    eyebrow: 'Event dashboard', title: 'At a glance', intro: 'See where the event stands and jump straight into the work.',
    add: 'Add expense', sales: 'View sales', door: 'Open door tools', lineup: 'Manage lineup', tasks: 'View tasks',
    revenue: 'Money in', spent: 'Spent', result: 'Current result', tickets: 'Tickets sold', forecast: 'Cost forecast', budget: 'Budget',
    ticketTarget: 'Ticket goal', ticketCapacity: 'Listed ticket capacity', noTarget: 'No ticket target set', ledger: 'Recorded ledger income',
    receipts: 'Confirmed online sales + recorded list and door takings', resultHint: 'Money in minus actual costs',
    trend: 'Online sales', trendHint: 'Daily confirmed revenue · last 30 days', emptyTrend: 'No confirmed online sales in this period.',
    performance: 'Ticketing and attendance', external: 'External ticketing', platform: 'Platform ticketing',
    ticketSales: 'Ticket sales', recordedSales: 'Recorded income', average: 'Avg. revenue per ticket',
    attendance: 'Total attendance', checkedIn: 'Recorded check-ins', missing: 'Not recorded',
    attention: 'Needs attention', noTasks: 'No open tasks', payment: 'Tasks to pay', reimburse: 'Wallets to reimburse', overBudget: 'Forecast over budget',
    schedule: 'Schedule', stages: 'Stages', sets: 'Sets', logistics: 'View logistics', nextTasks: 'Next tasks', due: 'Due', total: 'Period total',
  },
  pt: {
    eyebrow: 'Painel do evento', title: 'Visão geral', intro: 'Vê o estado do evento e vai diretamente para o que precisas de fazer.',
    add: 'Adicionar despesa', sales: 'Ver vendas', door: 'Abrir portaria', lineup: 'Gerir lineup', tasks: 'Ver tarefas',
    revenue: 'Receitas', spent: 'Gastos', result: 'Resultado atual', tickets: 'Bilhetes vendidos', forecast: 'Previsão de custos', budget: 'Orçamento',
    ticketTarget: 'Meta de bilhetes', ticketCapacity: 'Lotação dos bilhetes', noTarget: 'Sem meta de bilhetes', ledger: 'Receitas registadas',
    receipts: 'Vendas online confirmadas + receitas de listas e portaria registadas', resultHint: 'Receitas menos custos reais',
    trend: 'Vendas online', trendHint: 'Receita diária confirmada · últimos 30 dias', emptyTrend: 'Sem vendas online confirmadas neste período.',
    performance: 'Ingressos e público', external: 'Bilheteria externa', platform: 'Bilheteria da plataforma',
    ticketSales: 'Vendas de ingressos', recordedSales: 'Receita registrada', average: 'Receita média por ingresso',
    attendance: 'Público total', checkedIn: 'Entradas validadas', missing: 'Não registrado',
    attention: 'Atenção necessária', noTasks: 'Sem tarefas em aberto', payment: 'Tarefas a pagar', reimburse: 'Carteiras a reembolsar', overBudget: 'Previsão acima do orçamento',
    schedule: 'Programa', stages: 'Palcos', sets: 'Sets', logistics: 'Ver logística', nextTasks: 'Próximas tarefas', due: 'Prazo', total: 'Total do período',
  },
} as const;

const surface = 'min-w-0 rounded-2xl border border-white/10 bg-ozora-navy/55 p-3 sm:rounded-3xl sm:p-5';
const muted = 'break-words text-[0.8125rem] text-ozora-cream/65 sm:text-sm';
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-turquoise';
const action = `inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full text-sm font-bold ${focus}`;
const quick = `${action} border border-white/15 px-3.5 text-ozora-cream hover:bg-white/10`;
const shortcut = 'max-sm:justify-center max-sm:rounded-xl max-sm:px-2 max-sm:py-1 max-sm:text-center max-sm:leading-tight';
const alertRow = `${quick} justify-between max-sm:rounded-none max-sm:border-0 max-sm:px-1 max-sm:py-1`;
const metricLabel = 'text-xs font-bold uppercase tracking-wider text-ozora-cream/65';
const metricValue = 'min-w-0 break-words font-display text-lg font-bold leading-tight tabular-nums sm:mt-2 sm:text-3xl';

function Shortcut({ icon: Icon, href, label }: { icon: LucideIcon; href: string; label: string }) {
  return <AdminLink className={`${quick} ${shortcut}`} href={href}><Icon size={16} className="shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{label}</span></AdminLink>;
}

function Trend({ series, text, locale }: { series: EventDashboardModel['series']; text: (typeof copy)[keyof typeof copy]; locale: string }) {
  const max = Math.max(0, ...series.map((point) => point.amount));
  const first = series[0];
  const last = series.at(-1);
  const euro = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const date = (value: string) => day.format(new Date(`${value}T00:00:00Z`));
  return (
    <section className={surface}>
      <h3 className="font-display text-lg font-bold text-ozora-cream">{text.trend}</h3>
      <p className={`mt-1 ${muted}`}>{text.trendHint}</p>
      {max > 0 && first && last ? (
        <figure className="mt-2 sm:mt-4">
          <figcaption className="break-words text-sm text-ozora-cream/80">{text.total}: <strong className="text-ozora-turquoise">{euro.format(series.reduce((sum, point) => sum + point.amount, 0))}</strong></figcaption>
          <ul className="mt-2 flex h-16 items-end gap-0.5 border-b border-white/15 sm:mt-3 sm:h-28 sm:gap-1" role="list">
            {series.map((point) => (
              <li key={point.day} title={`${date(point.day)} · ${euro.format(point.amount)}`} className="min-w-0 flex-1 rounded-t bg-ozora-turquoise/75" style={{ height: point.amount > 0 ? `${(point.amount / max) * 100}%` : '1px' }}>
                <span className="sr-only">{date(point.day)}: {euro.format(point.amount)}</span>
              </li>
            ))}
          </ul>
          <div className={`mt-2 flex justify-between ${muted}`} aria-hidden="true"><span>{date(first.day)}</span><span>{date(last.day)}</span></div>
        </figure>
      ) : <p className={`mt-2 rounded-xl border border-dashed border-white/15 p-2 sm:mt-4 sm:rounded-2xl sm:p-4 ${muted}`}>{text.emptyTrend}</p>}
    </section>
  );
}

export function EventOverview({
  production, base, online, sold, checkedIn,
}: {
  production: Production;
  base: string;
  online?: Pick<EventDashboardModel, 'netSales' | 'capacity' | 'series'>;
  sold?: number;
  checkedIn?: number;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const model = eventOverview(production, online && { ...online, ...(sold === undefined ? {} : { sold }) }, checkedIn);
  const locale = language === 'pt' ? 'pt-PT' : production.currency === 'GBP' ? 'en-GB' : 'en-IE';
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: production.currency });
  const money = (cents: number) => currency.format(cents / 100);
  const costs = `${base}?part=costs`;
  const sales = `${base}?part=sales`;
  const tasks = `${base}?part=tasks`;
  const lineup = `${base}?part=lineup`;
  const balances = `${base}?part=balances`;
  const forecastOverBudget = production.budgetCents > 0 ? model.forecastCents - production.budgetCents : 0;
  const metrics = [
    { label: text.revenue, value: money(model.revenueCents), hint: model.revenueUsesLedger ? text.ledger : text.receipts, href: model.revenueUsesLedger ? balances : sales, tone: 'text-ozora-turquoise' },
    { label: text.spent, value: money(model.spentCents), hint: `${text.forecast} ${money(model.forecastCents)}`, href: costs, tone: 'text-ozora-cream' },
    { label: text.result, value: money(model.resultCents), hint: text.resultHint, href: model.revenueUsesLedger ? balances : sales, tone: model.resultCents < 0 ? 'text-ozora-coral' : 'text-ozora-turquoise' },
  ];
  const numbers = new Intl.NumberFormat(locale);
  const count = (value: number | undefined) => value === undefined ? '—' : numbers.format(value);
  const showTrend = online !== undefined && !model.externalTicketing;
  const progress = model.ticketsSold !== undefined && model.ticketTarget > 0 ? Math.min(100, model.ticketsSold / model.ticketTarget * 100) : undefined;
  const ticketMetrics = [
    { label: text.tickets, value: count(model.ticketsSold) },
    { label: model.attendanceFromCheckIns ? text.checkedIn : text.attendance, value: count(model.attendance) },
    { label: model.externalTicketing ? text.recordedSales : text.ticketSales, value: model.ticketSalesCents === undefined ? '—' : model.externalTicketing ? money(model.ticketSalesCents) : new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(model.ticketSalesCents / 100) },
    { label: text.average, value: model.averageTicketCents === undefined ? '—' : money(model.averageTicketCents) },
  ];
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 sm:mt-6 sm:gap-4">
      <header className="rounded-2xl border border-white/10 bg-[linear-gradient(135deg,rgba(17,94,89,0.28),rgba(4,12,24,0.74)_62%)] p-3 sm:rounded-[2rem] sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise">{text.eyebrow}</p>
        <h2 className="mt-0.5 font-display text-xl font-bold tracking-tight text-ozora-cream sm:mt-2 sm:text-3xl">{text.title}</h2>
        <p className={`mt-1 ${muted}`}>{text.intro}</p>
        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:mt-5 sm:flex sm:flex-wrap sm:gap-2">
          <AdminLink href={`${costs}#add-expense`} className={`${action} ${shortcut} col-span-2 bg-ozora-yellow px-4 text-ozora-ink hover:brightness-110`}>
            <Plus size={18} className="shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{text.add}</span>
          </AdminLink>
          <Shortcut href={sales} icon={ArrowUpRight} label={text.sales} />
          <Shortcut href={lineup} icon={Music2} label={text.lineup} />
          <Shortcut href={tasks} icon={ClipboardList} label={text.tasks} />
          {online ? <Shortcut href={`${base}?part=door`} icon={DoorOpen} label={text.door} /> : null}
        </div>
      </header>

      <div className="grid divide-y divide-white/10 max-sm:rounded-2xl max-sm:border max-sm:border-white/10 max-sm:bg-ozora-navy/55 sm:grid-cols-2 sm:gap-3 sm:divide-y-0 lg:grid-cols-3">
        {metrics.map((metric) => (
          <AdminLink key={metric.label} href={metric.href} className={`grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-baseline gap-x-2 px-3 py-2 first:rounded-t-2xl last:rounded-b-2xl hover:bg-white/5 sm:grid-cols-[minmax(0,1fr)_auto] sm:content-start sm:rounded-3xl sm:border sm:border-white/10 sm:bg-ozora-navy/55 sm:p-5 sm:hover:border-white/25 sm:hover:bg-ozora-navy/55 ${focus}`}>
            <h3 className={`${metricLabel} min-w-0 break-words`}>{metric.label}</h3>
            <p className={`${metricValue} ${metric.tone} text-right sm:order-1 sm:col-span-2 sm:text-left`}>{metric.value}</p>
            <ArrowUpRight size={14} className="self-center text-ozora-cream/55" aria-hidden="true" />
            <div className="col-span-full mt-0.5 flex flex-wrap gap-x-3 sm:order-2 sm:mt-1 sm:block">
              <p className={`min-w-0 ${muted}`}>{metric.hint}</p>
              {metric.href === costs && production.budgetCents > 0 ? <p className={`min-w-0 sm:mt-1 ${muted}`}>{text.budget} {money(production.budgetCents)}</p> : null}
            </div>
          </AdminLink>
        ))}
      </div>
      {online || model.externalTicketing || model.attendance !== undefined ? (
        <section className={surface}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-ozora-cream sm:text-lg">{text.performance}</h3>
            <span className="rounded-full bg-ozora-turquoise/10 px-2 py-0.5 text-xs font-semibold text-ozora-turquoise sm:px-3 sm:py-1">{model.externalTicketing ? text.external : text.platform}</span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-px max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:border-white/10 max-sm:bg-white/10 sm:mt-4 sm:gap-2 lg:grid-cols-4">
            {ticketMetrics.map(({ label, value }) => (
              <div key={label} className="grid min-w-0 content-between gap-0.5 bg-ozora-navy px-2.5 py-1.5 sm:block sm:rounded-xl sm:border sm:border-white/10 sm:bg-black/20 sm:p-3">
                <dt className={`${metricLabel} break-words max-sm:normal-case max-sm:tracking-normal`}>{label}</dt>
                <dd className={`${metricValue} text-ozora-cream`}>{value === '—' ? <abbr title={text.missing} className="no-underline">—</abbr> : value}</dd>
              </div>
            ))}
          </dl>
            {progress !== undefined ? (
              <>
                <p className={`mt-2 sm:mt-1 ${muted}`}>{production.ticketGoal > 0 ? text.ticketTarget : text.ticketCapacity}: {count(model.ticketTarget)}</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10 sm:mt-3" aria-hidden="true">
                  <div className="h-full rounded-full bg-ozora-yellow" style={{ width: `${progress}%` }} />
                </div>
              </>
            ) : null}
        </section>
      ) : null}

      <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:gap-4 ${showTrend ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : 'lg:grid-cols-2'}`}>
        {showTrend ? <Trend series={online.series} text={text} locale={locale} /> : null}
        <section className={surface}>
          <h3 className="font-display text-lg font-bold text-ozora-cream">{text.attention}</h3>
          <div className="mt-1 grid max-sm:divide-y max-sm:divide-white/10 sm:mt-3 sm:gap-2">
            {forecastOverBudget > 0 ? <AdminLink href={costs} className={alertRow}><span className="min-w-0 break-words">{text.overBudget}</span><span className="min-w-0 break-words text-right tabular-nums text-ozora-coral">{money(forecastOverBudget)}</span></AdminLink> : null}
            <AdminLink href={tasks} className={alertRow}><span className="min-w-0 break-words">{text.payment}</span><span className="tabular-nums text-ozora-yellow">{count(model.needsPayment)}</span></AdminLink>
            <AdminLink href={balances} className={alertRow}><span className="inline-flex min-w-0 items-center gap-2"><Wallet size={16} className="shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{text.reimburse}</span></span><span className="tabular-nums text-ozora-yellow">{count(model.walletsToReimburse)}</span></AdminLink>
          </div>
          {model.pending.length ? (
            <div className="mt-2 border-t border-white/10 pt-2 sm:mt-4 sm:pt-3">
              <p className={metricLabel}>{text.nextTasks} · {model.pending.length}</p>
              <ul className="mt-1 divide-y divide-white/10">
                {model.pending.slice(0, 3).map((task) => (
                  <li key={task.id} className="text-sm text-ozora-cream">
                    <AdminLink href={tasks} className={`flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-2 hover:text-ozora-turquoise max-sm:min-h-11 max-sm:content-center ${focus}`}>
                      <span className="min-w-0 break-words">{task.title}</span>
                      {task.dueOn ? <time className="min-w-0 break-words text-ozora-cream/65 max-sm:text-xs" dateTime={task.dueOn}>{text.due}: {task.dueOn}</time> : null}
                    </AdminLink>
                  </li>
                ))}
              </ul>
            </div>
          ) : <p className={`mt-3 ${muted}`}>{text.noTasks}</p>}
        </section>
        <section className={`${surface} flex flex-wrap items-center justify-between gap-2 sm:gap-3 ${showTrend ? 'lg:col-span-2' : ''}`}>
          <div>
            <h3 className="font-display text-lg font-bold text-ozora-cream">{text.schedule}</h3>
            <p className={muted}>{text.stages}: {production.stages.length} · {text.sets}: {model.setCount}</p>
          </div>
          <Shortcut href={`${base}?part=logistics`} icon={CalendarClock} label={text.logistics} />
        </section>
      </div>
    </div>
  );
}
