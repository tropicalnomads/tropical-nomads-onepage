'use client';

import { AlertCircle, ArrowRight, BriefcaseBusiness, CalendarCheck, CalendarClock, CalendarDays, Clapperboard, Clock3, ExternalLink, Film, Gift, Heart, History, Image, Images, Info, ListMusic, Megaphone, Mic, Plus, Smartphone, Sparkles, Tags, Ticket, Timer, Trophy, UserPlus, UserRound, Wrench, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, startTransition, useContext, useRef, useState, useTransition, type ButtonHTMLAttributes, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { isPostOverdue, socialPostKinds, socialPostTypes, type SocialPost, type SocialPostKind, type SocialPostType } from 'tropical-nomads-shared';
import { adminFieldClass } from '@web/components/admin/form';
import { useLanguage } from '@web/i18n/provider';
import { saveSocialFormAction } from '../social-actions';
import { displayPostStatus } from '../social-board';
import { AdminLink } from './AdminLink';
import { AdminLoading, PendingLabel } from './AdminPending';
import { SocialPostMenu } from './SocialPostMenu';

const states = {
  planned: ['Planned', 'Planeado', 'bg-white/10 text-ozora-cream'],
  briefed: ['Ready', 'Pronto', 'bg-ozora-turquoise/15 text-ozora-turquoise'],
  art_uploaded: ['Art uploaded', 'Arte enviada', 'bg-ozora-yellow/15 text-ozora-yellow'],
  changes_requested: ['Changes requested', 'Alterações pedidas', 'bg-ozora-coral/15 text-ozora-coral'],
  approved: ['Approved', 'Aprovado', 'bg-ozora-turquoise/20 text-ozora-turquoise'],
  scheduled: ['Scheduled', 'Agendado', 'bg-ozora-turquoise/15 text-ozora-turquoise'],
  posted: ['Posted', 'Publicado', 'bg-white/10 text-ozora-cream'],
  skipped: ['Skipped', 'Ignorado', 'bg-white/5 text-ozora-cream/75'],
} satisfies Record<ReturnType<typeof displayPostStatus>, [string, string, string]>;

const categories = {
  save_the_date: ['Save the date', 'Reserva a data'], flyer: ['Flyer', 'Flyer'], artist: ['Artist', 'Artista'],
  extra: ['Extra', 'Extra'], lineup: ['Lineup', 'Lineup'], raffle: ['Raffle', 'Sorteio'],
  raffle_result: ['Raffle result', 'Resultado do sorteio'], artist_call: ['Artist call', 'Convocatória para artistas'],
  days_3: ['3 days to go', 'Faltam 3 dias'], timeline: ['Schedule', 'Horário'], tomorrow: ['Tomorrow', 'Amanhã'],
  today: ['Today', 'Hoje'], thank_you: ['Thank you', 'Agradecimento'], aftermovie: ['Aftermovie', 'Aftermovie'],
  tbt: ['TBT', 'TBT'], tickets: ['Tickets', 'Bilhetes'], lot: ['Ticket tier', 'Lote'], experience: ['Experience', 'Experiência'],
  practical: ['Practical info', 'Informações úteis'], countdown: ['Countdown', 'Contagem decrescente'],
  setup_bts: ['Behind the scenes', 'Bastidores'], bookings: ['Bookings', 'Agenciamento'], custom: ['Custom', 'Personalizado'],
} satisfies Record<SocialPostType, [string, string]>;

const categoryIcons = {
  save_the_date: CalendarCheck, flyer: Megaphone, artist: Mic, extra: Plus, lineup: ListMusic,
  raffle: Gift, raffle_result: Trophy, artist_call: UserPlus, days_3: Timer, timeline: Clock3,
  tomorrow: CalendarClock, today: CalendarDays, thank_you: Heart, aftermovie: Film, tbt: History,
  tickets: Ticket, lot: Tags, experience: Sparkles, practical: Info, countdown: Timer, setup_bts: Wrench, bookings: BriefcaseBusiness, custom: Image,
} satisfies Record<SocialPostType, LucideIcon>;

export const socialPanel = 'min-w-0 rounded-3xl border border-white/10 bg-ozora-navy/70 p-4 sm:p-6';
export const socialHero = 'rounded-3xl border border-ozora-turquoise/25 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] bg-ozora-navy from-ozora-turquoise/20 to-transparent to-70% p-5 sm:p-8';
export const socialField = adminFieldClass;
export const socialFocus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ozora-yellow';
export const socialAction = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-bold motion-safe:transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${socialFocus}`;
const tones = {
  primary: 'border-transparent bg-ozora-yellow text-ozora-ink hover:bg-ozora-cream',
  secondary: 'border-white/15 bg-white/5 text-ozora-cream hover:border-ozora-turquoise/50 hover:bg-white/10',
  turquoise: 'border-transparent bg-ozora-turquoise text-ozora-ink hover:bg-ozora-cream',
  coral: 'border-transparent bg-ozora-coral text-ozora-ink hover:bg-ozora-cream',
} as const;

type SocialFormResult = 'idle' | 'saved' | 'invalid' | 'failed' | 'unconfirmed';
const socialForm = createContext<{
  pending: boolean;
  refreshing: boolean;
  stale: boolean;
  refresh: () => void;
  submitter: HTMLElement | null;
  result: SocialFormResult;
} | null>(null);

export function SocialForm({
  action = saveSocialFormAction, onSaved, resetOnSave, refreshOnSave = true, revision, ...props
}: Omit<ComponentProps<'form'>, 'action' | 'onSubmit'> & {
  action?: (formData: FormData) => Promise<'saved' | 'invalid' | 'failed'>;
  onSaved?: (formData: FormData, form: HTMLFormElement) => void;
  resetOnSave?: boolean;
  refreshOnSave?: boolean;
  revision?: number;
}) {
  const router = useRouter();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [confirmedRevision, setConfirmedRevision] = useState<number>();
  const [submitter, setSubmitter] = useState<HTMLElement | null>(null);
  const [result, setResult] = useState<SocialFormResult>('idle');
  const stale = confirmedRevision !== undefined && confirmedRevision === revision;

  function refreshView() {
    startRefresh(() => router.refresh());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || refreshing || stale) return;
    const form = event.currentTarget;
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(form, button ?? undefined);
    busy.current = true;
    setSubmitter(button);
    setPending(true);
    setResult('idle');
    startTransition(async () => {
      let outcome: SocialFormResult;
      try {
        outcome = await action(data);
      } catch {
        outcome = 'unconfirmed';
      }
      busy.current = false;
      setPending(false);
      setResult(outcome);
      if (outcome !== 'saved') return;
      setConfirmedRevision(revision);
      if (resetOnSave) {
        const current = new FormData(form);
        if ([...current].every(([name]) => current.getAll(name).join('\n') === data.getAll(name).join('\n'))) form.reset();
      }
      onSaved?.(data, form);
      // The write is confirmed; refreshing the displayed data is a separate request.
      if (refreshOnSave) refreshView();
    });
  }

  return <socialForm.Provider value={{ pending, refreshing, stale, refresh: refreshView, submitter, result }}><form {...props} method="post" onSubmit={submit} /></socialForm.Provider>;
}

export function useSocialFormPending() {
  const local = useContext(socialForm);
  return Boolean(local?.pending || local?.refreshing);
}

export function SocialFormNotice({ saved, invalid, failed, className }: { saved?: string; invalid?: string; failed?: string; className?: string }) {
  const { language } = useLanguage();
  const local = useContext(socialForm);
  const result = local?.result ?? 'idle';
  const confirmed = result === 'saved';
  const message = confirmed ? saved ?? (language === 'pt' ? 'Alteração guardada.' : 'Change saved.')
    : result === 'unconfirmed' ? (language === 'pt' ? 'Não foi possível confirmar a alteração. Verifica o estado antes de tentar novamente.' : 'Couldn’t confirm the change. Check its status before trying again.')
    : result === 'invalid' || result === 'failed' ? (result === 'invalid' ? invalid : failed) ?? (language === 'pt' ? 'Não foi possível guardar a alteração.' : 'Couldn’t save the change.')
    : '';
  return (
    <div className={`col-span-full text-sm has-[.sr-only]:contents ${confirmed ? 'text-ozora-turquoise' : 'text-ozora-coral'} ${className ?? ''}`}>
      <p role={confirmed || !message ? 'status' : 'alert'} className={message ? undefined : 'sr-only'}>{message}</p>
      {local?.stale && !local.refreshing ? (
        <button type="button" className={`mt-1 text-ozora-cream underline ${socialFocus}`} onClick={local.refresh}>
          {language === 'pt' ? 'Atualizar dados' : 'Refresh data'}
        </button>
      ) : null}
    </div>
  );
}

export function SocialSubmit({ tone = 'secondary', children, pendingLabel, icon, busy, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: keyof typeof tones;
  pendingLabel?: string;
  icon?: ReactNode;
  busy?: boolean;
}) {
  const { language } = useLanguage();
  const local = useContext(socialForm);
  const button = useRef<HTMLButtonElement>(null);
  const pending = busy ?? Boolean(local?.pending || local?.refreshing);
  const active = pending && (!local?.submitter || local.submitter === button.current);
  const label = local?.refreshing ? (language === 'pt' ? 'A atualizar…' : 'Refreshing…') : pendingLabel;
  return (
    <button ref={button} type="submit" {...props} className={`${socialAction} ${tones[tone]} ${props.className ?? ''}`} disabled={pending || local?.stale || props.disabled}>
      {icon}
      <PendingLabel pending={active} {...(label ? { label } : {})}>{children}</PendingLabel>
    </button>
  );
}

export function postStatusLabel(status: ReturnType<typeof displayPostStatus>, language: 'en' | 'pt') {
  return states[status][language === 'pt' ? 1 : 0];
}

export function postTypeLabel(type: SocialPostType, language: 'en' | 'pt') {
  return categories[type][language === 'pt' ? 1 : 0];
}

const kinds = {
  feed: ['Post', 'Post', Image],
  carousel: ['Carousel', 'Carrossel', Images],
  story: ['Story', 'Story', Smartphone],
  reel: ['Reels', 'Reels', Clapperboard],
} satisfies Record<SocialPostKind, [string, string, LucideIcon]>;

export function postKindLabel(kind: SocialPostKind, language: 'en' | 'pt') {
  return kinds[kind][language === 'pt' ? 1 : 0];
}

export function postFormatLabel(post: Pick<SocialPost, 'kind'>, language: 'en' | 'pt') {
  return postKindLabel(post.kind, language);
}

export function PostKindIcon({ kind }: { kind: SocialPostKind }) {
  const Icon = kinds[kind][2];
  return <Icon size={13} className="shrink-0 text-ozora-turquoise/80" aria-hidden="true" />;
}

export function PostCategoryIcon({ type }: { type: SocialPostType }) {
  const Icon = categoryIcons[type];
  return <Icon size={13} className="shrink-0 text-ozora-turquoise/80" aria-hidden="true" />;
}

export function postKindOptions(language: 'en' | 'pt') {
  return socialPostKinds.map((value) => ({ value, label: postKindLabel(value, language), icon: <PostKindIcon kind={value} /> }));
}

export function postTypeOptions(language: 'en' | 'pt') {
  return socialPostTypes.map((value) => ({ value, label: postTypeLabel(value, language), icon: <PostCategoryIcon type={value} /> }));
}

export function PostFormat({ post }: { post: Pick<SocialPost, 'kind'> }) {
  const { language } = useLanguage();
  return <span className="inline-flex min-w-0 items-center gap-1"><PostKindIcon kind={post.kind} /><span className="truncate">{postFormatLabel(post, language)}</span></span>;
}

export function SocialStatus({ post, today }: { post: SocialPost; today: string }) {
  const { language } = useLanguage();
  const status = displayPostStatus(post);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold leading-tight ${states[status][2]}`}>
        <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />{postStatusLabel(status, language)}
      </span>
      {isPostOverdue(post, today) ? <span className="inline-flex items-center gap-1 rounded-lg bg-ozora-coral/15 px-2 py-1 text-[11px] font-bold leading-tight text-ozora-coral"><AlertCircle className="shrink-0" size={12} aria-hidden="true" />{language === 'pt' ? 'Atrasado' : 'Overdue'}</span> : null}
    </div>
  );
}

export function SocialPostLink({ postId, ...props }: Omit<ComponentProps<typeof AdminLink>, 'href' | 'prefetch' | 'scroll'> & { postId: string }) {
  return <AdminLink {...props} href={`/social/${encodeURIComponent(postId)}`} scroll={false} />;
}

export function SocialPostCard({ post, today, event, compact, stacked, showDate, admin, compactMobile = false }: {
  post: SocialPost;
  today: string;
  event?: string;
  compact?: boolean;
  stacked?: boolean;
  showDate?: boolean;
  admin?: boolean;
  compactMobile?: boolean;
}) {
  const { language } = useLanguage();
  const designer = language === 'pt' ? 'Sem designer' : 'Unassigned';
  return (
    <SocialPostMenu post={post} admin={admin === true} compactMobile={compactMobile}>
    <SocialPostLink postId={post.id} draggable={false} title={compact ? post.name : undefined} className={`group block w-full min-w-0 border border-white/10 bg-ozora-navy motion-safe:transition-colors hover:border-ozora-turquoise/60 hover:bg-ozora-turquoise/10 ${socialFocus} ${compact ? 'h-full rounded-xl p-2' : 'rounded-2xl p-3 sm:px-4'} ${!stacked && !compact ? 'sm:flex sm:items-center sm:justify-between sm:gap-4' : ''}`}>
      <div className={`min-w-0 ${compact ? 'flex flex-col gap-0.5' : ''}`}>
        <p className={`flex flex-wrap items-center gap-x-1 gap-y-0.5 break-words text-xs font-medium text-ozora-cream/65 ${compactMobile ? 'max-sm:[overflow-wrap:anywhere]' : ''}`}>
          {showDate ? <><time dateTime={post.scheduledOn}>{post.scheduledOn}</time> · </> : null}
          <span>{post.hour} ·</span><PostFormat post={post} />
          {!compact ? <span className="inline-flex items-center gap-1">· <PostCategoryIcon type={post.type} />{postTypeLabel(post.type, language)}</span> : null}
        </p>
        <p className={`break-words font-bold text-ozora-cream group-hover:text-ozora-turquoise ${compact ? 'order-first line-clamp-2 text-xs leading-snug' : 'mt-1 text-base'}`}>{post.name}</p>
        {event ? <p className={`${compact ? 'truncate' : 'mt-1 break-words'} text-xs text-ozora-cream/70`}>{event}</p> : null}
      </div>
      <div className={`flex min-w-0 flex-wrap items-center ${compact ? 'mt-1.5 gap-x-2 gap-y-1' : 'mt-2 gap-2'} ${!stacked && !compact ? 'sm:mt-0 sm:justify-end' : ''}`}>
        <SocialStatus post={post} today={today} />
        <span className="flex min-w-0 items-center gap-1.5 break-words text-xs text-ozora-cream/75"><UserRound size={13} className="shrink-0" aria-hidden="true" /><span className="min-w-0">{post.designer || designer}</span></span>
        {!compact && !stacked ? <ArrowRight size={16} className="ml-auto shrink-0 text-ozora-turquoise motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 sm:ml-0" aria-hidden="true" /> : null}
      </div>
    </SocialPostLink>
    </SocialPostMenu>
  );
}

export function SocialEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/20 bg-ozora-navy/50 px-4 py-9 text-center sm:px-8">
      <span className="mx-auto mb-4 grid size-11 place-items-center rounded-2xl bg-ozora-turquoise/10 text-ozora-turquoise"><CalendarDays size={21} aria-hidden="true" /></span>
      <p className="font-display text-lg font-bold text-ozora-cream">{title}</p>
      {children ? <div className="mt-2 text-sm text-ozora-cream/70">{children}</div> : null}
    </div>
  );
}

export function SocialExternalLink({ href, children, iconOnly = false }: { href: string; children: ReactNode; iconOnly?: boolean }) {
  const { language } = useLanguage();
  try {
    if (!['https:', 'http:'].includes(new URL(href).protocol)) return null;
  } catch {
    return null;
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`${socialAction} ${tones.secondary}`} title={iconOnly && typeof children === 'string' ? children : undefined}>
      <span className={iconOnly ? 'sr-only' : undefined}>{children}</span><ExternalLink size={14} className="shrink-0" aria-hidden="true" />
      <span className="sr-only">{language === 'pt' ? ' (abre num novo separador)' : ' (opens in a new tab)'}</span>
    </a>
  );
}

export function SocialLoading({ brief = false }: { brief?: boolean }) {
  const { language } = useLanguage();
  const label = brief ? (language === 'pt' ? 'A carregar o post…' : 'Loading post…') : (language === 'pt' ? 'A carregar campanhas…' : 'Loading campaigns…');
  return <AdminLoading label={label} compact={brief} />;
}
