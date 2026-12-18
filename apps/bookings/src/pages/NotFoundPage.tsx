import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { useI18n } from '@/i18n/I18nProvider';

export function NotFoundPage(): JSX.Element {
  const { t } = useI18n();
  return (
    <main className="px-5 py-16 md:px-8">
      <div className="mx-auto max-w-3xl">
        <EmptyState title={t.notFoundTitle} description={t.notFoundBody} />
        <div className="mt-6 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink transition hover:bg-ozora-coral"
          >
            {t.backHome}
          </Link>
        </div>
      </div>
    </main>
  );
}
