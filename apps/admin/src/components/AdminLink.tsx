'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';
import { useLanguage } from '@web/i18n/provider';
import { PendingStatus } from './AdminPending';

function NavigationHint() {
  const { pending } = useLinkStatus();
  const { language } = useLanguage();
  return (
    <>
      {pending ? <span data-admin-link-pending aria-hidden="true" className="admin-pending-reveal" /> : null}
      <PendingStatus pending={pending} label={language === 'pt' ? 'A carregar…' : 'Loading…'} />
    </>
  );
}

// Admin pages can be dynamic and some ensure operational records on load.
// Load them on intent; do not prefetch every row in the dashboards.
export function AdminLink({ children, className, ...props }: Omit<ComponentProps<typeof Link>, 'prefetch'>) {
  return (
    <Link {...props} className={className ? `admin-link ${className}` : 'admin-link'} prefetch={false}>
      {children}
      <NavigationHint />
    </Link>
  );
}
