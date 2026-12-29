import { eventRoster } from 'tropical-nomads-api/check-in';
import { checkInPartyIds } from 'tropical-nomads-api/tickets';
import { assignEventSlugs, formatMoney, loteOffers, readTicketOffers, type Production } from 'tropical-nomads-shared';
import { sheetOverview } from 'tropical-nomads-api/sheet-overview';
import { adminActor, loadAdminEventList } from '@web/admin/actions';
import { buildEventDashboard } from '@web/admin/event-dashboard';
import { wallClock } from '@web/admin/event-time';
import { eventPhase } from '@web/admin/event-board';
import { untouchedEvent } from '@web/admin/new-event-draft';
import { participantRows, type ParticipantRow } from '@web/admin/event-participants';
import { eventValues, guestListFields } from '@web/admin/values';
import { ensuredGuestLists, readGuestListsForParty } from '@web/check-in/actions';
import { loadArtistProfiles } from '@web/artists/load';
import { loadVenues } from '@web/venues/load';
import { AdminEventForm } from '@web/components/AdminEventForm';
import { AdminDenied } from '@web/components/AdminEventList';
import { loadTicketSales } from '@web/events/load';
import { loadAllOrders } from '@web/orders/load';
import { adminOrderCards } from '@web/orders/present';
import { currentAccounts, loadSnapshot } from '@web/remote-store';
import { redirect } from 'next/navigation';
import { PortariaInvites } from '../../../../src/components/PortariaInvites';
import { DoorTakings } from '../../../../src/components/DoorTakings';
import { DoorBreakEven } from '../../../../src/components/DoorBreakEven';
import { BalancesPanel, CostsPanel, LineupPanel } from '../../../../src/components/EventPanels';
import { LogisticsPanel } from '../../../../src/components/LogisticsPanel';
import { TasksPanel } from '../../../../src/components/TasksPanel';
import { EventOverview } from '../../../../src/components/EventOverview';
import { DeleteEventButton } from '../../../../src/components/DeleteEventButton';
import { EventPublicationButton } from '../../../../src/components/EventPublicationButton';
import { EventWorkspace } from '../../../../src/components/EventWorkspace';
import { EventSocialPanel } from '../../../../src/components/EventSocialPanel';
import { EventPromoLinks } from '../../../../src/components/EventPromoLinks';
import { loadDesignerInvites, loadSocialDesigners, loadSocialExtras, loadSocialPosts } from '../../../../src/social-actions';
import { ExternalTicketing } from '../../../../src/components/ExternalTicketing';
import { SalesWorkspace } from '../../../../src/components/SalesWorkspace';
import { withRecordedCrowd } from '../../../../src/year-board';
import { eventPart as readEventPart } from '../../../../src/event-parts';
import { recordedSalesReceipts } from '../../../../src/door-revenue';
import { doorBreakEvenInput } from '../../../../src/door-break-even-input';
import { lineupScheduleNames } from '../../../../src/lineup-artists';
import { ensureEventProduction } from '../../../../src/production-actions';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

function ticketMoney(production: Production): string | undefined {
  const inflows = production.lines.filter((line) => line.kind === 'inflow');
  const total = inflows.reduce((sum, line) => sum + (line.actualCents ?? 0), 0);
  if (total <= 0) {
    return undefined;
  }
  const eventbrite = inflows.filter((line) => line.channel === 'eventbrite').reduce((sum, line) => sum + (line.actualCents ?? 0), 0);
  const totalLabel = formatMoney(total, production.currency);
  if (eventbrite > 0 && eventbrite !== total) {
    return `${totalLabel} · Eventbrite ${formatMoney(eventbrite, production.currency)}`;
  }
  return totalLabel;
}

function recordedMoney(production: Production, soldOnSite: number): string | undefined {
  if (production.ticketing !== 'external' && soldOnSite > 0) {
    return undefined;
  }
  return ticketMoney(production);
}

export default async function EditAdminEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ part?: string; artist?: string; notice?: string }>;
}) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  if (staff.role === 'designer') {
    redirect('/social');
  }
  const actor = await adminActor();
  if (!actor) {
    return <AdminDenied />;
  }
  const { id } = await params;
  const query = await searchParams;
  const parties = await loadAdminEventList();
  const party = parties.find((item) => item.id === id);
  if (!party) {
    return <AdminDenied />;
  }
  const promoted = party.event.external === true;
  if (promoted && query.part !== undefined && query.part !== 'details') {
    redirect(`/admin/events/${party.id}?part=details`);
  }
  const part = readEventPart(query.part, promoted);
  const draftSetup = part === 'details' && !promoted && party.publication === 'draft';
  const publicSlug =
    assignEventSlugs(
      parties.map((item) => {
        const slug = item.event.slug?.trim() ?? '';
        return { id: item.id, title: item.event.title, ...(slug === '' ? {} : { slug }) };
      }),
    ).get(party.id) ?? party.id;
  const needsForm = part === 'details' || part === 'offers' || part === 'lists';
  const needsSales = part === 'dashboard' || part === 'offers' || part === 'sales' || part === 'lists';
  const needsOrders = part === 'dashboard' || part === 'sales';
  const needsSnapshot = part === 'dashboard' || part === 'sales' || part === 'door';
  const needsLists = !promoted && (part === 'dashboard' || part === 'sales' || part === 'lists');
  const needsArtists = part === 'details' || part === 'lineup' || part === 'offers' || part === 'lists' || part === 'logistics';
  const needsVenues = needsForm;
  const needsWallets = part === 'costs' || part === 'balances';
  const venue = party.event.venue;
  const city = typeof venue === 'object' && venue !== null && 'city' in venue && typeof venue.city === 'string' ? venue.city : '';
  const venueName = typeof venue === 'object' && venue !== null && 'name' in venue && typeof venue.name === 'string' ? venue.name : '';
  const [sales, lists, artists, venues, orders, snapshot, storedProduction, accounts] = await Promise.all([
    needsSales ? loadTicketSales() : Promise.resolve([]),
    !needsLists ? Promise.resolve([]) : part === 'lists' ? ensuredGuestLists(party.id, actor) : readGuestListsForParty(party.id, actor),
    needsArtists ? loadArtistProfiles() : Promise.resolve([]),
    needsVenues ? loadVenues() : Promise.resolve([]),
    needsOrders ? loadAllOrders() : Promise.resolve([]),
    needsSnapshot ? loadSnapshot().catch(() => undefined) : Promise.resolve(undefined),
    promoted ? Promise.resolve(undefined) : ensureEventProduction({
      partyId: party.id,
      title: party.event.title,
      dateStart: party.event.dateStart,
      city,
      venueName,
    }),
    needsWallets ? currentAccounts() : Promise.resolve(undefined),
  ]);
  let participants: ParticipantRow[] = [];
  if (snapshot && (part === 'dashboard' || part === 'sales')) {
    try {
      const roster = eventRoster(
        snapshot.accounts,
        snapshot.invites,
        lists,
        snapshot.tickets,
        snapshot.orders,
        snapshot.traces,
        snapshot.checkIns,
        actor,
        party.id,
        snapshot.eventIds,
      );
      participants = participantRows(
        roster.sold,
        roster.guests,
        snapshot.tickets
          .filter((ticket) => ticket.partyId === party.id)
          .map((ticket) => ({
            ticketId: ticket.id,
            name: ticket.ownerName?.trim() ?? '',
            email: ticket.ownerEmail?.trim() ?? '',
          })),
      );
    } catch {
      participants = [];
    }
  }
  const sold: Record<string, number> = {};
  for (const sale of sales) {
    if (sale.partyId === party.id) {
      sold[sale.offerName] = sale.sold;
    }
  }
  const dashboard = buildEventDashboard({
    partyId: party.id,
    offers: loteOffers(readTicketOffers(party.event.offers)),
    sold,
    orders: adminOrderCards(orders),
    now: new Date(),
    timeZone: party.event.timezone ?? '',
  });
  const invites = (snapshot?.invites ?? [])
    .filter((invite) => !invite.revoked && invite.partyIds.includes(party.id))
    .map((invite) => ({ id: invite.id, email: invite.email }));
  const production = storedProduction === undefined ? undefined : withRecordedCrowd(storedProduction, sheetOverview);
  const social = part === 'social'
    ? await Promise.all([
        loadSocialPosts([party.id], production?.id),
        loadSocialExtras(party.id),
        loadDesignerInvites(party.id),
        staff.role === 'admin' ? loadSocialDesigners() : [],
      ])
    : undefined;
  const walletAccounts = Object.fromEntries(
    (production?.wallets ?? []).flatMap((wallet) => {
      const profile = accounts?.profiles.find((item) => item.sub === wallet.userSub);
      return profile ? [[wallet.id, profile.username] as const] : [];
    }),
  );
  const base = `/admin/events/${party.id}`;
  const returnTo = base;
  const dateEnd = party.event.dateEnd ?? '';
  const closingTime = party.event.timezone ? wallClock(dateEnd, party.event.timezone).time : /^.+T(\d{2}:\d{2})/.exec(dateEnd)?.[1] ?? '';
  const publishedArtists = new Set(party.event.cardArtists ?? []);
  for (const stage of Array.isArray(party.event.stages) ? party.event.stages : []) {
    if (typeof stage !== 'object' || stage === null || !Array.isArray(stage.artists)) continue;
    for (const artist of stage.artists) {
      if (typeof artist?.name === 'string') publishedArtists.add(artist.name);
    }
  }
  const soldCount = Object.values(sold).reduce((sum, count) => sum + count, 0);
  const checkedIn = snapshot?.checkIns.filter((entry) => entry.partyId === party.id && entry.result === 'accepted').length;
  const money = production === undefined ? undefined : recordedMoney(production, soldCount);
  const lineupCatalog = artists.map(({ id: artistId, name, country, isoCountry, flag, genres }) => ({
    id: artistId, name, country, genres, ...(isoCountry ? { isoCountry } : {}), ...(flag ? { flag } : {}),
  }));
  const scheduledArtists = production ? lineupScheduleNames(production.stages, lineupCatalog).join('\n') : '';
  const form = (
    <AdminEventForm
      values={eventValues(party)}
      artists={artists}
      venues={venues}
      sold={sold}
      phase={eventPhase({ publication: party.publication, event: party.event })}
      initialGuestLists={guestListFields(
        lists.filter((list) => list.partyId === party.id),
        sold,
      )}
      dashboard={dashboard}
      participants={participants}
      publicSlug={publicSlug}
      embed={part === 'offers' ? 'offers' : part === 'lists' ? 'lists' : 'details'}
      sharedLineup={production !== undefined}
      scheduledArtists={scheduledArtists}
      lineupHref={!promoted && production ? `${base}?part=lineup` : undefined}
    />
  );
  const lineup = production ? (
    <LineupPanel
      production={production}
      returnTo={returnTo}
      closingTime={closingTime}
      publishedArtists={[...publishedArtists]}
      bookingKey={query.artist}
      notice={query.notice}
      artists={lineupCatalog}
    />
  ) : null;
  return (
    <EventWorkspace
      part={part}
      base={base}
      title={party.event.title}
      when={party.event.dateStart.slice(0, 10)}
      place={[venueName, city].filter((item) => item !== '').join(', ')}
      partySections
      promoted={promoted}
      status={party.publication === 'published' ? 'published' : 'draft'}
      draftSetup={draftSetup}
      newDraft={draftSetup && untouchedEvent(party)}
      actions={(
        <div className={`flex flex-wrap items-center gap-2 ${part === 'dashboard' || draftSetup ? 'max-md:grid max-md:w-full max-md:grid-cols-2 max-md:items-stretch max-md:[&>button]:justify-center max-md:[&>button]:rounded-xl max-md:[&>button]:px-2 max-md:[&>button]:text-center' : ''}`}>
          {promoted ? null : <EventPublicationButton eventId={party.id} title={party.event.title} publication={party.publication} />}
          <DeleteEventButton eventId={party.id} title={party.event.title} />
        </div>
      )}
    >
      {part === 'dashboard' && production ? (
        <EventOverview production={production} base={base} sold={soldCount} online={dashboard} {...(checkedIn === undefined ? {} : { checkedIn })} />
      ) : null}
      {part === 'details' ? (
        <>
          {form}
          <EventPromoLinks partyId={party.id} title={party.event.title} city={city} links={party.event.links} />
        </>
      ) : null}
      {part === 'lineup' ? lineup : null}
      {part === 'social' && social ? (
        <EventSocialPanel
          partyId={party.id}
          eventDate={(party.event.timezone ? wallClock(party.event.dateStart, party.event.timezone).date : '') || party.event.dateStart.slice(0, 10)}
          {...(production ? { production } : {})}
          posts={social[0].filter((post) => post.type !== 'tbt' && (post.partyId === party.id || (production && post.productionId === production.id)))}
          extras={social[1]}
          invites={social[2]}
          designers={social[3]}
          admin={staff.role === 'admin'}
        />
      ) : null}
      {part === 'offers' ? form : null}
      {part === 'sales' ? (
        <SalesWorkspace
          model={dashboard}
          participants={participants}
          eventId={party.id}
          slug={publicSlug}
          when={party.event.dateStart.slice(0, 10)}
          timeZone={party.event.timezone ?? ''}
          ticketing={production ? (
            <ExternalTicketing
              productionId={production.id}
              version={production.version}
              returnTo={returnTo}
              ticketing={production.ticketing ?? 'platform'}
              {...(production.ticketsSold === undefined ? {} : { ticketsSold: production.ticketsSold })}
              {...(production.attendance === undefined ? {} : { attendance: production.attendance })}
              {...(money === undefined ? {} : { money })}
              {...(query.notice ? { notice: query.notice } : {})}
            />
          ) : undefined}
          breakEven={production ? (
            <DoorBreakEven
              {...doorBreakEvenInput(production, { netSales: dashboard.netSales, tiers: dashboard.tickets })}
              {...recordedSalesReceipts(production.lines)}
            />
          ) : null}
        />
      ) : null}
      {part === 'lists' ? form : null}
      {part === 'door' ? (
        <div className="space-y-6">
          <PortariaInvites
            partyId={party.id}
            published={party.publication === 'published'}
            enabled={checkInPartyIds([{ ...party.event, id: party.id, publication: party.publication }], snapshot?.tickets ?? []).length > 0}
            invites={invites}
          />
          {production ? <DoorTakings production={production} base={base} notice={query.notice} eventDate={
            (party.event.timezone ? wallClock(party.event.dateStart, party.event.timezone).date : '') || party.event.dateStart.slice(0, 10)
          } /> : null}
        </div>
      ) : null}
      {part === 'costs' && production ? <CostsPanel key={production.id} production={production} walletAccounts={walletAccounts} /> : null}
      {part === 'balances' && production ? <BalancesPanel key={production.id} production={production} walletAccounts={walletAccounts} /> : null}
      {part === 'tasks' && production ? <TasksPanel production={production} returnTo={returnTo} notice={query.notice} /> : null}
      {part === 'logistics' && production ? <LogisticsPanel production={production} returnTo={returnTo} partyDate={(party.event.timezone ? wallClock(party.event.dateStart, party.event.timezone).date : '') || party.event.dateStart} notice={query.notice} artists={lineupCatalog} /> : null}
    </EventWorkspace>
  );
}
