import type { ManagedParty } from 'tropical-nomads-api/parties';

export const newEventTitle = 'New event';

export function untouchedEvent(party: ManagedParty): boolean {
  const venue: unknown = party.event.venue;
  const id = typeof venue === 'object' && venue !== null && 'id' in venue && typeof venue.id === 'string' ? venue.id : '';
  return party.origin === 'admin'
    && party.publication === 'draft'
    && party.event.title === newEventTitle
    && (party.event.description ?? '').trim() === ''
    && (party.event.cardArtists ?? []).length === 0
    && (!Array.isArray(party.event.offers) || party.event.offers.length === 0)
    && (id === '' || id === 'unassigned');
}
