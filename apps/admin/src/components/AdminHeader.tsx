'use client';

import type { Locale } from 'tropical-nomads-shared';
import { shellText } from '@web/i18n/copy';
import { useLanguage } from '@web/i18n/provider';
import type { StaffRole } from '../staff';
import { leaveAction } from '../leave-action';

const labels: Record<Locale, { overview: string; events: string; artists: string; shop: string; orders: string; scan: string; signOut: string }> = {
  en: { overview: 'Overview', events: 'Events', artists: 'Artists', shop: 'Shop', orders: 'Orders', scan: 'Scan', signOut: 'Sign out' },
  pt: { overview: 'Visão', events: 'Eventos', artists: 'Artistas', shop: 'Loja', orders: 'Pedidos', scan: 'Validar', signOut: 'Sair' },
};

function linksFor(role: StaffRole | 'denied', text: (typeof labels)['en']): { href: string; label: string }[] {
  switch (role) {
    case 'admin':
      return [
        { href: '/', label: text.overview },
        { href: '/admin/events', label: text.events },
        { href: '/admin/artists', label: text.artists },
        { href: '/admin/shops', label: text.shop },
        { href: '/admin/orders', label: text.orders },
        { href: '/check-in', label: text.scan },
      ];
    case 'door':
      return [
        { href: '/', label: text.overview },
        { href: '/check-in', label: text.scan },
      ];
    case 'denied':
      return [];
    default: {
      const unexpected: never = role;
      return unexpected;
    }
  }
}

export function AdminHeader({ role }: { role: StaffRole | 'denied' }) {
  const { language } = useLanguage();
  const text = labels[language];
  const links = linksFor(role, text);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ozora-navy/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 md:px-8">
        <a href="/" className="font-display text-lg font-bold text-ozora-cream">
          {shellText(language, 'navAdmin')}
        </a>
        <nav className="flex flex-wrap items-center gap-1" aria-label={shellText(language, 'navAdmin')}>
          {links.map((link) => (
            <a key={link.href} href={link.href} className="rounded-full px-3 py-1.5 text-sm font-medium text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream">
              {link.label}
            </a>
          ))}
          <form action={leaveAction}>
            <button type="submit" className="rounded-full px-3 py-1.5 text-sm font-medium text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream">
              {text.signOut}
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
