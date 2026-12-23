export type MailSendRef = {
  to: readonly string[];
  cc: readonly string[];
  status: string;
  at: string;
  partyId?: string;
  tourId?: string;
  artistId?: string;
};

export type PartyMailState = 'sent' | 'unsent' | 'none';

export function deliveredMailIndex(sends: readonly MailSendRef[]): Map<string, string> {
  const latest = new Map<string, string>();
  for (const send of sends) {
    if (send.status !== 'delivered') {
      continue;
    }
    for (const address of [...send.to, ...send.cc]) {
      const key = address.trim().toLowerCase();
      if (!key) {
        continue;
      }
      const previous = latest.get(key);
      if (!previous || send.at > previous) {
        latest.set(key, send.at);
      }
    }
  }
  return latest;
}

export function partyEmail(party: { contact?: { email?: string } }): string | undefined {
  const email = party.contact?.email?.trim().toLowerCase();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

export function deliveredPartyMailIndex(sends: readonly MailSendRef[]): Map<string, string> {
  const latest = new Map<string, string>();
  for (const send of sends) {
    if (send.status !== 'delivered' || !send.partyId) {
      continue;
    }
    const previous = latest.get(send.partyId);
    if (!previous || send.at > previous) {
      latest.set(send.partyId, send.at);
    }
  }
  return latest;
}

export function partyMailState(
  party: { id?: string; contact?: { email?: string } },
  mailed: ReadonlyMap<string, string>,
  partyMailed: ReadonlyMap<string, string> = new Map(),
): PartyMailState {
  if (party.id && partyMailed.has(party.id)) {
    return 'sent';
  }
  const email = partyEmail(party);
  if (!email) {
    return 'none';
  }
  return mailed.has(email) ? 'sent' : 'unsent';
}

export function partyMailedAt(
  party: { id?: string; contact?: { email?: string } },
  mailed: ReadonlyMap<string, string>,
  partyMailed: ReadonlyMap<string, string> = new Map(),
): string | undefined {
  if (party.id && partyMailed.has(party.id)) {
    return partyMailed.get(party.id);
  }
  const email = partyEmail(party);
  return email ? mailed.get(email) : undefined;
}
