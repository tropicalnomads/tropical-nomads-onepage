'use client';

import { LoaderCircle } from 'lucide-react';
import { PendingStatus } from '@web/components/admin/RequestPending';
import { useLanguage } from '@web/i18n/provider';

export { PendingIcon, PendingLabel, PendingStatus, useDelayedPending } from '@web/components/admin/RequestPending';

export function AdminLoading({ label, compact = false }: { label?: string; compact?: boolean } = {}) {
  const { language } = useLanguage();
  const text = label ?? (language === 'pt' ? 'A carregar…' : 'Loading…');
  return (
    <div data-admin-route-loading className={`admin-pending-reveal mx-auto w-full max-w-7xl space-y-4 px-4 sm:px-7 ${compact ? 'py-4' : 'py-6 sm:py-9'}`}>
      <PendingStatus pending label={text} />
      <div aria-hidden="true" className="flex items-center gap-2 text-sm font-semibold text-ozora-cream">
        <LoaderCircle size={18} className="shrink-0 text-ozora-turquoise motion-safe:animate-spin" />{text}
      </div>
      <div aria-hidden="true" className="space-y-3">
        <div className="h-16 rounded-2xl border border-white/10 bg-white/5 sm:h-24" />
        <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-3'}`}>
          <div className="h-16 rounded-2xl border border-white/10 bg-white/5 sm:h-24" />
          <div className="h-16 rounded-2xl border border-white/10 bg-white/5 sm:h-24" />
          {!compact ? <div className="hidden h-24 rounded-2xl border border-white/10 bg-white/5 sm:block" /> : null}
        </div>
      </div>
    </div>
  );
}
