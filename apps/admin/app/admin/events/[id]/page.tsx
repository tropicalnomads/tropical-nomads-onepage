import { eventRoster } from 'tropical-nomads-api/check-in';
import { assignEventSlugs, loteOffers, readTicketOffers } from 'tropical-nomads-shared';
import { adminActor, loadAdminEventList } from '@web/admin/actions';
import { buildEventDashboard } from '@web/admin/event-dashboard';
import { eventPhase } from '@web/admin/event-board';
import { participantRows, type ParticipantRow } from '@web/admin/event-participants';
import { eventValues, guestListFields } from '@web/admin/values';
import { ensuredGuestLists } from '@web/check-in/actions';
import { loadArtistProfiles } from '@web/artists/load';
import { loadVenues } from '@web/venues/load';
import { AdminEventForm } from '@web/components/AdminEventForm';
import { AdminDenied } from '@web/components/AdminEventList';
import { loadTicketSales } from '@web/events/load';
import { loadAllOrders } from '@web/orders/load';
import { adminOrderCards } from '@web/orders/present';
import { loadSnapshot } from '@web/remote-store';
import { redirect } from 'next/navigation';
import { PortariaInvites } from '../../../../src/components/PortariaInvites';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';

export default async function EditAdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await readStaff();
  if (staff === 'signed-out') {
    redirect('/account/sign-in');
  }
  if (staff === 'denied' || staff.role === 'door') {
    redirect('/');
  }
  const actor = await adminActor();
  if (!actor) {
    return <AdminDenied />;
  }
  const { id } = await params;
  const parties = await loadAdminEventList();
  const party = parties.find((item) => item.id === id);
  if (!party) {
    return <AdminDenied />;
  }
  const publicSlug =
    assignEventSlugs(
      parties.map((item) => {
        const slug = item.event.slug?.trim() ?? '';
        return { id: item.id, title: item.event.title, ...(slug === '' ? {} : { slug }) };
      }),
    ).get(party.id) ?? party.id;
  const [sales, lists, artists, venues, orders, snapshot] = await Promise.all([
    loadTicketSales(),
    party.event.external === true ? Promise.resolve([]) : ensuredGuestLists(party.id, actor),
    loadArtistProfiles(),
    loadVenues(),
    loadAllOrders(),
    loadSnapshot().catch(() => undefined),
  ]);
  let participants: ParticipantRow[] = [];
  if (snapshot) {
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
  return (
    <>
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
      />
      <PortariaInvites partyId={party.id} published={party.publication === 'published'} invites={invites} />
    </>
  );
}
