import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { PartyDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function NewPartyPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const query = await searchParams;
  return <PartyDesk version={scene.desk.version} notice={query.notice} />;
}
