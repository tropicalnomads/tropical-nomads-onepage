import {
  contactsFromText,
  instagramProfileUrl,
  isPublicHostname,
  pageContainsContact,
  type ContactLead,
  type SceneParty,
} from 'tropical-nomads-shared';
export interface ContactHuntQuery {
  title: string;
  organizer?: string;
  city: string;
  country: string;
  sourceUrl?: string;
}

export interface ContactHuntLead {
  partyId: string;
  sourceUrl: string;
  email?: string;
  instagram?: string;
}

export async function huntPartyContact(
  party: SceneParty,
  search: (query: ContactHuntQuery) => Promise<string[]>,
  fetchHtml: (url: string) => Promise<string> = fetchPublicHtml,
): Promise<ContactHuntLead | undefined> {
  const urls = await search({
    title: party.title,
    city: party.city,
    country: party.country,
    ...(party.organizer ? { organizer: party.organizer } : {}),
    ...(party.sourceUrl ? { sourceUrl: party.sourceUrl } : {}),
  });
  for (const sourceUrl of urls) {
    if (!sourceUrl.startsWith('https://')) {
      continue;
    }
    try {
      const page = await fetchHtml(sourceUrl);
      const found = contactsFromText(page);
      const verified = pageContainsContact(page, {
        ...(!party.contact?.email && found.email ? { email: found.email } : {}),
        ...(!instagramProfileUrl(party.contact?.instagram ?? '') && found.instagram ? { instagram: found.instagram } : {}),
      });
      if (verified.email || verified.instagram) {
        return {
          partyId: party.id,
          sourceUrl,
          ...(verified.email ? { email: verified.email } : {}),
          ...(verified.instagram ? { instagram: instagramProfileUrl(verified.instagram) ?? verified.instagram } : {}),
        };
      }
    } catch {
      // Try the next candidate page when this one cannot be read.
    }
  }
  return undefined;
}

export function partiesNeedingHunt(parties: readonly SceneParty[], leads: readonly ContactLead[]): SceneParty[] {
  const pending = new Set(leads.map((lead) => lead.partyId));
  return parties.filter((party) => party.relationship === 'imported' && (!party.contact?.email || !instagramProfileUrl(party.contact.instagram ?? '')) && !pending.has(party.id));
}

async function fetchPublicHtml(url: string): Promise<string> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !isPublicHostname(parsed.hostname)) {
    throw new Error('bookings was not saved');
  }
  const response = await fetch(parsed, {
    headers: { accept: 'text/html,application/xhtml+xml', 'user-agent': 'tropical-nomads-bookings' },
    redirect: 'follow',
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    throw new Error('bookings was not saved');
  }
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== 'https:' || !isPublicHostname(finalUrl.hostname)) {
    throw new Error('bookings was not saved');
  }
  return response.text();
}
