import type { JSX } from 'react';
import type { ArtistAct } from '@/lib/roster';
import { useI18n } from '@/i18n/I18nProvider';

interface ActBadgeProps {
  act: ArtistAct;
}

export function ActBadge({ act }: ActBadgeProps): JSX.Element {
  const { t } = useI18n();

  if (act === 'live') {
    return (
      <span className="inline-flex items-center rounded-full border border-ozora-yellow/40 bg-ozora-yellow/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ozora-yellow">
        {t.badgeLive}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ozora-cream/70">
      {t.badgeDj}
    </span>
  );
}
