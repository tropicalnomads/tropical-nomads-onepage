import { artistEventHistory } from '@web/artists/events';
import { loadArtistProfiles } from '@web/artists/load';
import { readPublishedJson } from '@web/published-json';
import { artistIdFromName } from 'tropical-nomads-shared';
import { redirect } from 'next/navigation';
import { artistParties, samePartyDay, type ArtistParty } from '../../../../src/artist-history';
import { ArtistRecord } from '../../../../src/components/ArtistRecord';
import { lineupAct } from '../../../../src/lineup-artists';
import { loadProductionList } from '../../../../src/production-actions';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function GuestArtistPage({ searchParams }: { searchParams: Promise<{ name?: string }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const name = ((await searchParams).name ?? '').trim();
  if (name === '') {
    redirect('/admin/artists');
  }
  const artists = await loadArtistProfiles();
  const existing = artists.find((artist) => artist.id === artistIdFromName(name) || artist.name.localeCompare(name, undefined, { sensitivity: 'accent' }) === 0);
  if (existing) {
    redirect(`/admin/artists/${existing.id}`);
  }
  const artist = { id: '', name, country: '', genres: [], bio: '', soundcloud: '', instagram: '', website: '' };
  const shows = await loadProductionList();
  const played = artistParties(shows, artist, artists);
  const guestKey = lineupAct(name, []).key;
  let published: ArtistParty[] = [];
  try {
    const history = artistEventHistory(await readPublishedJson('/events'), name, new Date());
    published = [...history.upcoming, ...history.past].flatMap((event) => played.some((party) => samePartyDay(party, event)) ? [] : [{
      id: event.id,
      title: event.title,
      date: event.date,
      place: event.place,
      sets: event.stageNames.map((stage) => ({ stage, startsAt: '' })),
      href: `/admin/events/${event.id}?${new URLSearchParams({ part: 'lineup', artist: guestKey })}`,
    }]);
  } catch {
    published = [];
  }
  const parties = [...played, ...published].sort((left, right) => right.date.localeCompare(left.date) || left.title.localeCompare(right.title));
  return <ArtistRecord artist={artist} parties={parties} />;
}
