'use client';

import { useLanguage } from '@web/i18n/provider';
import { AdminLoading } from '../../../src/components/AdminPending';

export default function Loading() {
  const { language } = useLanguage();
  return <AdminLoading compact label={language === 'pt' ? 'Carregando a loja…' : 'Loading Shop…'} />;
}
