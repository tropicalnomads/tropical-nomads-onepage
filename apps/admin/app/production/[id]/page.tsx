import { redirect } from 'next/navigation';
import { sheetOverview } from 'tropical-nomads-api/sheet-overview';
import { DoorBreakEven } from '../../../src/components/DoorBreakEven';
import { BalancesPanel, CostsPanel, LineupPanel } from '../../../src/components/EventPanels';
import { LogisticsPanel } from '../../../src/components/LogisticsPanel';
import { TasksPanel } from '../../../src/components/TasksPanel';
import { EventOverview } from '../../../src/components/EventOverview';
import { doorBreakEvenInput } from '../../../src/door-break-even-input';
import { EventWorkspace } from '../../../src/components/EventWorkspace';
import { eventPart as readEventPart } from '../../../src/event-parts';
import { loadArtistProfiles } from '@web/artists/load';
import { loadProductionList } from '../../../src/production-actions';
import { readStaff } from '../../../src/staff';
import { withRecordedCrowd } from '../../../src/year-board';

export const dynamic = 'force-dynamic';

export default async function ProductionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ part?: string; section?: string; artist?: string; notice?: string }>;
}) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role !== 'admin') {
    redirect('/');
  }
  const { id } = await params;
  const query = await searchParams;
  const part = readEventPart(query.part ?? query.section);
  const production = (await loadProductionList()).find((item) => item.id === id);
  if (!production) {
    redirect('/');
  }
  if (production.partyId) {
    redirect(`/admin/events/${production.partyId}?${new URLSearchParams({ part, ...(query.artist ? { artist: query.artist } : {}), ...(query.notice ? { notice: query.notice } : {}) })}`);
  }
  const artists = part === 'lineup' || part === 'logistics' ? await loadArtistProfiles() : [];
  const base = `/production/${production.id}`;
  return (
    <EventWorkspace part={part} base={base} title={production.title} when={production.dateStart.slice(0, 10)} place={[production.venueName, production.city].filter((item) => item !== '').join(', ')} partySections={false}>
      {part === 'dashboard' ? <EventOverview production={withRecordedCrowd(production, sheetOverview)} base={base} /> : null}
      {part === 'lineup' ? (
        <LineupPanel production={production} returnTo={base} bookingKey={query.artist} notice={query.notice} artists={artists.map(({ id, name, country, isoCountry, flag, genres }) => ({
          id, name, country, genres, ...(isoCountry ? { isoCountry } : {}), ...(flag ? { flag } : {}),
        }))} />
      ) : null}
      {part === 'sales' ? <DoorBreakEven {...doorBreakEvenInput(production)} /> : null}
      {part === 'costs' ? <CostsPanel key={production.id} production={production} /> : null}
      {part === 'balances' ? <BalancesPanel key={production.id} production={production} /> : null}
      {part === 'tasks' ? <TasksPanel production={production} returnTo={base} notice={query.notice} /> : null}
      {part === 'logistics' ? <LogisticsPanel production={production} returnTo={base} partyDate={production.dateStart} notice={query.notice} artists={artists.map(({ id: artistId, name, country, isoCountry, flag, genres }) => ({
        id: artistId, name, country, genres, ...(isoCountry ? { isoCountry } : {}), ...(flag ? { flag } : {}),
      }))} /> : null}
    </EventWorkspace>
  );
}
