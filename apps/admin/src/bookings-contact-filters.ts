import { instagramProfileUrl, type ContactLead, type SceneParty } from 'tropical-nomads-shared';

export const contactFilters = ['all', 'has', 'missing-email', 'missing-instagram', 'review'] as const;
export type ContactFilter = (typeof contactFilters)[number];

export function partyMatchesContactFilter(
  party: SceneParty,
  filter: ContactFilter,
  leads: readonly ContactLead[],
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'has':
      return Boolean(party.contact?.email || instagramProfileUrl(party.contact?.instagram ?? ''));
    case 'missing-email':
      return party.relationship === 'imported' && !party.contact?.email;
    case 'missing-instagram':
      return party.relationship === 'imported' && !instagramProfileUrl(party.contact?.instagram ?? '');
    case 'review':
      return leads.some((lead) => lead.partyId === party.id);
    default: {
      const unexpected: never = filter;
      return unexpected;
    }
  }
}
