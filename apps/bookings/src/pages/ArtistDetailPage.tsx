import { useEffect, useMemo, useState, type JSX } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Facebook,
  Globe2,
  Instagram,
  Music,
  Send,
  Youtube,
} from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { ActBadge } from '@/components/ActBadge';
import { CountryFlag } from '@/components/CountryFlag';
import {
  artistInitials,
  findArtistBySlug,
  loadRoster,
  localize,
  sortContentLinksByDate,
  type Artist,
  type ArtistLinks,
} from '@/lib/roster';
import { useI18n } from '@/i18n/I18nProvider';

type DetailTab = 'about' | 'mixes' | 'pressKit';

type LinkKey = keyof ArtistLinks;

interface PlatformLink {
  key: LinkKey;
  labelKey:
    | 'linkInstagram'
    | 'linkFacebook'
    | 'linkSoundcloud'
    | 'linkMixcloud'
    | 'linkYoutube'
    | 'linkSpotify'
    | 'linkBeatport'
    | 'linkBandcamp'
    | 'linkTiktok'
    | 'linkPressKit';
  icon: JSX.Element;
}

const PLATFORM_LINKS: ReadonlyArray<PlatformLink> = [
  { key: 'instagram', labelKey: 'linkInstagram', icon: <Instagram size={15} aria-hidden="true" /> },
  { key: 'facebook', labelKey: 'linkFacebook', icon: <Facebook size={15} aria-hidden="true" /> },
  { key: 'soundcloud', labelKey: 'linkSoundcloud', icon: <Music size={15} aria-hidden="true" /> },
  { key: 'mixcloud', labelKey: 'linkMixcloud', icon: <Music size={15} aria-hidden="true" /> },
  { key: 'youtube', labelKey: 'linkYoutube', icon: <Youtube size={15} aria-hidden="true" /> },
  { key: 'spotify', labelKey: 'linkSpotify', icon: <Music size={15} aria-hidden="true" /> },
  { key: 'beatport', labelKey: 'linkBeatport', icon: <Music size={15} aria-hidden="true" /> },
  { key: 'bandcamp', labelKey: 'linkBandcamp', icon: <Music size={15} aria-hidden="true" /> },
  { key: 'tiktok', labelKey: 'linkTiktok', icon: <Music size={15} aria-hidden="true" /> },
  { key: 'pressKit', labelKey: 'linkPressKit', icon: <Send size={15} aria-hidden="true" /> },
];

export function ArtistDetailPage(): JSX.Element {
  const { t, language } = useI18n();
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [artists, setArtists] = useState<Artist[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<DetailTab>('about');

  useEffect(() => {
    let active = true;
    loadRoster()
      .then((roster) => {
        if (active) {
          setArtists(roster);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const artist = useMemo(
    () => (slug ? findArtistBySlug(artists, slug) : undefined),
    [artists, slug],
  );

  if (loaded && !artist) {
    return (
      <main className="px-5 py-16 md:px-8">
        <div className="mx-auto max-w-3xl">
          <EmptyState title={t.artistNotFoundTitle} description={t.artistNotFoundBody} />
          <div className="mt-6 text-center">
            <Link
              to="/artists"
              className="inline-flex items-center gap-2 rounded-full bg-ozora-yellow px-4 py-2 text-sm font-bold text-ozora-ink transition hover:bg-ozora-coral"
            >
              {t.backToRoster}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!artist) {
    return <main className="px-5 py-16 md:px-8" aria-busy="true" />;
  }

  const availableLinks = PLATFORM_LINKS.filter((link) => Boolean(artist.links[link.key]));
  const releases = sortContentLinksByDate(artist.releases);

  const tabs: ReadonlyArray<{ id: DetailTab; label: string }> = [
    { id: 'about', label: t.aboutTab },
    { id: 'mixes', label: t.mixesTab },
    { id: 'pressKit', label: t.pressKitTab },
  ];

  const renderTab = (): JSX.Element => {
    switch (tab) {
      case 'about':
        return (
          <div>
            <h2 className="text-lg font-bold text-ozora-cream">{t.aboutHeading}</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-ozora-cream/80">
              {localize(artist.bio, language)
                .split(/\n{2,}/)
                .map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
            </div>
          </div>
        );
      case 'mixes':
        return (
          <div>
            <h2 className="text-lg font-bold text-ozora-cream">{t.mixesHeading}</h2>
            {artist.sets?.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {artist.sets.map((set) => (
                  <a
                    key={set.href}
                    href={set.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="group flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-semibold text-ozora-cream transition hover:border-ozora-yellow/70 hover:text-ozora-yellow"
                  >
                    <span>
                      {set.label}
                      {set.badge ? (
                        <span className="ml-2 rounded-full bg-ozora-coral px-2 py-0.5 text-[9px] font-black text-ozora-ink">
                          {set.badge}
                        </span>
                      ) : null}
                    </span>
                    <Youtube size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-ozora-cream/70">{t.mixesComingSoon}</p>
            )}
          </div>
        );
      case 'pressKit':
        return (
          <div>
            <h2 className="text-lg font-bold text-ozora-cream">{t.pressKitHeading}</h2>
            {releases.length ? (
              <div className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ozora-turquoise">
                  {t.releasesHeading}
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {releases.map((release) => (
                    <a
                      key={release.href}
                      href={release.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="group flex items-center gap-4 overflow-hidden rounded-xl border border-white/10 bg-white/5 p-3 text-sm font-semibold text-ozora-cream transition hover:border-ozora-yellow/70 hover:text-ozora-yellow"
                    >
                      {release.image ? (
                        <img
                          src={release.image}
                          alt=""
                          className="h-16 w-16 shrink-0 rounded-lg object-cover"
                        />
                      ) : null}
                      <span className="flex-1">
                        {release.label}
                        {release.badge ? (
                          <span className="mt-1 block text-[9px] font-black uppercase tracking-[0.14em] text-ozora-coral">
                            {release.badge}
                          </span>
                        ) : null}
                      </span>
                      <ExternalLink size={16} className="shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            {artist.projects?.length ? (
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-ozora-turquoise">
                  {t.projectsHeading}
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {artist.projects.map((project) => (
                    <a
                      key={project.href}
                      href={project.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-ozora-cream/85 transition hover:border-ozora-yellow hover:text-ozora-yellow"
                    >
                      {project.label}
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            {!artist.releases?.length && !artist.projects?.length && !artist.links.pressKit ? (
              <p className="mt-3 text-sm text-ozora-cream/70">{t.pressKitComingSoon}</p>
            ) : null}
          </div>
        );
      default: {
        const exhaustiveCheck: never = tab;
        return exhaustiveCheck;
      }
    }
  };

  return (
    <main className="px-5 py-10 md:px-8">
      <div className="mx-auto max-w-4xl">
        <Link
          to="/artists"
          className="inline-flex items-center gap-2 text-sm font-medium text-ozora-cream/70 transition hover:text-ozora-cream"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t.backToRoster}
        </Link>

        <div className="mt-6 flex flex-col gap-5 border-b border-white/10 pb-8 sm:flex-row sm:items-center">
          {artist.image ? (
            <img
              src={artist.image}
              alt={`${artist.name} portrait`}
              className="h-24 w-24 shrink-0 rounded-full border border-white/15 object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-ozora-turquoise/50 to-ozora-pink/40 text-3xl font-black text-ozora-cream"
            >
              {artistInitials(artist.name)}
            </span>
          )}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ozora-yellow">
                {artist.tier === 'founder' ? t.founderBadge : artist.role}
              </p>
              <ActBadge act={artist.act} />
            </div>
            <h1 className="mt-1 flex items-center gap-3 text-3xl font-black text-ozora-cream md:text-4xl">
              {artist.name}
              <CountryFlag isoCountry={artist.isoCountry} className="h-5 w-7 md:h-6 md:w-8" />
            </h1>
            <p className="mt-2 text-sm uppercase tracking-[0.1em] text-ozora-cream/60">
              {artist.genres.join(' · ')}
            </p>

            {availableLinks.length > 0 || artist.website ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {artist.website ? (
                  <a
                    href={artist.website}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ozora-cream/85 transition hover:border-ozora-yellow hover:text-ozora-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
                  >
                    <Globe2 size={15} aria-hidden="true" />
                    {t.linkWebsite}
                  </a>
                ) : null}
                {availableLinks.map((link) => (
                  <a
                    key={link.key}
                    href={artist.links[link.key]}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-ozora-cream/85 transition hover:border-ozora-yellow hover:text-ozora-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
                  >
                    {link.icon}
                    {t[link.labelKey]}
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col gap-2">
            <button
              type="button"
              onClick={() =>
                navigate({ pathname: '/', search: `?artist=${artist.slug}`, hash: '#contact' })
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-ozora-yellow px-5 py-3 text-sm font-bold text-ozora-ink transition hover:bg-ozora-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
            >
              <Send size={16} aria-hidden="true" />
              {t.bookThisArtist}
            </button>
            {artist.links.pressKit ? (
              <a
                href={artist.links.pressKit}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-ozora-yellow/60 px-5 py-3 text-sm font-bold text-ozora-yellow transition hover:border-ozora-coral hover:text-ozora-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
              >
                <Download size={16} aria-hidden="true" />
                {t.downloadPressKit}
              </a>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex gap-2 border-b border-white/10">
          {tabs.map((option) => {
            const active = tab === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setTab(option.id)}
                aria-pressed={active}
                className={`-mb-px border-b-2 px-2 py-3 text-sm font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none ${
                  active
                    ? 'border-ozora-yellow text-ozora-yellow'
                    : 'border-transparent text-ozora-cream/55 hover:text-ozora-cream'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-6">{renderTab()}</div>
      </div>
    </main>
  );
}
