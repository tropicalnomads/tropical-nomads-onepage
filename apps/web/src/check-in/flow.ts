import { rosterFind, rosterNeedle } from 'tropical-nomads-shared';

export type CheckInSubject = { kind: 'ticket' | 'guest'; id: string };
export type CheckInState = 'open' | 'checked' | 'unpaid';

export function subjectKey({ kind, id }: CheckInSubject): string {
  return `${kind}:${id}`;
}

export function checkedSubjects(
  rows: readonly { key: string; state: CheckInState }[],
  confirmed: ReadonlySet<string>,
): Set<string> {
  const checked = new Set(confirmed);
  for (const row of rows) {
    if (row.state === 'checked') checked.add(row.key);
  }
  return checked;
}

export function createCameraScanGate() {
  const recent = new Map<string, number>();
  return (payload: string, now: number, submit: () => boolean): boolean => {
    for (const [code, seenAt] of recent) {
      if (now - seenAt >= 1_500) recent.delete(code);
    }
    // Keep visible codes from generating repeated requests, even if the decoder alternates between them.
    if (recent.has(payload)) {
      recent.set(payload, now);
      return false;
    }
    if (!submit()) return false;
    recent.set(payload, now);
    return true;
  };
}

export function lookupPeople<T extends { name: string; find: string; state: CheckInState; listId?: string }>(
  rows: readonly T[],
  query: string,
  listId?: string,
): T[] {
  const needle = rosterNeedle(query);
  const words = needle.split(/\s+/).filter(Boolean);
  const matches = rows.flatMap((row) => {
    if ((listId && row.listId !== listId) || !words.every((word) => row.find.includes(word))) return [];
    const name = rosterFind([row.name]);
    const exact = needle !== '' && (name === needle || row.find.split('\n').includes(needle));
    const prefix = needle !== '' && name.startsWith(needle);
    return [{ row, rank: (exact ? 0 : prefix ? 2 : 4) + (row.state === 'open' ? 0 : 1) }];
  });
  return matches.sort((a, b) => a.rank - b.rank).map(({ row }) => row);
}
