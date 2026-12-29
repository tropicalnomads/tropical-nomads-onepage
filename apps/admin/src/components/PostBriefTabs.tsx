'use client';

import Link from 'next/link';
import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { socialPostPath } from '../social-post-share';
import { socialFocus } from './SocialUI';

const tabIds = ['caption', 'artwork', 'review', 'publish'] as const;
type BriefTab = typeof tabIds[number];

export function briefTabPath(postId: string, tab: BriefTab) {
  const path = socialPostPath(postId);
  return tab === 'caption' ? path : `${path}?tab=${tab}`;
}

function replaceBriefTab(tab: BriefTab) {
  const url = new URL(window.location.href);
  if (tab === 'caption') url.searchParams.delete('tab');
  else url.searchParams.set('tab', tab);
  window.history.replaceState(null, '', url);
}

export function PostBriefTabLink({ postId, tab, className, children }: { postId: string; tab: BriefTab; className: string; children: ReactNode }) {
  return (
    <Link href={briefTabPath(postId, tab)} prefetch={false} className={className} onNavigate={(event) => {
      event.preventDefault();
      replaceBriefTab(tab);
    }}>
      {children}
    </Link>
  );
}

export function PostBriefTabs({ label, labels, panels }: {
  label: string;
  labels: Record<BriefTab, string>;
  panels: Partial<Record<BriefTab, ReactNode>>;
}) {
  const id = useId();
  const searchParams = useSearchParams();
  const tabList = useRef<HTMLDivElement>(null);
  const buttons = useRef<Partial<Record<BriefTab, HTMLButtonElement | null>>>({});
  const tabs = tabIds.filter((tab) => panels[tab] != null);
  const active = tabs.find((tab) => tab === searchParams.get('tab')) ?? tabs[0] ?? 'caption';
  const previous = useRef(active);

  useLayoutEffect(() => {
    if (previous.current === active) return;
    previous.current = active;
    if (!window.matchMedia('(width < 640px)').matches) return;
    // A link in a lower part of a step can hide the element that had focus.
    // Bring the new step into view without discarding the mounted form panels.
    tabList.current?.scrollIntoView({ block: 'nearest' });
    buttons.current[active]?.focus({ preventScroll: true });
  }, [active]);

  function select(tab: BriefTab) {
    if (tab === active) return;
    replaceBriefTab(tab);
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const nextIndex = event.key === 'Home' ? 0
      : event.key === 'End' ? tabs.length - 1
      : event.key === 'ArrowRight' ? (index + 1) % tabs.length
      : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
      : undefined;
    const next = nextIndex === undefined ? undefined : tabs[nextIndex];
    if (!next) return;
    event.preventDefault();
    select(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-ozora-navy/70 sm:rounded-3xl">
      <div ref={tabList} role="tablist" aria-label={label} className="flex gap-1 rounded-t-2xl border-b border-white/10 bg-ozora-navy p-1.5 sm:gap-2 sm:rounded-t-3xl sm:p-3">
        {tabs.map((tab, index) => {
          const selected = tab === active;
          return (
            <button key={tab} ref={(button) => { buttons.current[tab] = button; }} type="button" role="tab"
              id={`${id}-${tab}-tab`} aria-controls={`${id}-${tab}-panel`} aria-selected={selected} tabIndex={selected ? 0 : -1}
              onClick={() => select(tab)} onKeyDown={(event) => onTabKey(event, index)}
              className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-center text-xs font-bold leading-tight sm:min-h-12 sm:flex-row sm:gap-2 sm:rounded-xl sm:px-2 sm:py-1.5 sm:text-sm ${socialFocus} ${selected ? 'border-ozora-turquoise/45 bg-ozora-turquoise/15 text-ozora-cream' : 'border-transparent text-ozora-cream/75 hover:bg-white/5 hover:text-ozora-cream'}`}>
              <span aria-hidden="true" className={`grid size-4 shrink-0 place-items-center rounded-full text-[10px] sm:size-5 ${selected ? 'bg-ozora-turquoise text-ozora-ink' : 'bg-white/10 text-ozora-cream/75'}`}>{index + 1}</span>
              <span className="max-w-full break-words">{labels[tab]}</span>
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <section key={tab} id={`${id}-${tab}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}-tab`}
          tabIndex={0} hidden={tab !== active} className={`min-w-0 space-y-3 rounded-b-2xl p-2.5 sm:space-y-4 sm:rounded-b-3xl sm:p-6 ${socialFocus}`}>
          {panels[tab]}
        </section>
      ))}
    </div>
  );
}
