'use client';

import { AlertTriangle, ArrowDown, ArrowUp, CalendarDays, ChevronLeft, ChevronRight, List, Search, Settings2, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { isPostOverdue, sameDayArtistWarnings, type SocialPost } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { socialFormAction } from '../social-actions';
import { campaignFocus, compareSchedule, displayPostStatus, eventTitle, filterSocialPosts, sortSocialPosts, unassignedDesignerFilter, type EventTitles, type PostFilters, type PostSort } from '../social-board';
import { CampaignMonth, CampaignPostLink } from './CampaignMonth';
import { postFormatLabel, postKindLabel, postMediumLabel, postStatusLabel, postTypeLabel, SocialEmpty, SocialPostCard, SocialStatus, SocialSubmit, socialAction, socialField, socialFocus, socialHero, socialPanel } from './SocialUI';

const copy = {
  en: {
    title: 'Social Media', calendar: 'Calendar', list: 'List', search: 'Search artist, event, status, designer',
    empty: 'No posts match this view.', noMonth: 'No posts scheduled this month.', noPosts: 'There are no posts on your board yet.',
    overdue: 'Overdue', generateHint: 'Open an event’s Social tab to generate a plan.',
    subtitle: 'Plan campaigns, follow artwork, and see what’s ready to publish.',
    designer: 'Design studio', desk: 'Campaign board', tools: 'Campaign tools',
    importHistory: 'Import 2026 history', harvest: 'Harvest press kits',
    month: 'Month', today: 'Today', previous: 'Previous month', next: 'Next month', posts: 'Posts', clear: 'Clear filters',
    monthHint: 'Try a different month or switch to List.', assigned: 'Posts assigned to you will appear here.',
    filters: 'Filters', all: 'All', unknown: 'Untitled event', unassigned: 'Unassigned', date: 'Date', event: 'Event', brand: 'Brand',
    status: 'Status', designerFilter: 'Designer', type: 'Post type', kind: 'Format', medium: 'Medium', overdueOnly: 'Overdue only',
    sort: 'Sort by', asc: 'Ascending', desc: 'Descending', post: 'Post', prevPage: 'Previous page', nextPage: 'Next page',
    close: 'Close tools', toolsHint: 'Update the historical calendar or collect artist links.',
    warnings: 'Same-day artist posts', warningHint: 'These artists are scheduled on multiple event calendars on the same day.',
    viewList: 'View in list',
    campaign: 'Campaign posts', campaignSearch: 'Search campaign posts', nextPost: 'Next scheduled', ready: 'Approved', campaignMonth: 'Campaign month',
    campaignEmpty: 'No campaign posts yet.', campaignHint: 'Generate a plan or add your first post.', campaignManual: 'Add your first post to start the campaign.',
  },
  pt: {
    title: 'Redes sociais', calendar: 'Calendário', list: 'Lista', search: 'Procurar artista, evento, estado, designer',
    empty: 'Nenhum post corresponde a esta vista.', noMonth: 'Não há posts agendados este mês.', noPosts: 'Ainda não há posts no teu painel.',
    overdue: 'Em atraso', generateHint: 'Abre o separador Social do evento para gerar um plano.',
    subtitle: 'Planeia campanhas, acompanha a arte e vê o que está pronto para publicar.',
    designer: 'Estúdio de design', desk: 'Painel de campanhas', tools: 'Ferramentas de campanha',
    importHistory: 'Importar histórico 2026', harvest: 'Recolher press kits',
    month: 'Mês', today: 'Hoje', previous: 'Mês anterior', next: 'Próximo mês', posts: 'Posts', clear: 'Limpar filtros',
    monthHint: 'Experimenta outro mês ou muda para a lista.', assigned: 'Os posts que te forem atribuídos aparecem aqui.',
    filters: 'Filtros', all: 'Todos', unknown: 'Evento sem título', unassigned: 'Sem designer', date: 'Data', event: 'Evento', brand: 'Marca',
    status: 'Estado', designerFilter: 'Designer', type: 'Tipo de post', kind: 'Formato', medium: 'Meio', overdueOnly: 'Só em atraso',
    sort: 'Ordenar por', asc: 'Crescente', desc: 'Decrescente', post: 'Post', prevPage: 'Página anterior', nextPage: 'Página seguinte',
    close: 'Fechar ferramentas', toolsHint: 'Atualiza o calendário histórico ou recolhe links de artistas.',
    warnings: 'Posts de artistas no mesmo dia', warningHint: 'Estes artistas estão agendados no mesmo dia em vários calendários de eventos.',
    viewList: 'Ver na lista',
    campaign: 'Posts da campanha', campaignSearch: 'Procurar posts da campanha', nextPost: 'Próximo post', ready: 'Aprovados', campaignMonth: 'Mês da campanha',
    campaignEmpty: 'Ainda não há posts na campanha.', campaignHint: 'Gera um plano ou adiciona o primeiro post.', campaignManual: 'Adiciona o primeiro post para começar a campanha.',
  },
} as const;

const modes = [{ id: 'calendar', icon: CalendarDays }, { id: 'list', icon: List }] as const;
const validMonth = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const pageSize = 30;
const sortFields = ['date', 'event', 'status', 'designer'] as const;
const filterFields = ['event', 'brand', 'status', 'designer', 'type', 'kind', 'medium'] as const;
const campaignFilters = ['status', 'designer', 'type', 'kind', 'medium'] as const;
const campaignSorts = ['date', 'status', 'designer'] as const;

export function SocialWorkspace({ posts, admin, eventTitles, campaignDate, canGenerate, actions }: {
  posts: SocialPost[]; admin: boolean; eventTitles: EventTitles; campaignDate?: string; canGenerate?: boolean; actions?: ReactNode;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const [mode, setMode] = useState<'calendar' | 'list'>('calendar');
  const [filters, setFilters] = useState<PostFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const [sort, setSort] = useState<PostSort>('date');
  const [descending, setDescending] = useState(false);
  const [listPage, setListPage] = useState(0);
  const today = new Date().toISOString().slice(0, 10);
  const campaign = campaignDate !== undefined;
  const campaignHint = admin ? (canGenerate ? text.campaignHint : text.campaignManual) : text.campaignEmpty;
  const focus = useMemo(() => campaignFocus(posts, today, campaignDate ?? today), [campaignDate, posts, today]);
  const defaultMonth = campaign && validMonth.test(focus.month) ? focus.month : today.slice(0, 7);
  const [chosenMonth, setMonth] = useState<string>();
  const month = chosenMonth ?? defaultMonth;
  const [monthInput, setMonthInput] = useState<string>();
  const locale = language === 'pt' ? 'pt-PT' : 'en-GB';
  const monthDate = new Date(`${month}-01T00:00:00Z`);
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(monthDate);
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }), [locale]);
  const labels = { date: text.date, event: text.event, brand: text.brand, status: text.status, designer: text.designerFilter, type: text.type, kind: text.kind, medium: text.medium };
  const title = (id: string) => eventTitle(id, eventTitles, text.unknown);
  const options = useMemo(() => {
    function values<T extends string>(items: readonly T[], label: (value: T) => string) {
      return [...new Set(items)].map((value) => ({ value, label: label(value) })).sort((a, b) => collator.compare(a.label, b.label));
    }
    return {
      event: values(posts.map((post) => post.partyId), (id) => eventTitle(id, eventTitles, text.unknown)),
      brand: values(posts.map((post) => post.brand).filter(Boolean), (brand) => brand),
      status: values(posts.map(displayPostStatus), (status) => postStatusLabel(status, language)),
      designer: values(posts.map((post) => post.designer || unassignedDesignerFilter), (name) => name === unassignedDesignerFilter ? text.unassigned : name),
      type: values(posts.map((post) => post.type), (type) => postTypeLabel(type, language)),
      kind: values(posts.map((post) => post.kind), (kind) => postKindLabel(kind, language)),
      medium: values(posts.map((post) => post.medium), (medium) => postMediumLabel(medium, language)),
    };
  }, [posts, collator, eventTitles, text, language]);
  const filtered = useMemo(() => filterSocialPosts(posts, filters, eventTitles, today, (post) =>
    [postStatusLabel(displayPostStatus(post), language), postTypeLabel(post.type, language), postFormatLabel(post, language), eventTitle(post.partyId, eventTitles, text.unknown)],
  ), [posts, filters, eventTitles, today, language, text]);
  const monthPosts = filtered.filter((post) => post.scheduledOn.startsWith(`${month}-`)).sort(compareSchedule);
  const visible = mode === 'calendar' ? monthPosts : filtered;
  const overdue = visible.filter((post) => isPostOverdue(post, today)).length;
  const fields = campaign ? campaignFilters : filterFields;
  const sorts = campaign ? campaignSorts : sortFields;
  const filterCount = fields.filter((field) => filters[field]).length + Number(!!filters.overdue);
  const hasFilters = filterCount > 0 || !!filters.query?.trim();
  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const page = Math.min(listPage, lastPage);
  const listPosts = mode === 'list' ? sortSocialPosts(filtered, sort, descending, eventTitles, collator.compare,
    (status) => postStatusLabel(status, language), text.unknown).slice(page * pageSize, (page + 1) * pageSize) : [];
  const allWarnings = useMemo(() => admin && !campaign ? sameDayArtistWarnings(posts) : [], [admin, campaign, posts]);
  const warnings = allWarnings.filter((warning) => visible.some((post) =>
    post.type === 'artist' && post.status !== 'skipped' && post.scheduledOn === warning.date &&
    post.artistName === warning.artistName && warning.partyIds.includes(post.partyId),
  ));
  const byDay = new Map<string, SocialPost[]>();
  for (const post of monthPosts) {
    const items = byDay.get(post.scheduledOn) ?? [];
    items.push(post);
    byDay.set(post.scheduledOn, items);
  }
  const firstWeekday = (monthDate.getUTCDay() + 6) % 7;
  const monthEnd = new Date(monthDate);
  monthEnd.setUTCMonth(monthDate.getUTCMonth() + 1, 0);
  const days = monthEnd.getUTCDate();

  function chooseMonth(value: string) {
    setMonthInput(value);
    if (validMonth.test(value)) setMonth(value);
  }

  function moveMonth(delta: number) {
    const date = new Date(monthDate);
    date.setUTCMonth(date.getUTCMonth() + delta);
    const next = date.toISOString().slice(0, 7);
    if (validMonth.test(next)) chooseMonth(next);
  }

  function updateFilters(patch: PostFilters) {
    setFilters((current) => ({ ...current, ...patch }));
    setListPage(0);
  }

  function clearFilters() {
    setFilters({});
    setListPage(0);
  }

  function closeTools() {
    setToolsOpen(false);
    toolsButton.current?.focus();
  }

  function movePage(next: number) {
    setListPage(next);
    resultsHeading.current?.focus();
  }

  return (
    <div className={campaign ? 'min-w-0 space-y-4' : 'mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-7 sm:py-8'}>
      {campaign ? (
        <header className={`${socialPanel} !p-4`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-ozora-cream">{text.campaign}</h2>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold tabular-nums text-ozora-cream/75">
              <span>{posts.length} {text.posts.toLowerCase()}</span>
              <span className="text-ozora-turquoise">{posts.filter((post) => displayPostStatus(post) === 'approved').length} {text.ready.toLowerCase()}</span>
              <span className="text-ozora-coral">{posts.filter((post) => isPostOverdue(post, today)).length} {text.overdue.toLowerCase()}</span>
            </p>
          </div>
          {focus.next ? <p className="mt-2 text-sm text-ozora-cream/75">{text.nextPost}: <a className={`rounded font-semibold text-ozora-cream underline decoration-white/35 underline-offset-2 hover:text-ozora-turquoise ${socialFocus}`} href={`/social/${focus.next.id}`}>{focus.next.name}</a> · <time dateTime={focus.next.scheduledOn}>{dayFormat.format(new Date(`${focus.next.scheduledOn}T00:00:00Z`))}</time> · {focus.next.hour}</p> : null}
          {actions ? <div className="mt-3">{actions}</div> : null}
        </header>
      ) : <header className={socialHero}>
        <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise"><CalendarDays size={16} aria-hidden="true" />{admin ? text.desk : text.designer}</p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-ozora-cream sm:text-5xl">{text.title}</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-ozora-cream/75 sm:text-base">{text.subtitle}</p>
      </header>}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-ozora-navy p-1 sm:flex" role="group" aria-label={campaign ? text.campaign : text.desk}>
          {modes.map(({ id, icon: Icon }) => (
            <button type="button" key={id} onClick={() => setMode(id)} aria-pressed={mode === id} className={`${socialAction} ${mode === id ? 'border-transparent bg-ozora-yellow text-ozora-ink' : 'border-transparent text-ozora-cream/80 hover:bg-white/10'}`}>
              <Icon size={16} aria-hidden="true" />{text[id]}
            </button>
          ))}
        </div>
        <div className="relative order-first w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
          <Search size={17} className="pointer-events-none absolute left-3 top-3.5 text-ozora-cream/60" aria-hidden="true" />
          <input type="search" aria-label={campaign ? text.campaignSearch : text.search} value={filters.query ?? ''} onChange={(event) => updateFilters({ query: event.target.value })} placeholder={campaign ? text.campaignSearch : text.search} className={`${socialField} pl-10`} />
        </div>
        <button type="button" aria-expanded={filtersOpen} aria-controls="social-filters" onClick={() => setFiltersOpen(!filtersOpen)} className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
          <SlidersHorizontal size={16} aria-hidden="true" />{text.filters}{filterCount ? <span className="rounded-md bg-ozora-turquoise/15 px-1.5 text-ozora-turquoise">{filterCount}</span> : null}
        </button>
        {admin && !campaign ? (
          <button type="button" ref={toolsButton} aria-expanded={toolsOpen} aria-controls="social-tools" onClick={() => setToolsOpen(!toolsOpen)} className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}><Settings2 size={16} aria-hidden="true" />{text.tools}</button>
        ) : null}
      </div>
      <section id="social-filters" aria-label={text.filters} hidden={!filtersOpen} className={socialPanel}>
        <div className="grid gap-3 min-[400px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-5">
          {fields.map((field) => (
            <label key={field} className="space-y-1.5 text-sm font-semibold text-ozora-cream/85">{labels[field]}
              <SelectField
                ariaLabel={labels[field]}
                value={filters[field] ?? ''}
                onChange={(value) => updateFilters({ [field]: value })}
                options={[{ value: '', label: text.all }, ...options[field]]}
              />
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ozora-cream"><input type="checkbox" checked={!!filters.overdue} onChange={(event) => updateFilters({ overdue: event.target.checked })} className="size-4 accent-ozora-coral" />{text.overdueOnly}</label>
          {hasFilters ? <button type="button" onClick={clearFilters} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.clear}</button> : null}
        </div>
      </section>
      {admin && !campaign ? (
        <section id="social-tools" aria-labelledby="social-tools-title" hidden={!toolsOpen} className={socialPanel} onKeyDown={(event) => { if (event.key === 'Escape') closeTools(); }}>
          <div className="flex items-start justify-between gap-3">
            <div><h2 id="social-tools-title" className="font-display text-xl font-bold text-ozora-cream">{text.tools}</h2><p className="mt-1 text-sm text-ozora-cream/70">{text.toolsHint}</p></div>
            <button type="button" aria-label={text.close} onClick={closeTools} className={`${socialAction} border-white/15 text-ozora-cream hover:bg-white/10`}><X size={16} aria-hidden="true" /></button>
          </div>
          <div className="mt-4 grid gap-2 sm:flex">
            <form action={socialFormAction}><input type="hidden" name="intent" value="import-history" /><input type="hidden" name="returnTo" value="/social" /><SocialSubmit className="w-full">{text.importHistory}</SocialSubmit></form>
            <form action={socialFormAction}><input type="hidden" name="intent" value="harvest" /><input type="hidden" name="returnTo" value="/social" /><SocialSubmit className="w-full">{text.harvest}</SocialSubmit></form>
          </div>
        </section>
      ) : null}
      <section aria-label={text[mode]} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 ref={resultsHeading} tabIndex={-1} className="scroll-mt-24 font-display text-2xl font-bold text-ozora-cream first-letter:uppercase">{mode === 'calendar' ? monthLabel : text.list}</h2>
            <p className="mt-1 flex flex-wrap gap-2 text-xs font-bold text-ozora-cream/70" role="status">
              <span>{text.posts}: {visible.length}</span>
              {overdue ? <span className="text-ozora-coral">· {text.overdue}: {overdue}</span> : null}
            </p>
          </div>
          {mode === 'calendar' ? (
            <div className="flex max-w-full flex-wrap items-center gap-1">
              <button type="button" aria-label={text.previous} onClick={() => moveMonth(-1)} className={`${socialAction} border-white/15 text-ozora-cream hover:bg-white/10`}><ChevronLeft size={17} aria-hidden="true" /></button>
              <input type="month" aria-label={text.month} value={monthInput ?? month} onBlur={() => setMonthInput(undefined)} onChange={(event) => chooseMonth(event.target.value)} className={`${socialField} !w-auto max-w-full [color-scheme:dark]`} />
              <button type="button" aria-label={text.next} onClick={() => moveMonth(1)} className={`${socialAction} border-white/15 text-ozora-cream hover:bg-white/10`}><ChevronRight size={17} aria-hidden="true" /></button>
              <button type="button" onClick={() => chooseMonth(today.slice(0, 7))} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.today}</button>
              {campaign && month !== defaultMonth ? <button type="button" onClick={() => chooseMonth(defaultMonth)} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.campaignMonth}</button> : null}
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <label className="space-y-1 text-xs font-bold text-ozora-cream/75">{text.sort}
                <SelectField
                  ariaLabel={text.sort}
                  value={sort}
                  onChange={(value) => {
                    const next = sorts.find((field) => field === value);
                    if (next) { setSort(next); setListPage(0); }
                  }}
                  options={sorts.map((field) => ({ value: field, label: labels[field] }))}
                />
              </label>
              <button type="button" aria-label={descending ? text.desc : text.asc} title={descending ? text.desc : text.asc} onClick={() => { setDescending(!descending); setListPage(0); }} className={`${socialAction} border-white/15 text-ozora-cream hover:bg-white/10`}>{descending ? <ArrowDown size={16} aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}</button>
            </div>
          )}
        </div>
        {warnings.length ? (
          <aside className="rounded-2xl border border-ozora-yellow/25 bg-ozora-yellow/5 p-4">
            <h3 className="flex items-center gap-2 font-bold text-ozora-yellow"><AlertTriangle size={17} aria-hidden="true" />{text.warnings}</h3>
            <p className="mt-1 text-sm text-ozora-cream/75">{text.warningHint}</p>
            <ul className="mt-2 space-y-1 text-sm text-ozora-cream">
              {warnings.map(({ date, artistName, partyIds }) => <li key={`${date}:${artistName}`}><time dateTime={date}>{dayFormat.format(new Date(`${date}T00:00:00Z`))}</time> · <strong>{artistName}</strong> · {partyIds.map(title).join(' / ')}</li>)}
            </ul>
          </aside>
        ) : null}
        {campaignDate !== undefined && mode === 'calendar' ? (
          <>
            <CampaignMonth month={month} byDay={byDay} days={days} firstWeekday={firstWeekday} today={today} eventDate={campaignDate.slice(0, 10)} dayFormat={dayFormat} weekdayFormat={weekdayFormat} />
            {visible.length === 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-sm text-ozora-cream/75">
                <p>{!posts.length ? campaignHint : hasFilters && !filtered.length ? text.empty : text.noMonth}</p>
                {filtered.length > 0 ? <button type="button" onClick={() => setMode('list')} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.viewList}</button> : null}
                {hasFilters ? <button type="button" onClick={clearFilters} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.clear}</button> : null}
              </div>
            ) : null}
          </>
        ) : visible.length === 0 ? (
          <SocialEmpty title={!posts.length ? (campaign ? text.campaignEmpty : text.noPosts) : hasFilters ? text.empty : text.noMonth}>
            {!posts.length ? (campaign ? (admin ? campaignHint : null) : admin ? text.generateHint : text.assigned) : (
              <>
                {!hasFilters ? <p>{text.monthHint}</p> : null}
                <div className="flex flex-wrap justify-center gap-2">
                  {mode === 'calendar' && filtered.length ? <button type="button" onClick={() => setMode('list')} className={`${socialAction} border-white/15 text-ozora-turquoise hover:bg-white/10`}>{text.viewList}</button> : null}
                  {hasFilters ? <button type="button" onClick={clearFilters} className={`${socialAction} border-transparent text-ozora-turquoise hover:underline`}>{text.clear}</button> : null}
                </div>
              </>
            )}
          </SocialEmpty>
        ) : mode === 'calendar' ? (
          <>
            <div className="space-y-5 xl:hidden">
              {[...byDay].map(([day, items]) => (
                <section key={day} className="space-y-2">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ozora-cream/75">
                    <time dateTime={day}>{dayFormat.format(new Date(`${day}T00:00:00Z`))}</time>
                    {day === today ? <span className="rounded-md bg-ozora-yellow/15 px-2 py-1 text-ozora-yellow">{text.today}</span> : null}
                  </h3>
                  <ul className="grid gap-2">{items.map((post) => <li key={post.id} className="min-w-0"><SocialPostCard post={post} today={today} event={title(post.partyId)} /></li>)}</ul>
                </section>
              ))}
            </div>
            <div className="hidden grid-cols-7 gap-2 xl:grid">
              {Array.from({ length: 7 }, (_, index) => <p key={`weekday-${index}`} className="px-2 py-1 text-xs font-bold uppercase tracking-wider text-ozora-cream/65">{weekdayFormat.format(new Date(Date.UTC(2026, 0, index + 5)))}</p>)}
              {Array.from({ length: firstWeekday }, (_, index) => <div key={`pad-${index}`} aria-hidden="true" />)}
              {Array.from({ length: days }, (_, index) => {
                const day = `${month}-${String(index + 1).padStart(2, '0')}`;
                const items = byDay.get(day) ?? [];
                return (
                  <div key={day} className={`min-h-20 min-w-0 rounded-2xl border p-1.5 ${day === today ? 'border-ozora-yellow/50 bg-ozora-yellow/5' : 'border-white/10 bg-ozora-navy/45'}`}>
                    <time dateTime={day} aria-label={dayFormat.format(new Date(`${day}T00:00:00Z`))} aria-current={day === today ? 'date' : undefined} className={`mb-1 inline-grid size-6 place-items-center rounded-lg text-xs font-bold ${day === today ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/70'}`}>{index + 1}</time>
                    {items.length > 0 ? <ul className="space-y-1.5">{items.map((post) => <li key={post.id}><SocialPostCard post={post} today={today} event={title(post.partyId)} compact /></li>)}</ul> : null}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <ul className={campaign ? 'divide-y divide-white/10 rounded-xl border border-white/10 lg:hidden' : 'space-y-2 lg:hidden'}>{listPosts.map((post) => <li key={post.id}>{campaign
              ? <CampaignPostLink post={post} today={today} showDate />
              : <SocialPostCard post={post} today={today} event={title(post.partyId)} showDate />}</li>)}</ul>
            <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-ozora-navy/70 lg:block">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="bg-white/5 text-xs font-bold uppercase tracking-wide text-ozora-cream/70">
                  <tr>{([['date', text.date, 'w-[16%]'], ['post', text.post, campaign ? 'w-[48%]' : 'w-[25%]'], ['event', text.event, 'w-[23%]'], ['status', text.status, 'w-[22%]'], ['designer', text.designerFilter, 'w-[14%]']] as const).filter(([field]) => !campaign || field !== 'event').map(([field, label, width]) =>
                    <th key={field} scope="col" aria-sort={sort === field ? (descending ? 'descending' : 'ascending') : undefined} className={`${width} px-3 py-2`}>{label}</th>,
                  )}</tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-ozora-cream/80">
                  {listPosts.map((post) => (
                    <tr key={post.id} className={`motion-safe:transition-colors hover:bg-white/5 focus-within:bg-white/5 [&>td]:break-words [&>td]:px-3 ${campaign ? '[&>td]:py-2' : 'align-top [&>td]:py-3'}`}>
                      <td className="tabular-nums"><time dateTime={post.scheduledOn}>{post.scheduledOn}</time><span className="block text-xs">{post.hour}</span></td>
                      <td><a href={`/social/${post.id}`} className={`rounded font-bold text-ozora-cream hover:text-ozora-turquoise ${socialFocus}`}>{post.name}</a><span className="block text-xs">{postFormatLabel(post, language)} · {postTypeLabel(post.type, language)}</span></td>
                      {!campaign ? <td>{title(post.partyId)}<span className="block text-xs">{post.brand}</span></td> : null}
                      <td><SocialStatus post={post} today={today} /></td>
                      <td>{post.designer || text.unassigned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {lastPage > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-ozora-navy/70 p-2 text-sm text-ozora-cream">
                <span className="px-2 tabular-nums" role="status">{page * pageSize + 1}–{Math.min((page + 1) * pageSize, visible.length)} / {visible.length}</span>
                <div className="flex gap-2">
                  <button type="button" aria-label={text.prevPage} disabled={page === 0} onClick={() => movePage(page - 1)} className={`${socialAction} border-white/15 hover:bg-white/10`}><ChevronLeft size={17} aria-hidden="true" /></button>
                  <button type="button" aria-label={text.nextPage} disabled={page === lastPage} onClick={() => movePage(page + 1)} className={`${socialAction} border-white/15 hover:bg-white/10`}><ChevronRight size={17} aria-hidden="true" /></button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
