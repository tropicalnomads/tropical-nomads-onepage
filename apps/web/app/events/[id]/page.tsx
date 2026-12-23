import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { EventDetails } from '../../../src/components/home/EventDetails';
import { loadArtistProfiles } from '../../../src/artists/load';
import { loadPublicEvent } from '../../../src/events/load';
import { eventsItemList, jsonLdText, seoEventsFromHome } from '../../../src/seo/jsonld';
import { indexRobots } from '../../../src/seo/copy';
import { absoluteAsset, siteOrigin } from '../../../src/seo/urls';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const event = await loadPublicEvent(id);
  if (!event) {
    return {};
  }
  const description = event.description ?? `${event.title} in ${event.city}, ${event.country}.`;
  const url = `${siteOrigin}/events/${encodeURIComponent(event.slug)}`;
  const image = event.schemaImage ? absoluteAsset(event.schemaImage) : undefined;
  return {
    title: `${event.title} | Tropical Nomads`,
    description,
    robots: indexRobots,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      title: event.title,
      description,
      url,
      ...(image ? { images: [{ url: image, alt: event.title }] } : {}),
    },
  };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [event, artists] = await Promise.all([loadPublicEvent(id), loadArtistProfiles()]);
  if (!event) {
    notFound();
  }
  if (event.slug !== id) {
    redirect(`/events/${encodeURIComponent(event.slug)}`);
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(eventsItemList(seoEventsFromHome([event]))) }} />
      <EventDetails event={event} artistIds={artists.map((artist) => artist.id)} />
    </>
  );
}
