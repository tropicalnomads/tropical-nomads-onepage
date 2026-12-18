import type { ManagedParty } from 'tropical-nomads-api/parties';
import { planShowLinks, type NamedParty, type NamedShow, type Production, type ShowNamePlan } from 'tropical-nomads-shared';

function cityOf(venue: unknown): string {
  if (typeof venue !== 'object' || venue === null || Array.isArray(venue)) {
    return '';
  }
  const city = (venue as { city?: unknown }).city;
  return typeof city === 'string' ? city : '';
}

export function namedParties(parties: readonly ManagedParty[]): NamedParty[] {
  return parties.map((party) => ({
    id: party.id,
    title: party.event.title,
    dateStart: party.event.dateStart,
    city: cityOf(party.event.venue),
    external: party.event.external === true,
  }));
}

export function namedShows(productions: readonly Production[]): NamedShow[] {
  return productions.map((show) => ({
    id: show.id,
    title: show.title,
    dateStart: show.dateStart,
    city: show.city,
    brand: show.brand,
    ...(show.partyId === undefined ? {} : { partyId: show.partyId }),
  }));
}

export function showPlans(productions: readonly Production[], parties: readonly ManagedParty[]): ShowNamePlan[] {
  return planShowLinks(namedShows(productions), namedParties(parties));
}
