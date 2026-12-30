'use client';

import type { ReactNode } from 'react';
import type { SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { CalendarDropDay, CalendarMovePost } from './SocialCalendarMove';
import { SocialPostCard } from './SocialUI';

export function SocialCalendarWeek({ days, byDay, today, eventDate, eventLabel, renderTemplate, admin, compactMobile = false }: {
  days: readonly string[];
  byDay: ReadonlyMap<string, SocialPost[]>;
  today: string;
  eventDate?: string | undefined;
  eventLabel?: ((id: string) => string) | undefined;
  renderTemplate: (day: string) => ReactNode;
  admin?: boolean;
  compactMobile?: boolean;
}) {
  const { language } = useLanguage();
  const pt = language === 'pt';
  const formatDay = new Intl.DateTimeFormat(pt ? 'pt-PT' : 'en-GB', {
    weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC',
  });
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {days.map((day) => {
        const posts = byDay.get(day) ?? [];
        const template = renderTemplate(day);
        const isToday = today === day;
        const isEventDay = eventDate === day;
        return (
          <CalendarDropDay key={day} day={day} className={`min-w-0 rounded-2xl border p-2.5 ${isToday ? 'border-ozora-yellow/40 bg-ozora-yellow/5' : 'border-white/10 bg-ozora-navy/45'}`}>
            <h3 className="mb-2 flex flex-wrap items-center justify-between gap-1 px-1 text-sm font-bold text-ozora-cream">
              <time dateTime={day} aria-current={isToday ? 'date' : undefined} className="first-letter:uppercase">{formatDay.format(new Date(`${day}T00:00:00Z`))}</time>
              {isToday || isEventDay ? <span className="rounded-md bg-ozora-yellow/15 px-1.5 py-0.5 text-xs text-ozora-yellow">
                {isToday ? (pt ? 'Hoje' : 'Today') : (pt ? 'Dia do evento' : 'Event day')}
              </span> : null}
            </h3>
            {posts.length ? (
              <ul className="space-y-2">
                {posts.map((post) => {
                  const event = eventLabel?.(post.partyId);
                  return <li key={post.id}><CalendarMovePost post={post} compactMobile={compactMobile}><SocialPostCard post={post} today={today} stacked admin={admin === true} compactMobile={compactMobile} {...(event ? { event } : {})} /></CalendarMovePost></li>;
                })}
              </ul>
            ) : null}
            {template ? <div className={posts.length ? 'mt-2' : undefined}>{template}</div> : null}
            {!posts.length && !template ? <p className="px-1 pb-1 text-xs text-ozora-cream/55">{pt ? 'Sem posts' : 'No posts'}</p> : null}
          </CalendarDropDay>
        );
      })}
    </div>
  );
}
