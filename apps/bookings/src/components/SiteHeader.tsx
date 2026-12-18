import { Menu, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';
import type { TranslationDict } from '@/i18n/translations';
import { LanguageSelector } from '@/components/LanguageSelector';

interface NavItem {
  to?: string;
  hash?: string;
  href?: string;
  labelKey: keyof TranslationDict;
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: '/', labelKey: 'navHome' },
  { to: '/artists', labelKey: 'navArtists' },
  { href: 'https://www.tropical-nomads.com', labelKey: 'navEvents' },
  { to: '/', hash: '#contact', labelKey: 'navContact' },
];

const navLinkBase =
  'shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise';

export function SiteHeader(): JSX.Element {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const goToContact = (): void => {
    navigate({ pathname: '/', hash: '#contact' });
    setMenuOpen(false);
  };

  return (
    <header className="safe-top sticky top-0 z-40 border-b border-white/10 bg-ozora-navy/70 backdrop-blur-md">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3 md:px-8">
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow md:hidden"
          aria-label={t.homeAria}
        >
          <img
            src="/branding/tropical-bookings-logo-horizontal-white.png"
            alt="Tropical Nomads Bookings"
            className="h-7 w-auto object-contain"
          />
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-ozora-cream transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise md:hidden"
          aria-label={menuOpen ? t.closeMenuAria : t.openMenuAria}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
        >
          {menuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>

        <Link
          to="/"
          className="hidden shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow md:flex"
          aria-label={t.homeAria}
        >
          <img
            src="/branding/tropical-bookings-logo-horizontal-white.png"
            alt="Tropical Nomads Bookings"
            className="h-9 w-auto object-contain"
          />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const label = t[item.labelKey] as string;
            if (item.href) {
              return (
                <a
                  key={item.labelKey}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={`${navLinkBase} text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream`}
                >
                  {label}
                </a>
              );
            }
            if (item.hash) {
              return (
                <button
                  key={item.labelKey}
                  type="button"
                  onClick={goToContact}
                  className={`${navLinkBase} text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream`}
                >
                  {label}
                </button>
              );
            }
            return (
              <NavLink
                key={item.labelKey}
                to={item.to ?? '/'}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `${navLinkBase} ${
                    isActive
                      ? 'bg-white/10 text-ozora-cream'
                      : 'text-ozora-cream/80 hover:bg-white/10 hover:text-ozora-cream'
                  }`
                }
              >
                {label}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={goToContact}
            className="ml-1 inline-flex items-center gap-2 rounded-full bg-ozora-yellow px-4 py-1.5 text-sm font-bold text-ozora-ink transition hover:bg-ozora-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
          >
            <Ticket size={15} aria-hidden="true" />
            {t.bookNow}
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSelector />
        </div>
      </div>

      {menuOpen ? (
        <nav
          id="mobile-nav"
          aria-label="Primary mobile"
          className="flex flex-col gap-1 border-t border-white/10 bg-ozora-navy/95 px-5 py-3 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const label = t[item.labelKey] as string;
            const mobileClass =
              'rounded-lg px-3 py-2.5 text-left text-base font-medium text-ozora-cream/80 transition hover:bg-white/10 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise';
            if (item.href) {
              return (
                <a
                  key={item.labelKey}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={() => setMenuOpen(false)}
                  className={mobileClass}
                >
                  {label}
                </a>
              );
            }
            if (item.hash) {
              return (
                <button key={item.labelKey} type="button" onClick={goToContact} className={mobileClass}>
                  {label}
                </button>
              );
            }
            return (
              <NavLink
                key={item.labelKey}
                to={item.to ?? '/'}
                end={item.to === '/'}
                onClick={() => setMenuOpen(false)}
                className={mobileClass}
              >
                {label}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={goToContact}
            className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-ozora-yellow px-4 py-2.5 text-sm font-bold text-ozora-ink transition hover:bg-ozora-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
          >
            <Ticket size={16} aria-hidden="true" />
            {t.bookNow}
          </button>
        </nav>
      ) : null}
    </header>
  );
}
