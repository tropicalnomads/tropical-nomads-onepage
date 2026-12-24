import { instagramProfileUrl, organizerWebsiteUrl, publicHttpsUrl, type SceneParty } from 'tropical-nomads-shared';

export function importedPartyPath(id: string, editing = false): string {
  return `/bookings/parties/${encodeURIComponent(id)}${editing ? '?edit=1' : ''}`;
}

export function importedPartyLinks(party: Pick<SceneParty, 'id' | 'contact' | 'sourceUrl' | 'goabaseId'>) {
  const instagram = party.contact?.instagram?.trim() ?? '';
  const source = publicHttpsUrl(party.sourceUrl);
  const sourceHost = source ? new URL(source).hostname : '';
  const listing = sourceHost === 'www.goabase.net' || sourceHost === 'goabase.net'
    ? source
    : party.goabaseId && /^\d+$/.test(party.goabaseId)
      ? `https://www.goabase.net/party/${party.goabaseId}`
      : undefined;
  const email = party.contact?.email?.trim();
  return {
    listing,
    website: organizerWebsiteUrl(party.contact?.website ?? ''),
    instagram: instagramProfileUrl(instagram) ?? instagramProfileUrl(`@${instagram}`),
    email: email && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
      ? { address: email, href: `/bookings/mail?compose=1&party=${encodeURIComponent(party.id)}` }
      : undefined,
  };
}
