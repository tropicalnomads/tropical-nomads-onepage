import { AdminHubPage } from '@web/components/AdminHubPage';
import { loadAdminEventList } from '@web/admin/actions';
import type { Production } from 'tropical-nomads-shared';
import { redirect } from 'next/navigation';
import { loadProductionList } from '../../../src/production-actions';
import { readStaff } from '../../../src/staff';

export const dynamic = 'force-dynamic';

function lineupOf(production: Production): string {
  const names: string[] = [];
  for (const stage of production.stages) {
    for (const slot of stage.slots) {
      const name = slot.artistName.trim();
      if (name === '' || /^(fim|end)$/i.test(name) || names.includes(name)) continue;
      names.push(name);
    }
  }
  return names.join(', ');
}

export default async function AdminEventsPage() {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const [productions, parties] = await Promise.all([loadProductionList(), loadAdminEventList()]);
  const partyIds = new Set(parties.map((party) => party.id));
  const archive = productions
    .filter((production) => production.partyId === undefined || !partyIds.has(production.partyId))
    .map((production) => ({
      id: production.id,
      title: production.title,
      dateStart: production.dateStart,
      place: [production.venueName, production.city].filter((part) => part !== '').join(', '),
      lineup: lineupOf(production),
    }))
    .sort((left, right) => right.dateStart.localeCompare(left.dateStart));
  return <AdminHubPage tab="events" archive={archive} />;
}
