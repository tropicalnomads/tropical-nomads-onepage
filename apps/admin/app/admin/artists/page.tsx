import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
import { loadBookingsScene } from '../../../src/bookings-actions';
import { groupArtistCatalog } from '../../../src/bookings-roster';
import { ArtistDirectory } from '../../../src/components/ArtistDirectory';
import { readStaff } from '../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function ArtistsPage({ searchParams }: { searchParams: Promise<{ new?: string; name?: string }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const query = await searchParams;
  const [profiles, scene] = await Promise.all([loadArtistProfiles(), loadBookingsScene().catch(() => undefined)]);
  const artists = groupArtistCatalog(profiles, scene?.desk.tours ?? []);
  return <ArtistDirectory artists={artists} workspace="events" startCreating={query.new === '1'} initialName={query.name ?? ''} />;
}
