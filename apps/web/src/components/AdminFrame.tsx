'use client';

import type { ReactNode } from 'react';
import type { Locale } from 'tropical-nomads-shared';
import { adminText, areaText } from '../i18n/copy';
import { useLanguage } from '../i18n/provider';

export type AdminTab = 'events' | 'shop' | 'orders';

function tabLabel(language: Locale, id: AdminTab): string {
  switch (id) {
    case 'events':
      return language === 'pt' ? 'Catálogo de eventos' : 'Event catalog';
    case 'shop':
      return areaText(language, 'shop');
    case 'orders':
      return adminText(language, 'ordersTab');
    default: {
      const unexpected: never = id;
      return unexpected;
    }
  }
}

export function AdminFrame({
  tab,
  action,
  children,
}: {
  tab: AdminTab;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const catalog = tab === 'events';
  const shop = tab === 'shop';
  return (
    <main className={`relative overflow-hidden px-5 py-10 md:px-8 md:py-14 ${catalog ? 'max-md:px-4 max-md:pb-8 max-md:pt-3' : ''} ${shop ? 'max-md:px-4 max-md:pb-8 max-md:pt-4' : ''}`}>
      <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-[52rem] -translate-x-1/2 rounded-full bg-ozora-turquoise/[0.06] blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl">
        <div className={`flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between ${catalog || shop ? 'max-md:flex-row max-md:items-center max-md:justify-between max-md:gap-2.5 max-md:pb-3' : ''}`}>
          <h1 className={`font-display text-4xl font-bold tracking-tight text-ozora-cream md:text-5xl ${catalog || shop ? 'max-md:min-w-0 max-md:text-2xl max-md:leading-tight' : ''}`}>{tabLabel(language, tab)}</h1>
          {action}
        </div>
        {children}
      </div>
    </main>
  );
}
