export type MailSendRef = {
  to: readonly string[];
  cc: readonly string[];
  status: string;
  at: string;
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

export function partyMailState(party: { contact?: { email?: string } }, mailed: ReadonlyMap<string, string>): PartyMailState {
  const email = partyEmail(party);
  if (!email) {
    return 'none';
  }
  return mailed.has(email) ? 'sent' : 'unsent';
}

export function partyMailedAt(party: { contact?: { email?: string } }, mailed: ReadonlyMap<string, string>): string | undefined {
  const email = partyEmail(party);
  return email ? mailed.get(email) : undefined;
}
