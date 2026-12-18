import { AdminHubPage } from '@web/components/AdminHubPage';
import { loadAdminEventList } from '@web/admin/actions';
import type { Production } from 'tropical-nomads-shared';
import { redirect } from 'next/navigation';
import { loadProductionList, syncSheetShowNames } from '../../../src/production-actions';
import { namedParties, showPlans } from '../../../src/show-names';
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
  const [loadedProductions, parties] = await Promise.all([loadProductionList(), loadAdminEventList()]);
  const names = namedParties(parties);
  const productions = await syncSheetShowNames(loadedProductions, names);
  const plans = new Map(showPlans(productions, parties).map((plan) => [plan.id, plan]));
  const archive = productions
    .flatMap((production) => {
      const plan = plans.get(production.id);
      if (plan?.listed !== true) {
        return [];
      }
      return [{
        id: production.id,
        title: plan.title,
        dateStart: production.dateStart,
        place: [production.venueName, production.city].filter((part) => part !== '').join(', '),
        lineup: lineupOf(production),
        ...(production.status === 'cancelled' ? { cancelled: true } : {}),
      }];
    })
    .sort((left, right) => right.dateStart.localeCompare(left.dateStart));
  return <AdminHubPage tab="events" archive={archive} />;
}
