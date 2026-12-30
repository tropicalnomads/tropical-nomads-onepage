'use client';

import { AlertTriangle, ArrowDown, ArrowUp, CalendarDays, ChevronLeft, ChevronRight, List, Plus, Search, Settings2, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { generalSocialPartyId, isPostOverdue, sameDayArtistWarnings, type SocialPost } from 'tropical-nomads-shared';
import { SelectField } from '@web/components/ui/Select';
import { useLanguage } from '@web/i18n/provider';
import { campaignFocus, compareSchedule, displayPostStatus, eventTitle, filterSocialPeriod, filterSocialPosts, groupSocialDays, offsetSocialDay, socialCalendarDate, socialEventChoices, socialMonthWeeks, socialWeekDays, sortSocialPosts, tbtPlaceholdersForThursdays, unassignedDesignerFilter, weeklyTbtPlaceholders, type EventTitles, type PostFilters, type PostSort } from '../social-board';
import { CampaignMonth } from './CampaignMonth';
import { NewSocialPost, type NewSocialEvent } from './NewSocialPost';
import { CalendarDropDay, CalendarMovePost, SocialCalendarMove } from './SocialCalendarMove';
import { SocialCalendarWeek } from './SocialCalendarWeek';
import { PostFormat, postFormatLabel, PostKindIcon, postKindLabel, postStatusLabel, PostCategoryIcon, postTypeLabel, SocialEmpty, SocialForm, SocialFormNotice, SocialPostCard, SocialPostLink, SocialStatus, SocialSubmit, socialAction, socialField, socialFocus, socialHero, socialPanel } from './SocialUI';
import { SocialCalendarLink } from './SocialCalendarLink';
import { SocialPostMenu } from './SocialPostMenu';

const copy = {
  en: {
    title: 'Social Media', calendar: 'Calendar', list: 'List', search: 'Search artist, event, status, designer',
    empty: 'No posts match this view.', noMonth: 'No posts scheduled this month.', noPosts: 'There are no posts on your board yet.',
    overdue: 'Overdue', generateHint: 'Open an event’s Social tab to generate a plan.',
    subtitle: 'Plan campaigns, follow artwork, and see what’s ready to publish.',
    designer: 'Design studio', desk: 'Campaign board', tools: 'Campaign tools', shortTools: 'Tools', shortSearch: 'Search posts',
    importHistory: 'Import 2026 history', harvest: 'Harvest press kits',
    importing: 'Importing…', harvesting: 'Collecting…',
    month: 'Month', today: 'Today', previous: 'Previous month', next: 'Next month', posts: 'Posts', clear: 'Clear filters',
    calendarView: 'Calendar view', previousWeek: 'Previous week', nextWeek: 'Next week', campaignWeek: 'Campaign week',
    year: 'Year', allYears: 'All years', allMonths: 'All months', week: 'Week', allWeeks: 'All weeks', allEvents: 'All events',
    upcomingEvents: 'Upcoming', pastEvents: 'Past',
    newPost: 'New post', addTbt: 'Add TBT', general: 'General',
    noPeriod: 'No posts in this period.', periodHint: 'Choose another month or week, or widen the date range.',
    monthHint: 'Try a different month or switch to List.', assigned: 'Posts assigned to you will appear here.',
    filters: 'Filters', all: 'All', unknown: 'Untitled event', unassigned: 'Unassigned', date: 'Date', event: 'Event',
    status: 'Status', designerFilter: 'Designer', type: 'Post type', kind: 'Format', overdueOnly: 'Overdue only',
    sort: 'Sort by', asc: 'Ascending', desc: 'Descending', post: 'Post', prevPage: 'Previous page', nextPage: 'Next page',
    close: 'Close tools', toolsHint: 'Update the historical calendar or collect artist links.',
    warnings: 'Same-day artist posts', warningHint: 'These artists are scheduled on multiple event calendars on the same day.',
    viewList: 'View in list', invalidDate: 'Invalid date', invalidDates: 'Some posts have invalid dates. Open the list to find them and correct their dates.',
    campaign: 'Campaign posts', campaignSearch: 'Search campaign posts', nextPost: 'Next scheduled', ready: 'Approved', campaignMonth: 'Campaign month',
    campaignEmpty: 'No campaign posts yet.', campaignHint: 'Generate a plan or add your first post.', campaignManual: 'Add your first post to start the campaign.',
  },
  pt: {
    title: 'Redes sociais', calendar: 'Calendário', list: 'Lista', search: 'Procurar artista, evento, estado, designer',
    empty: 'Nenhum post corresponde a esta vista.', noMonth: 'Não há posts agendados este mês.', noPosts: 'Ainda não há posts no teu painel.',
    overdue: 'Em atraso', generateHint: 'Abre o separador Social do evento para gerar um plano.',
    subtitle: 'Planeia campanhas, acompanha a arte e vê o que está pronto para publicar.',
    designer: 'Estúdio de design', desk: 'Painel de campanhas', tools: 'Ferramentas de campanha', shortTools: 'Ferramentas', shortSearch: 'Pesquisar',
    importHistory: 'Importar histórico 2026', harvest: 'Recolher press kits',
    importing: 'A importar…', harvesting: 'A recolher…',
    month: 'Mês', today: 'Hoje', previous: 'Mês anterior', next: 'Próximo mês', posts: 'Posts', clear: 'Limpar filtros',
    calendarView: 'Vista do calendário', previousWeek: 'Semana anterior', nextWeek: 'Próxima semana', campaignWeek: 'Semana da campanha',
    year: 'Ano', allYears: 'Todos os anos', allMonths: 'Todos os meses', week: 'Semana', allWeeks: 'Todas as semanas', allEvents: 'Todos os eventos',
    upcomingEvents: 'Próximos', pastEvents: 'Passados',
    newPost: 'Novo post', addTbt: 'Adicionar TBT', general: 'Geral',
    noPeriod: 'Não há posts neste período.', periodHint: 'Escolhe outro mês ou semana, ou alarga o intervalo.',
    monthHint: 'Experimenta outro mês ou muda para a lista.', assigned: 'Os posts que te forem atribuídos aparecem aqui.',
    filters: 'Filtros', all: 'Todos', unknown: 'Evento sem título', unassigned: 'Sem designer', date: 'Data', event: 'Evento',
    status: 'Estado', designerFilter: 'Designer', type: 'Tipo de post', kind: 'Formato', overdueOnly: 'Só em atraso',
    sort: 'Ordenar por', asc: 'Crescente', desc: 'Decrescente', post: 'Post', prevPage: 'Página anterior', nextPage: 'Página seguinte',
    close: 'Fechar ferramentas', toolsHint: 'Atualiza o calendário histórico ou recolhe links de artistas.',
    warnings: 'Posts de artistas no mesmo dia', warningHint: 'Estes artistas estão agendados no mesmo dia em vários calendários de eventos.',
    viewList: 'Ver na lista', invalidDate: 'Data inválida', invalidDates: 'Alguns posts têm datas inválidas. Abre a lista para encontrá-los e corrigir as datas.',
    campaign: 'Posts da campanha', campaignSearch: 'Procurar posts da campanha', nextPost: 'Próximo post', ready: 'Aprovados', campaignMonth: 'Mês da campanha',
    campaignEmpty: 'Ainda não há posts na campanha.', campaignHint: 'Gera um plano ou adiciona o primeiro post.', campaignManual: 'Adiciona o primeiro post para começar a campanha.',
  },
} as const;

const modes = [{ id: 'calendar', icon: CalendarDays }, { id: 'list', icon: List }] as const;
const validMonth = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const pageSize = 20;
const sortFields = ['date', 'event', 'status', 'designer'] as const;
const filterFields = ['event', 'status', 'designer', 'type', 'kind'] as const;
const campaignFilters = ['status', 'designer', 'type', 'kind'] as const;
const campaignSorts = ['date', 'status', 'designer'] as const;

export function SocialWorkspace({ posts, admin, eventTitles, eventDates, campaignDate, createEvents = [], canGenerate, actions, calendarUrl }: {
  posts: SocialPost[]; admin: boolean; eventTitles: EventTitles; eventDates?: EventTitles; campaignDate?: string; createEvents?: readonly NewSocialEvent[]; canGenerate?: boolean; actions?: ReactNode; calendarUrl?: string;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const [mode, setMode] = useState<'calendar' | 'list'>('calendar');
  const [calendarView, setCalendarView] = useState<'month' | 'week'>('month');
  const [calendarAnchor, setCalendarAnchor] = useState<string>();
  const [selectedFilters, setFilters] = useState<PostFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsButton = useRef<HTMLButtonElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const [sort, setSort] = useState<PostSort>('date');
  const [descending, setDescending] = useState(false);
  const [listPage, setListPage] = useState(0);
  const [newPost, setNewPost] = useState<{ date: string; tbt: boolean }>();
  const newPostTrigger = useRef<HTMLButtonElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  const campaign = campaignDate !== undefined;
  const campaignHint = admin ? (canGenerate ? text.campaignHint : text.campaignManual) : text.campaignEmpty;
  const focus = useMemo(() => campaignFocus(posts, today, campaignDate ?? today), [campaignDate, posts, today]);
  const defaultMonth = campaign && validMonth.test(focus.month) ? focus.month : today.slice(0, 7);
  const [chosenMonth, setMonth] = useState<string>();
  const month = chosenMonth ?? defaultMonth;
  const datedPosts = useMemo(() => posts.filter(({ scheduledOn }) => socialCalendarDate(scheduledOn)), [posts]);
  const [listScope, setListScope] = useState<'month' | 'year' | 'all'>('month');
  const [weekStart, setWeekStart] = useState('');
  const [monthInput, setMonthInput] = useState<string>();
  const locale = language === 'pt' ? 'pt-PT' : 'en-GB';
  const monthDate = new Date(`${month}-01T00:00:00Z`);
  const year = month.slice(0, 4);
  const isList = mode === 'list';
  const isWeek = !isList && calendarView === 'week';
  const dashboardCalendar = !campaign && !isList;
  const campaignAnchor = focus.next?.scheduledOn ?? campaignDate?.slice(0, 10);
  const firstInMonth = datedPosts.reduce<string | undefined>((first, post) => post.scheduledOn.startsWith(`${month}-`) &&
    (!first || post.scheduledOn < first) ? post.scheduledOn : first, undefined);
  const anchor = calendarAnchor ?? (campaignAnchor?.startsWith(`${month}-`) ? campaignAnchor : today.startsWith(`${month}-`) ? today : firstInMonth ?? `${month}-01`);
  const weekDays = socialWeekDays(anchor);
  const calendarWeek = { start: weekDays[0]!, end: weekDays[6]! };
  const crossYearWeek = isWeek && calendarWeek.start.slice(0, 4) !== calendarWeek.end.slice(0, 4);
  const filterYear = (isList && listScope === 'all') || crossYearWeek ? '' : year;
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(monthDate);
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  const shortDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const listDayFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }), [locale]);
  const labels = { date: text.date, event: text.event, status: text.status, designer: text.designerFilter, type: text.type, kind: text.kind };
  const title = (id: string) => id === generalSocialPartyId ? text.general : eventTitle(id, eventTitles, text.unknown);
  const options = useMemo(() => {
    const scoped = crossYearWeek
      ? posts.filter((post) => post.scheduledOn.startsWith(calendarWeek.start.slice(0, 4)) || post.scheduledOn.startsWith(calendarWeek.end.slice(0, 4)))
      : filterSocialPeriod(posts, filterYear);
    const eventDateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    function values<T extends string>(items: readonly T[], label: (value: T) => string) {
      return [...new Set(items)].map((value) => ({ value, label: label(value) })).sort((a, b) => collator.compare(a.label, b.label));
    }
    return {
      event: socialEventChoices(scoped, eventDates ?? {}, filterYear, today).map(({ id, date, upcoming }) => {
        const parsed = date ? socialCalendarDate(date) : undefined;
        return {
          value: id, label: id === generalSocialPartyId ? text.general : eventTitle(id, eventTitles, text.unknown),
          ...(parsed ? { group: upcoming ? text.upcomingEvents : text.pastEvents, description: eventDateFormat.format(parsed) } : {}),
        };
      }),
      status: values(scoped.map(displayPostStatus), (status) => postStatusLabel(status, language)),
      designer: values(scoped.map((post) => post.designer || unassignedDesignerFilter), (name) => name === unassignedDesignerFilter ? text.unassigned : name),
      type: values(scoped.map((post) => post.type), (type) => postTypeLabel(type, language)).map((option) => ({ ...option, icon: <PostCategoryIcon type={option.value} /> })),
      kind: values(scoped.map((post) => post.kind), (kind) => postKindLabel(kind, language)).map((option) => ({ ...option, icon: <PostKindIcon kind={option.value} /> })),
    };
  }, [posts, filterYear, crossYearWeek, calendarWeek.start, calendarWeek.end, collator, eventDates, eventTitles, text, language, locale, today]);
  const filters = useMemo(() => {
    const active = { ...selectedFilters };
    for (const field of filterFields) {
      if (active[field] && !options[field].some(({ value }) => value === active[field])) delete active[field];
    }
    return active;
  }, [selectedFilters, options]);
  const filtered = useMemo(() => filterSocialPosts(posts, filters, eventTitles, today, (post) =>
    [postStatusLabel(displayPostStatus(post), language), postTypeLabel(post.type, language), postFormatLabel(post, language), eventTitle(post.partyId, eventTitles, text.unknown)],
  ), [posts, filters, eventTitles, today, language, text]);
  const datedFiltered = useMemo(() => filtered.filter(({ scheduledOn }) => socialCalendarDate(scheduledOn)), [filtered]);
  const monthPosts = filterSocialPeriod(datedFiltered, month).sort(compareSchedule);
  const firstWeekday = (monthDate.getUTCDay() + 6) % 7;
  const monthEnd = new Date(monthDate);
  monthEnd.setUTCMonth(monthDate.getUTCMonth() + 1, 0);
  const days = monthEnd.getUTCDate();
  const weeks = socialMonthWeeks(month, days, firstWeekday);
  const week = listScope === 'month' ? weeks.find(({ start }) => start === weekStart) : undefined;
  const visible = isList ? filterSocialPeriod(filtered, listScope === 'month' ? month : listScope === 'year' ? year : '', week)
    : isWeek ? filterSocialPeriod(datedFiltered, '', calendarWeek).sort(compareSchedule) : monthPosts;
  const years = [...new Set([year, today.slice(0, 4), ...datedPosts.map((post) => post.scheduledOn.slice(0, 4))])]
    .sort((a, b) => b.localeCompare(a)).map((value) => ({ value, label: value }));
  const overdue = visible.filter((post) => isPostOverdue(post, today)).length;
  const fields = campaign ? campaignFilters : filterFields;
  const sorts = campaign ? campaignSorts : sortFields;
  const filterCount = fields.filter((field) => filters[field]).length + Number(!!filters.overdue);
  const hasFilters = filterCount > 0 || !!filters.query?.trim();
  const lastPage = Math.max(0, Math.ceil(visible.length / pageSize) - 1);
  const page = Math.min(listPage, lastPage);
  const listPosts = isList ? sortSocialPosts(visible, sort, descending, eventTitles, collator.compare,
    (status) => postStatusLabel(status, language), text.unknown).slice(page * pageSize, (page + 1) * pageSize) : [];
  const allWarnings = useMemo(() => admin && !campaign ? sameDayArtistWarnings(datedPosts) : [], [admin, campaign, datedPosts]);
  const warnings = allWarnings.filter((warning) => visible.some((post) =>
    post.type === 'artist' && post.status !== 'skipped' && post.scheduledOn === warning.date &&
    post.artistName === warning.artistName && warning.partyIds.includes(post.partyId),
  ));
  const byDay = groupSocialDays(isWeek ? visible : monthPosts);
  const showTemplates = admin && !campaign && !isList && !hasFilters;
  const templates = showTemplates ? (isWeek ? tbtPlaceholdersForThursdays(posts, weekDays.slice(3, 4), today)
    : weeklyTbtPlaceholders(posts, month, days, firstWeekday, today)) : new Set<string>();
  const agendaDays = [...new Set([...byDay.keys(), ...templates])].sort();
  const newPostDate = isWeek ? anchor : week ? (today >= week.start && today <= week.end ? today : week.start)
    : isList && listScope === 'all' ? today : today.startsWith(`${month}-`) ? today : `${month}-01`;

  function tbtButton(day: string) {
    return <button type="button" aria-haspopup="dialog" onClick={(event) => {
      newPostTrigger.current = event.currentTarget;
      setNewPost({ date: day, tbt: true });
    }}
      aria-label={`${text.addTbt} · ${dayFormat.format(new Date(`${day}T00:00:00Z`))}`}
      className={`group flex min-h-11 w-full items-center gap-2 rounded-xl border border-dashed border-ozora-turquoise/35 bg-ozora-turquoise/[0.05] px-2 py-1.5 text-left text-xs font-semibold text-ozora-turquoise hover:border-ozora-turquoise/70 hover:bg-ozora-turquoise/10 ${socialFocus}`}>
      <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-ozora-turquoise/10 group-hover:bg-ozora-turquoise/20"><Plus size={14} aria-hidden="true" /></span>{text.addTbt}
    </button>;
  }

  function chooseMonth(value: string) {
    setMonthInput(value);
    if (validMonth.test(value)) {
      setMonth(value);
      setCalendarAnchor(undefined);
      setWeekStart('');
      setListPage(0);
    }
  }

  function chooseCalendarDay(day: string) {
    const nextMonth = day.slice(0, 7);
    if (!socialCalendarDate(day)) return;
    chooseMonth(nextMonth);
    setCalendarAnchor(day);
  }

  function chooseYear(value: string) {
    if (value) {
      const activeInYear = datedPosts.some((post) => post.scheduledOn.startsWith(`${value}${month.slice(4)}-`));
      const firstInYear = filterSocialPeriod(datedPosts, value).sort(compareSchedule)[0];
      chooseMonth(activeInYear ? `${value}${month.slice(4)}` : firstInYear?.scheduledOn.slice(0, 7) ?? `${value}${month.slice(4)}`);
      if (isList) setListScope('year');
    } else {
      setListScope('all');
      setWeekStart('');
      setListPage(0);
    }
  }

  function showAllInList() {
    setListScope('all');
    setWeekStart('');
    setListPage(0);
    setMode('list');
  }

  function moveMonth(delta: number) {
    const date = new Date(monthDate);
    date.setUTCMonth(date.getUTCMonth() + delta);
    const next = date.toISOString().slice(0, 7);
    if (validMonth.test(next)) chooseMonth(next);
  }

  function updateFilters(patch: PostFilters) {
    setFilters({ ...filters, ...patch });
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

  function newPostButton(className: string) {
    return <button type="button" aria-haspopup="dialog" onClick={(event) => {
      newPostTrigger.current = event.currentTarget;
      setNewPost({ date: newPostDate, tbt: false });
    }} className={`${socialAction} ${className} border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream`}><Plus size={16} className="shrink-0" aria-hidden="true" />{text.newPost}</button>;
  }

  const dateField = campaign ? 'h-11 min-w-0 px-2 text-sm max-sm:w-full max-sm:text-center max-sm:text-base max-sm:[&::-webkit-date-and-time-value]:text-center'
    : 'h-11 w-full min-w-0 px-2 text-base max-sm:text-center max-sm:[&::-webkit-date-and-time-value]:text-center sm:w-auto sm:text-sm';
  const filtersButton = (
    <button type="button" aria-expanded={filtersOpen} aria-controls="social-filters" onClick={() => setFiltersOpen(!filtersOpen)}
      className={`${socialAction} max-sm:gap-1.5 max-sm:px-2 border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
      <SlidersHorizontal size={16} className="shrink-0" aria-hidden="true" />{text.filters}{filterCount ? <span className="rounded-md bg-ozora-turquoise/15 px-1.5 text-ozora-turquoise">{filterCount}</span> : null}
    </button>
  );

  return (
    <div className={campaign ? 'min-w-0 space-y-4 max-md:space-y-3' : 'mx-auto w-full max-w-7xl space-y-3 px-4 py-3 sm:space-y-5 sm:px-7 sm:py-8'}>
      {campaign ? (
        <header className={`${socialPanel} !p-4 max-md:!p-3`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-ozora-cream">{text.campaign}</h2>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold tabular-nums text-ozora-cream/75">
              <span>{posts.length} {text.posts.toLowerCase()}</span>
              <span className="text-ozora-turquoise">{posts.filter((post) => displayPostStatus(post) === 'approved').length} {text.ready.toLowerCase()}</span>
              <span className="text-ozora-coral">{posts.filter((post) => isPostOverdue(post, today)).length} {text.overdue.toLowerCase()}</span>
            </p>
          </div>
          {focus.next ? <p className="mt-2 text-sm text-ozora-cream/75 [overflow-wrap:anywhere]">{text.nextPost}: <SocialPostLink className={`rounded font-semibold text-ozora-cream underline decoration-white/35 underline-offset-2 hover:text-ozora-turquoise ${socialFocus}`} postId={focus.next.id}>{focus.next.name}</SocialPostLink> · <time dateTime={focus.next.scheduledOn}>{dayFormat.format(new Date(`${focus.next.scheduledOn}T00:00:00Z`))}</time> · {focus.next.hour}</p> : null}
          {actions ? <div className="mt-3">{actions}</div> : null}
        </header>
      ) : <header className={`max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:justify-between max-sm:gap-2 max-sm:border-none max-sm:bg-none max-sm:bg-transparent max-sm:p-0 ${socialHero}`}>
        <p className="mb-3 hidden items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ozora-turquoise sm:flex"><CalendarDays size={16} aria-hidden="true" />{admin ? text.desk : text.designer}</p>
        <h1 className="font-display text-2xl font-bold leading-tight tracking-tight text-ozora-cream sm:text-5xl">{text.title}</h1>
        {admin ? newPostButton('sm:hidden') : null}
        <p className="mt-3 hidden max-w-xl text-base leading-relaxed text-ozora-cream/75 sm:block">{text.subtitle}</p>
      </header>}
      <div className={`flex gap-2 sm:gap-3 ${campaign ? 'flex-wrap items-center max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto]' : 'flex-col sm:flex-row sm:flex-wrap sm:items-center'}`}>
        <div className={campaign ? 'contents' : 'flex min-w-0 gap-2 sm:contents'}>
          <div className={`grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-ozora-navy sm:flex ${campaign ? 'min-w-0 p-0.5 sm:p-1' : 'min-w-0 p-0.5 max-sm:flex-1 sm:p-1'}`} role="group" aria-label={campaign ? text.campaign : text.desk}>
            {modes.map(({ id, icon: Icon }) => (
              <button type="button" key={id} onClick={() => setMode(id)} aria-pressed={mode === id} className={`${socialAction} min-w-0 max-sm:gap-1.5 max-sm:px-1.5 max-sm:[overflow-wrap:anywhere] ${mode === id ? 'border-transparent bg-ozora-yellow text-ozora-ink' : 'border-transparent text-ozora-cream/80 hover:bg-white/10'}`}>
                <Icon size={16} className="hidden shrink-0 min-[360px]:block" aria-hidden="true" />{text[id]}
              </button>
            ))}
          </div>
          {!campaign && filtersButton}
        </div>
        <div className={campaign ? 'contents' : 'flex min-w-0 gap-2 sm:contents'}>
          <div className={`relative min-w-0 sm:w-auto sm:flex-1 ${campaign ? 'order-first col-span-full w-full sm:order-none' : 'flex-1'}`}>
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ozora-cream/60" aria-hidden="true" />
            <input type="search" aria-label={campaign ? text.campaignSearch : text.search} value={filters.query ?? ''} onChange={(event) => updateFilters({ query: event.target.value })}
              placeholder={campaign ? text.campaignSearch : text.shortSearch} className={`${socialField} pl-10 ${campaign ? '' : `placeholder:text-ozora-cream/65 ${socialFocus}`}`} />
          </div>
          {admin && !campaign ? (
            <button type="button" ref={toolsButton} aria-expanded={toolsOpen} aria-controls="social-tools" onClick={() => setToolsOpen(!toolsOpen)}
              className={`${socialAction} max-sm:gap-1.5 max-sm:border-transparent max-sm:px-2 max-sm:text-ozora-cream/85 sm:border-white/15 sm:bg-white/5 sm:text-ozora-cream hover:bg-white/10`}>
              <Settings2 size={16} className="shrink-0" aria-hidden="true" /><span className="sm:hidden">{text.shortTools}</span><span className="hidden sm:inline">{text.tools}</span>
            </button>
          ) : null}
        </div>
        {campaign && filtersButton}
        {admin && !campaign ? newPostButton('hidden sm:inline-flex') : null}
      </div>
      {newPost ? <NewSocialPost key={`${newPost.tbt}-${newPost.date}`} date={newPost.date} tbt={newPost.tbt} today={today} events={createEvents}
        eventId={createEvents.some(({ id }) => id === filters.event) ? filters.event : undefined}
        onClose={() => { setNewPost(undefined); newPostTrigger.current?.focus(); }} /> : null}
      <section id="social-filters" aria-label={text.filters} hidden={!filtersOpen} className={socialPanel}>
        <div className="grid gap-3 min-[400px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-5">
          {fields.filter((field) => !isList || field !== 'event').map((field) => (
            <label key={field} className="space-y-1.5 text-sm font-semibold text-ozora-cream/85">{labels[field]}
              <SelectField
                ariaLabel={labels[field]}
                wrapOnMobile={campaign}
                searchable={field === 'event'}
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
            <SocialForm><input type="hidden" name="intent" value="import-history" /><SocialSubmit pendingLabel={text.importing} className="w-full">{text.importHistory}</SocialSubmit><SocialFormNotice /></SocialForm>
            <SocialForm><input type="hidden" name="intent" value="harvest" /><SocialSubmit pendingLabel={text.harvesting} className="w-full">{text.harvest}</SocialSubmit><SocialFormNotice /></SocialForm>
          </div>
          {calendarUrl ? <SocialCalendarLink url={calendarUrl} /> : null}
        </section>
      ) : null}
      <section aria-label={text[mode]} className={campaign ? 'space-y-4' : 'space-y-3 sm:space-y-4'}>
        {isList ? (
          <div className={`${socialPanel} grid gap-3 !p-3 min-[400px]:grid-cols-2 ${campaign ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
            <label className="min-w-0 space-y-1 text-xs font-bold text-ozora-cream/75">{text.year}
              <SelectField ariaLabel={text.year} value={listScope === 'all' ? '' : year} onChange={chooseYear} options={[{ value: '', label: text.allYears }, ...years]} />
            </label>
            <label className="min-w-0 space-y-1 text-xs font-bold text-ozora-cream/75">{text.month}
              <SelectField ariaLabel={text.month} disabled={listScope === 'all'} value={listScope === 'month' ? month : ''} onChange={(value) => {
                setListScope(value ? 'month' : 'year');
                if (value) chooseMonth(value);
                else { setWeekStart(''); setListPage(0); }
              }} options={[{ value: '', label: text.allMonths }, ...Array.from({ length: 12 }, (_, index) => {
                const value = `${year}-${String(index + 1).padStart(2, '0')}`;
                return { value, label: monthName.format(new Date(`${value}-01T00:00:00Z`)) };
              })]} />
            </label>
            <label className="min-w-0 space-y-1 text-xs font-bold text-ozora-cream/75">{text.week}
              <SelectField ariaLabel={text.week} disabled={listScope !== 'month'} value={week?.start ?? ''} onChange={(value) => { setWeekStart(value); setListPage(0); }}
                options={[{ value: '', label: text.allWeeks }, ...weeks.map(({ start, end }) => ({
                  value: start, label: shortDate.formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`)),
                }))]} />
            </label>
            {!campaign ? (
              <label className="min-w-0 space-y-1 text-xs font-bold text-ozora-cream/75">{text.event}
                <SelectField ariaLabel={text.event} searchable value={filters.event ?? ''} onChange={(value) => updateFilters({ event: value })}
                  options={[{ value: '', label: text.allEvents }, ...options.event]} />
              </label>
            ) : null}
          </div>
        ) : null}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-white/10 ${campaign ? 'pb-4' : 'pb-2 sm:pb-4'} ${dashboardCalendar ? 'max-sm:gap-2' : ''}`}>
          <div className={dashboardCalendar ? 'max-sm:contents' : undefined}>
            <h2 ref={resultsHeading} tabIndex={-1} className={`scroll-mt-24 font-display text-2xl font-bold text-ozora-cream first-letter:uppercase ${dashboardCalendar ? isWeek ? 'max-sm:w-full max-sm:text-lg' : 'max-sm:sr-only' : ''}`}>
              {isWeek ? weekDate.formatRange(new Date(`${calendarWeek.start}T00:00:00Z`), new Date(`${calendarWeek.end}T00:00:00Z`))
                : !isList || listScope === 'month' ? monthLabel : listScope === 'year' ? year : text.allYears}
            </h2>
            <p className={`flex flex-wrap gap-2 text-xs font-bold text-ozora-cream/70 ${dashboardCalendar ? 'max-sm:order-last sm:mt-1' : 'mt-1'}`} role="status">
              <span>{text.posts}: {visible.length}</span>
              {overdue ? <span className="text-ozora-coral">· {text.overdue}: {overdue}</span> : null}
            </p>
          </div>
          {mode === 'calendar' ? (
            <div className={`flex max-w-full flex-wrap items-center ${campaign ? 'gap-1 max-sm:w-full max-sm:gap-1.5' : 'gap-1.5 max-sm:w-full sm:gap-1'}`}>
              <div role="group" aria-label={text.calendarView} className={`inline-flex gap-0.5 rounded-xl border border-white/10 bg-ozora-navy p-0.5 ${campaign ? 'mr-1' : 'min-w-0 max-sm:flex-1 sm:mr-1'}`}>
                {(['month', 'week'] as const).map((view) => (
                  <button type="button" key={view} aria-pressed={calendarView === view} onClick={() => setCalendarView(view)}
                    className={`min-h-11 rounded-lg px-2.5 text-sm font-bold sm:min-h-10 ${campaign ? '' : 'max-sm:flex-1 max-sm:px-1.5'} ${socialFocus} ${calendarView === view ? 'bg-ozora-turquoise/20 text-ozora-turquoise' : 'text-ozora-cream/75 hover:bg-white/10'}`}>
                    {text[view]}
                  </button>
                ))}
              </div>
              <SelectField ariaLabel={text.year} value={year} onChange={chooseYear} options={years} className={`!w-auto ${campaign ? '' : 'max-sm:[&_button]:gap-1 max-sm:[&_button]:px-2'}`} />
              {!campaign ? <button type="button" onClick={() => chooseCalendarDay(today)} className={`${socialAction} max-sm:px-2 border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.today}</button> : null}
              <div className={`flex max-w-full items-center gap-1 max-sm:w-full max-sm:gap-1.5 ${campaign ? 'max-sm:order-last' : ''}`}>
                <button type="button" aria-label={isWeek ? text.previousWeek : text.previous} onClick={() => isWeek ? chooseCalendarDay(offsetSocialDay(anchor, -7)) : moveMonth(-1)} className={`${socialAction} shrink-0 border-white/15 text-ozora-cream hover:bg-white/10 ${campaign ? 'max-sm:min-w-11' : 'min-w-11'}`}><ChevronLeft size={17} aria-hidden="true" /></button>
                {isWeek ? <input type="date" lang={language} aria-label={text.date} value={anchor} onChange={(event) => chooseCalendarDay(event.target.value)} className={`tn-select [color-scheme:dark] ${dateField}`} />
                  : <input type="month" lang={language} aria-label={text.month} value={monthInput ?? month} onBlur={() => setMonthInput(undefined)} onChange={(event) => chooseMonth(event.target.value)} className={`tn-select [color-scheme:dark] ${dateField}`} />}
                <button type="button" aria-label={isWeek ? text.nextWeek : text.next} onClick={() => isWeek ? chooseCalendarDay(offsetSocialDay(anchor, 7)) : moveMonth(1)} className={`${socialAction} shrink-0 border-white/15 text-ozora-cream hover:bg-white/10 ${campaign ? 'max-sm:min-w-11' : 'min-w-11'}`}><ChevronRight size={17} aria-hidden="true" /></button>
              </div>
              {campaign ? <button type="button" onClick={() => chooseCalendarDay(today)} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.today}</button> : null}
              {campaign && (month !== defaultMonth || (isWeek && !!calendarAnchor)) ? <button type="button" onClick={() => chooseMonth(defaultMonth)} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{isWeek ? text.campaignWeek : text.campaignMonth}</button> : null}
            </div>
          ) : (
            <div className={`flex items-end gap-2 ${campaign ? 'max-sm:w-full' : ''}`}>
              <label className={`space-y-1 text-xs font-bold text-ozora-cream/75 ${campaign ? 'max-sm:min-w-0 max-sm:flex-1' : ''}`}>{text.sort}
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
              <button type="button" aria-label={descending ? text.desc : text.asc} title={descending ? text.desc : text.asc} onClick={() => { setDescending(!descending); setListPage(0); }} className={`${socialAction} border-white/15 text-ozora-cream hover:bg-white/10 ${campaign ? 'max-sm:min-w-11' : ''}`}>{descending ? <ArrowDown size={16} aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}</button>
            </div>
          )}
        </div>
        {!isList && datedFiltered.length < filtered.length ? (
          <aside className="flex flex-wrap items-center gap-2 text-sm text-ozora-cream/75">
            <p>{text.invalidDates}</p>
            <button type="button" onClick={showAllInList} className={`${socialAction} border-white/15 text-ozora-turquoise hover:bg-white/10`}>{text.viewList}</button>
          </aside>
        ) : null}
        {warnings.length ? (
          <aside className="rounded-2xl border border-ozora-yellow/25 bg-ozora-yellow/5 p-4">
            <h3 className="flex items-center gap-2 font-bold text-ozora-yellow"><AlertTriangle size={17} aria-hidden="true" />{text.warnings}</h3>
            <p className="mt-1 text-sm text-ozora-cream/75">{text.warningHint}</p>
            <ul className="mt-2 space-y-1 text-sm text-ozora-cream">
              {warnings.map(({ date, artistName, partyIds }) => <li key={`${date}:${artistName}`}><time dateTime={date}>{dayFormat.format(new Date(`${date}T00:00:00Z`))}</time> · <strong>{artistName}</strong> · {partyIds.map(title).join(' / ')}</li>)}
            </ul>
          </aside>
        ) : null}
        <SocialCalendarMove enabled={admin && mode === 'calendar'} compactOnMobile={!campaign} onMoved={(day) => {
          if (isWeek ? !weekDays.includes(day) : !day.startsWith(`${month}-`)) chooseCalendarDay(day);
        }}>
        {isWeek ? (
          <SocialCalendarWeek days={weekDays} byDay={byDay} today={today} eventDate={campaignDate?.slice(0, 10)} admin={admin} compactMobile={campaign}
            eventLabel={campaign ? undefined : title} renderTemplate={(day) => templates.has(day) ? tbtButton(day) : null} />
        ) : campaignDate !== undefined && mode === 'calendar' ? (
          <>
            <CampaignMonth month={month} byDay={byDay} days={days} firstWeekday={firstWeekday} today={today} eventDate={campaignDate.slice(0, 10)} dayFormat={dayFormat} weekdayFormat={weekdayFormat} admin={admin} />
            {visible.length === 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-sm text-ozora-cream/75">
                <p>{!posts.length ? campaignHint : hasFilters && !filtered.length ? text.empty : text.noMonth}</p>
                {filtered.length > 0 ? <button type="button" onClick={showAllInList} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.viewList}</button> : null}
                {hasFilters ? <button type="button" onClick={clearFilters} className={`${socialAction} border-transparent text-ozora-turquoise hover:bg-white/10`}>{text.clear}</button> : null}
              </div>
            ) : null}
          </>
        ) : visible.length === 0 && !templates.size ? (
          <SocialEmpty title={!posts.length ? (campaign ? text.campaignEmpty : text.noPosts) : hasFilters ? text.empty : isList ? text.noPeriod : text.noMonth}>
            {!posts.length ? (campaign ? (admin ? campaignHint : null) : admin ? text.generateHint : text.assigned) : (
              <>
                {!hasFilters ? <p>{isList ? text.periodHint : text.monthHint}</p> : null}
                <div className="flex flex-wrap justify-center gap-2">
                  {mode === 'calendar' && filtered.length ? <button type="button" onClick={showAllInList} className={`${socialAction} border-white/15 text-ozora-turquoise hover:bg-white/10`}>{text.viewList}</button> : null}
                  {hasFilters ? <button type="button" onClick={clearFilters} className={`${socialAction} border-transparent text-ozora-turquoise hover:underline`}>{text.clear}</button> : null}
                </div>
              </>
            )}
          </SocialEmpty>
        ) : mode === 'calendar' ? (
          <>
            <div className="space-y-4 sm:space-y-5 xl:hidden">
              {agendaDays.map((day) => (
                <CalendarDropDay key={day} day={day} className="space-y-2 rounded-xl">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ozora-cream/75">
                    <time dateTime={day}>{dayFormat.format(new Date(`${day}T00:00:00Z`))}</time>
                    {day === today ? <span className="rounded-md bg-ozora-yellow/15 px-2 py-1 text-ozora-yellow">{text.today}</span> : null}
                  </h3>
                  {byDay.has(day) ? <ul className="grid gap-2">{byDay.get(day)?.map((post) => <li key={post.id} className="min-w-0"><CalendarMovePost post={post}><SocialPostCard post={post} today={today} event={title(post.partyId)} admin={admin} /></CalendarMovePost></li>)}</ul> : null}
                  {templates.has(day) ? tbtButton(day) : null}
                </CalendarDropDay>
              ))}
            </div>
            <div className="hidden grid-cols-7 gap-2 xl:grid">
              {Array.from({ length: 7 }, (_, index) => <p key={`weekday-${index}`} className="px-2 py-1 text-xs font-bold uppercase tracking-wider text-ozora-cream/65">{weekdayFormat.format(new Date(Date.UTC(2026, 0, index + 5)))}</p>)}
              {Array.from({ length: firstWeekday }, (_, index) => <div key={`pad-${index}`} aria-hidden="true" />)}
              {Array.from({ length: days }, (_, index) => {
                const day = `${month}-${String(index + 1).padStart(2, '0')}`;
                const items = byDay.get(day) ?? [];
                return (
                  <CalendarDropDay key={day} day={day} className={`flex min-h-20 min-w-0 flex-col rounded-2xl border p-1.5 ${day === today ? 'border-ozora-yellow/50 bg-ozora-yellow/5' : 'border-white/10 bg-ozora-navy/45'}`}>
                    <time dateTime={day} aria-label={dayFormat.format(new Date(`${day}T00:00:00Z`))} aria-current={day === today ? 'date' : undefined} className={`mb-1 inline-grid size-6 place-items-center rounded-lg text-xs font-bold ${day === today ? 'bg-ozora-yellow text-ozora-ink' : 'text-ozora-cream/70'}`}>{index + 1}</time>
                    {items.length > 0 ? (
                      <ul className={items.length === 1 && !templates.has(day) ? 'grid flex-1' : 'space-y-1.5'}>
                        {items.map((post) => <li key={post.id} className="min-w-0"><CalendarMovePost post={post} compact><SocialPostCard post={post} today={today} event={title(post.partyId)} compact admin={admin} /></CalendarMovePost></li>)}
                      </ul>
                    ) : null}
                    {templates.has(day) ? <div className={items.length ? 'mt-1.5' : undefined}>{tbtButton(day)}</div> : null}
                  </CalendarDropDay>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <SocialAgenda posts={listPosts} grouped={sort === 'date'} campaign={campaign} today={today} dayFormat={listDayFormat} eventLabel={title} admin={admin} />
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
        </SocialCalendarMove>
      </section>
    </div>
  );
}

function SocialAgenda({ posts, grouped, campaign, today, dayFormat, eventLabel, admin }: {
  posts: readonly SocialPost[];
  grouped: boolean;
  campaign: boolean;
  today: string;
  dayFormat: Intl.DateTimeFormat;
  eventLabel: (id: string) => string;
  admin: boolean;
}) {
  const { language } = useLanguage();
  const text = copy[language];
  const groups = grouped ? groupSocialDays(posts) : new Map([['', posts]]);
  return (
    <div className="space-y-3">
      {[...groups].map(([day, items]) => (
        <section key={day} className="rounded-2xl border border-white/10 bg-ozora-navy/70">
          {day ? <h3 className="flex items-center gap-2 rounded-t-2xl border-b border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-ozora-cream">
            {socialCalendarDate(day) ? <time className="first-letter:uppercase" dateTime={day}>{dayFormat.format(new Date(`${day}T00:00:00Z`))}</time> : text.invalidDate}
            {day === today ? <span className="rounded-md bg-ozora-yellow/15 px-1.5 py-0.5 text-xs text-ozora-yellow">{text.today}</span> : null}
          </h3> : null}
          <ul className="divide-y divide-white/10">
            {items.map((post) => (
              <li key={post.id}>
                <SocialPostMenu post={post} admin={admin} compactMobile={campaign}>
                <SocialPostLink postId={post.id} className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded-xl px-3 py-2.5 hover:bg-white/5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center ${socialFocus} ${campaign ? 'max-sm:min-h-11 max-sm:gap-x-2' : ''}`}>
                  <span className={`min-w-[3ch] pt-0.5 text-xs tabular-nums text-ozora-cream/70 ${campaign ? 'max-sm:max-w-20 max-sm:[overflow-wrap:anywhere]' : ''}`}>
                    {!day ? socialCalendarDate(post.scheduledOn)
                      ? <time className="block" dateTime={post.scheduledOn}>{post.scheduledOn}</time>
                      : <span className="block">{text.invalidDate}</span> : null}{post.hour}
                  </span>
                  <span className="min-w-0 break-words">
                    <span className="block text-sm font-bold text-ozora-cream">{post.name}</span>
                    <span className={`flex flex-wrap items-center gap-1 text-xs text-ozora-cream/70 ${campaign ? 'max-sm:[overflow-wrap:anywhere]' : ''}`}>
                      {!campaign ? <span>{eventLabel(post.partyId)} ·</span> : null}
                      <PostFormat post={post} />
                      {post.designer ? <span>· {post.designer}</span> : null}
                    </span>
                  </span>
                  <div className="col-start-2 sm:col-start-auto"><SocialStatus post={post} today={today} /></div>
                </SocialPostLink>
                </SocialPostMenu>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
