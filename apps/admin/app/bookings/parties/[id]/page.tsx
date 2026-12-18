import { notFound, redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../../src/bookings-actions';
import { PartyDesk } from '../../../../src/components/BookingDesk';

export const dynamic = 'force-dynamic';

export default async function PartyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const { id } = await params;
  const party = scene.parties.find((item) => item.id === id);
  if (!party) {
    notFound();
  }
  const query = await searchParams;
  return <PartyDesk party={party} version={scene.desk.version} notice={query.notice} />;
}
