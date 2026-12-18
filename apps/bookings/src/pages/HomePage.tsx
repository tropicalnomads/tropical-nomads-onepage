import { useEffect, useMemo, useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { HeroSection } from '@/components/HeroSection';
import { TickerStrip } from '@/components/TickerStrip';
import { ArtistCard } from '@/components/ArtistCard';
import { EventsSection } from '@/components/EventsSection';
import { SocialLinks } from '@/components/SocialLinks';
import { ContactSection } from '@/components/ContactSection';
import { getFounders, loadRoster, type Artist } from '@/lib/roster';
import { loadSocialLinks, type SocialLink } from '@/lib/data';
import { useI18n } from '@/i18n/I18nProvider';


export function HomePage(): JSX.Element {
  const { t } = useI18n();
  const [artists, setArtists] = useState<Artist[]>([]);
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);

  useEffect(() => {
    let active = true;

    async function run(): Promise<void> {
      const [roster, socials] = await Promise.all([loadRoster(), loadSocialLinks()]);
      if (!active) {
        return;
      }
      setArtists(roster);
      setSocialLinks(socials);
    }

    run().catch(() => {
      // Network/parse failures leave the page with empty sections rather than crashing.
    });

    return () => {
      active = false;
    };
  }, []);

  const featured = useMemo(() => getFounders(artists), [artists]);

  return (
    <main>
      <HeroSection />
      <TickerStrip artists={artists} />

      <section id="roster-preview" className="px-5 py-8 md:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ozora-turquoise">
                {t.rosterEyebrow}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-ozora-cream md:text-3xl">
                {t.rosterTitle}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-ozora-cream/75">{t.rosterSubtitle}</p>
            </div>
            <Link
              to="/artists"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-ozora-cream transition hover:border-ozora-yellow hover:text-ozora-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ozora-yellow"
            >
              {t.seeFullRoster}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((artist, index) => (
              <ArtistCard key={artist.slug} artist={artist} index={index} />
            ))}
          </div>
        </div>
      </section>

      <EventsSection />
      <SocialLinks links={socialLinks} />
      <ContactSection artists={artists} />
    </main>
  );
}
