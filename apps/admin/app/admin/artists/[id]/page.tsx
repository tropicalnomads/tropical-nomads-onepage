import { artistEventHistory } from '@web/artists/events';
import { loadArtistProfiles } from '@web/artists/load';
import { readPublishedJson } from '@web/published-json';
import { notFound, redirect } from 'next/navigation';
import { artistParties, samePartyDay, type ArtistParty } from '../../../../src/artist-history';
import { ArtistRecord } from '../../../../src/components/ArtistRecord';
import { loadProductionList } from '../../../../src/production-actions';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function ArtistAdminPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const { id } = await params;
  const artists = await loadArtistProfiles();
  const artist = artists.find((item) => item.id === id);
  if (!artist) {
    notFound();
  }
  const shows = await loadProductionList();
  const played = artistParties(shows, artist, artists);
  const linked = new Set(shows.flatMap((show) => (show.partyId ? [show.partyId] : [])));
  let published: ArtistParty[] = [];
  try {
    const history = artistEventHistory(await readPublishedJson('/events'), artist.name, new Date());
    published = [...history.upcoming, ...history.past].flatMap((event) => linked.has(event.id) || played.some((party) => samePartyDay(party, event)) ? [] : [{
      id: event.id,
      title: event.title,
      date: event.date,
      place: event.place,
      sets: event.stageNames.map((stage) => ({ stage, startsAt: '' })),
      href: `/admin/events/${event.id}?${new URLSearchParams({ part: 'lineup', artist: `artist:${artist.id}` })}`,
    }]);
  } catch {
    published = [];
  }
  const parties = [...played, ...published].sort((left, right) => right.date.localeCompare(left.date) || left.title.localeCompare(right.title));
  return <ArtistRecord artist={artist} parties={parties} editing={(await searchParams).edit === '1'} />;
}
