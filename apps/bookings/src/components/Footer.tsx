import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';

export function Footer(): JSX.Element {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <footer className="safe-bottom border-t border-white/10 px-5 py-8 text-center text-xs text-ozora-cream/70 md:px-8">
      <nav aria-label="Footer" className="mb-4 flex flex-wrap justify-center gap-2">
        <Link
          to="/"
          className="rounded-full px-3 py-1 transition hover:bg-white/10 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
        >
          {t.navHome}
        </Link>
        <Link
          to="/artists"
          className="rounded-full px-3 py-1 transition hover:bg-white/10 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
        >
          {t.navArtists}
        </Link>
        <button
          type="button"
          onClick={() => navigate({ pathname: '/', hash: '#contact' })}
          className="rounded-full px-3 py-1 transition hover:bg-white/10 hover:text-ozora-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-turquoise"
        >
          {t.navContact}
        </button>
      </nav>
      <p>
        <a
          href="https://www.tropical-nomads.com"
          target="_blank"
          rel="noreferrer noopener"
          className="font-semibold text-ozora-turquoise hover:text-ozora-yellow"
        >
          Tropical Nomads
        </a>{' '}
        - {t.footerTagline}
      </p>
      <p className="mt-1 text-ozora-cream/50">
        &copy; {new Date().getFullYear()} Tropical Nomads
      </p>
    </footer>
  );
}
