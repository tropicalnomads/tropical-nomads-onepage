import { loadArtistProfiles } from '@web/artists/load';
import { redirect } from 'next/navigation';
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
  const artists = await loadArtistProfiles();
  return <ArtistDirectory artists={artists} startCreating={query.new === '1'} initialName={query.name ?? ''} />;
}
