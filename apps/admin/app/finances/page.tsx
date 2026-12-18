import { redirect } from 'next/navigation';
import { loadAdminEventList } from '@web/admin/actions';
import { loadAllOrders } from '@web/orders/load';
import { FinanceHome } from '../../src/components/FinanceHome';
import { buildFinanceYear, financeCity, financeScope, financeView, ticketHeadsByParty } from '../../src/finance-year';
import { loadProductionList, syncSheetShowNames } from '../../src/production-actions';
import { namedParties } from '../../src/show-names';
import { readStaff } from '../../src/staff';
import { sheetOverview } from 'tropical-nomads-api/sheet-overview';
import { chooseYear, requestedYear, startYear, withRecordedCrowd, yearsOf } from '../../src/year-board';

export const dynamic = 'force-dynamic';

export default async function FinancesPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string | string[]; scope?: string | string[]; city?: string | string[]; view?: string | string[] }>;
}) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const params = await searchParams;
  const now = new Date();
  const [parties, orders, loadedProductions] = await Promise.all([
    loadAdminEventList(),
    loadAllOrders(),
    loadProductionList(),
  ]);
  const productions = (await syncSheetShowNames(loadedProductions, namedParties(parties))).map((production) => withRecordedCrowd(production, sheetOverview));
  const years = yearsOf([
    ...parties.flatMap((party) => {
      const year = startYear(party.event.dateStart);
      return year === undefined ? [] : [year];
    }),
    ...productions.flatMap((production) => {
      const year = startYear(production.dateStart);
      return year === undefined ? [] : [year];
    }),
  ]);
  const year = chooseYear(years, requestedYear(params.year), now.getUTCFullYear());
  const heads = ticketHeadsByParty(orders);
  const report = buildFinanceYear({
    year,
    now,
    scope: financeScope(params.scope),
    shows: productions.map((production) => ({
      production,
      href: production.partyId === undefined ? `/production/${production.id}?part=costs` : `/admin/events/${production.partyId}?part=costs`,
      orderHeads: production.partyId === undefined ? 0 : heads.get(production.partyId) ?? 0,
    })),
  });
  const city = financeCity(params.city);
  return <FinanceHome years={years.length === 0 ? [year] : years} report={report} city={city} view={financeView(params.view, city)} />;
}
