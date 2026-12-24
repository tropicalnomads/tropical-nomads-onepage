import { redirect } from 'next/navigation';
import { loadBookingsScene, requireBookingsAdmin } from '../../../src/bookings-actions';
import { todayIso, yearFrom } from '../../../src/bookings-format';
import { PartyCalendar } from '../../../src/components/PartyCalendar';

export const dynamic = 'force-dynamic';

export default async function PartiesPage({ searchParams }: { searchParams: Promise<{ year?: string; notice?: string; added?: string; updated?: string }> }) {
  await requireBookingsAdmin();
  const scene = await loadBookingsScene();
  if (!scene) {
    redirect('/');
  }
  const query = await searchParams;
  const today = todayIso();
  return (
    <PartyCalendar
      parties={scene.parties}
      leads={scene.desk.contactLeads ?? []}
      version={scene.desk.version}
      year={yearFrom(query.year, today)}
      notice={query.notice}
      added={query.added}
      updated={query.updated}
    />
  );
}
