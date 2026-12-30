'use client';

import { useRef, useState } from 'react';
import type { SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { displayPostStatus } from '../social-board';
import { CalendarDropDay, CalendarMovePost } from './SocialCalendarMove';
import { PostFormat, postFormatLabel, postStatusLabel, SocialPostLink, SocialStatus, socialFocus, socialPanel } from './SocialUI';
import { SocialPostMenu } from './SocialPostMenu';

function statusDot(post: SocialPost) {
  const status = displayPostStatus(post);
  if (status === 'scheduled') return 'bg-ozora-turquoise/65';
  if (status === 'posted') return 'bg-ozora-turquoise';
  if (status === 'approved') return 'bg-ozora-yellow';
  if (status === 'changes_requested') return 'bg-ozora-coral';
  return 'bg-ozora-cream/55';
}

export function CampaignMonth({ month, byDay, days, firstWeekday, today, eventDate, dayFormat, weekdayFormat, admin }: {
  month: string;
  byDay: ReadonlyMap<string, SocialPost[]>;
  days: number;
  firstWeekday: number;
  today: string;
  eventDate: string;
  dayFormat: Intl.DateTimeFormat;
  weekdayFormat: Intl.DateTimeFormat;
  admin?: boolean;
}) {
  const { language } = useLanguage();
  const pt = language === 'pt';
  const [picked, setPicked] = useState('');
  const agendaHeading = useRef<HTMLHeadingElement>(null);
  const postingDays = [...byDay.keys()];
  const selected = picked.startsWith(`${month}-`) ? picked
    : postingDays.find((day) => day >= today) ?? postingDays.at(-1) ?? (eventDate.startsWith(`${month}-`) ? eventDate : `${month}-01`);
  const selectedPosts = byDay.get(selected) ?? [];
  const formatDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));
  const narrowWeekdays = pt ? ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return (
    <>
      <div className="grid grid-cols-7 gap-1 min-[1100px]:gap-1.5">
        {narrowWeekdays.map((name, index) => (
          <div key={index} className="truncate py-1 text-center text-[11px] font-semibold uppercase text-ozora-cream/65">
            <span className="md:hidden">{name}</span>
            <span className="hidden md:inline">{weekdayFormat.format(new Date(Date.UTC(2026, 0, index + 5)))}</span>
          </div>
        ))}
        {Array.from({ length: firstWeekday }, (_, index) => <div key={`pad-${index}`} aria-hidden="true" />)}
        {Array.from({ length: days }, (_, index) => {
          const day = `${month}-${String(index + 1).padStart(2, '0')}`;
          const posts = byDay.get(day) ?? [];
          const isEventDay = day === eventDate;
          return (
            <CalendarDropDay key={day} day={day} onMoved={() => setPicked(day)} className={`min-w-0 rounded-lg border min-[1100px]:min-h-24 ${day === selected ? 'border-ozora-turquoise/60 bg-ozora-turquoise/10' : 'border-white/10 bg-ozora-navy/55'}`}>
              <button type="button" onClick={() => setPicked(day)} aria-pressed={day === selected} aria-current={day === today ? 'date' : undefined}
                aria-controls="campaign-day-posts" aria-label={`${formatDay(day)}${isEventDay ? ` · ${pt ? 'Dia do evento' : 'Event day'}` : ''} · ${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`}
                className={`flex min-h-11 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-xs font-bold hover:bg-white/10 min-[1100px]:min-h-8 min-[1100px]:flex-row min-[1100px]:justify-between min-[1100px]:px-2 ${socialFocus}`}>
                <time dateTime={day} className={`rounded px-0.5 tabular-nums ${isEventDay ? 'bg-ozora-yellow text-ozora-ink' : day === today ? 'text-ozora-turquoise underline' : 'text-ozora-cream'}`}>{index + 1}</time>
                <span aria-hidden="true" className="flex h-2 items-center gap-0.5 min-[1100px]:hidden">{posts.slice(0, 3).map((post) => <span key={post.id} className={`size-1.5 rounded-full ${statusDot(post)}`} />)}</span>
                {posts.length > 0 ? <span aria-hidden="true" className="hidden text-[10px] text-ozora-cream/65 min-[1100px]:inline">{posts.length}</span> : null}
              </button>
              <ul className="hidden space-y-0.5 p-1 pt-0 min-[1100px]:block">
                {posts.slice(0, 2).map((post) => (
                  <li key={post.id}>
                    <CalendarMovePost post={post} compact>
                    <SocialPostMenu post={post} admin={admin === true}>
                    <SocialPostLink postId={post.id} draggable={false} title={`${post.hour} · ${postFormatLabel(post, language)} · ${post.name} · ${postStatusLabel(displayPostStatus(post), language)}`}
                      className={`flex items-baseline gap-1 rounded bg-white/5 px-1 py-1 text-[11px] font-semibold leading-snug text-ozora-cream hover:bg-white/15 ${socialFocus}`}>
                      <span className={`size-1.5 shrink-0 rounded-full ${statusDot(post)}`} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate">{post.name}</span>
                        <span className="flex text-[10px] font-medium text-ozora-cream/65"><PostFormat post={post} /></span>
                      </span>
                    </SocialPostLink>
                    </SocialPostMenu>
                    </CalendarMovePost>
                  </li>
                ))}
                {posts.length > 2 ? <li><button type="button" onClick={() => { setPicked(day); agendaHeading.current?.focus(); }} aria-controls="campaign-day-posts" className={`rounded px-1 text-[11px] text-ozora-turquoise hover:underline ${socialFocus}`}>+{posts.length - 2} {pt ? 'mais' : 'more'}</button></li> : null}
              </ul>
            </CalendarDropDay>
          );
        })}
      </div>
      <section id="campaign-day-posts" aria-labelledby="campaign-day-heading" className={`${socialPanel} !p-3`}>
        <h3 id="campaign-day-heading" ref={agendaHeading} tabIndex={-1} className="scroll-mt-24 font-display font-bold text-ozora-cream first-letter:uppercase">{formatDay(selected)}{selected === eventDate ? ` · ${pt ? 'Dia do evento' : 'Event day'}` : ''}</h3>
        {selectedPosts.length ? <ul className="mt-1 divide-y divide-white/10">
          {selectedPosts.map((post) => <li key={post.id}><CalendarMovePost post={post} compactMobile><SocialPostMenu post={post} admin={admin === true} compactMobile><CampaignPostLink post={post} today={today} /></SocialPostMenu></CalendarMovePost></li>)}
        </ul> : <p className="mt-2 text-sm text-ozora-cream/65">{pt ? 'Sem posts neste dia.' : 'No posts on this day.'}</p>}
      </section>
    </>
  );
}

export function CampaignPostLink({ post, today, showDate }: { post: SocialPost; today: string; showDate?: boolean }) {
  return (
    <SocialPostLink postId={post.id} draggable={false} className={`flex min-h-11 items-center gap-2 rounded px-2 py-2 hover:bg-white/10 max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:items-start max-sm:gap-y-1 ${socialFocus}`}>
      <span className="shrink-0 text-xs tabular-nums text-ozora-cream/70 max-sm:max-w-20 max-sm:pt-0.5 max-sm:[overflow-wrap:anywhere]">
        {showDate ? <time className="block" dateTime={post.scheduledOn}>{post.scheduledOn}</time> : null}{post.hour}
      </span>
      <span className="min-w-0 flex-1 break-words text-sm font-bold text-ozora-cream">
        {post.name}
        <span className="flex flex-wrap items-center gap-1 text-xs font-normal text-ozora-cream/70 max-sm:[overflow-wrap:anywhere]"><PostFormat post={post} />{post.designer ? ` · ${post.designer}` : ''}</span>
      </span>
      <div className="max-sm:col-start-2"><SocialStatus post={post} today={today} /></div>
    </SocialPostLink>
  );
}
