'use client';

import { Download } from 'lucide-react';
import type { SocialPost } from 'tropical-nomads-shared';
import { useLanguage } from '@web/i18n/provider';
import { socialAction } from './SocialUI';

export function ExportSocialPostButton({ post }: { post: SocialPost }) {
  const { language } = useLanguage();
  const label = language === 'pt' ? 'Exportar post' : 'Export post';
  return (
    <a href={`/social/${encodeURIComponent(post.id)}/export`} download
      className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
      <Download size={16} aria-hidden="true" />{label}
    </a>
  );
}

export function ExportPartySocialButton({ partyId }: { partyId: string }) {
  const { language } = useLanguage();
  const label = language === 'pt' ? 'Exportar festa' : 'Export party';
  return (
    <a href={`/admin/events/${encodeURIComponent(partyId)}/export-social`} download
      className={`${socialAction} border-white/15 bg-white/5 text-ozora-cream hover:bg-white/10`}>
      <Download size={16} aria-hidden="true" />{label}
    </a>
  );
}
