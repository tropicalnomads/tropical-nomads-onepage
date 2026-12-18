const searchLimit = 500;

function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Text the door can type or paste. A QR payload matches its ticket id and never its secret. */
export function rosterNeedle(query: string): string {
  const trimmed = query.trim();
  if (trimmed === '' || trimmed.length > searchLimit) {
    return '';
  }
  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed === 'object' && parsed !== null && 'id' in parsed && typeof parsed.id === 'string' && parsed.id.trim() !== '') {
        return fold(parsed.id);
      }
    } catch {
      // A partial payload still searches as ordinary text.
    }
  }
  return fold(trimmed);
}

export function rosterHit(find: string, query: string): boolean {
  const needle = rosterNeedle(query);
  return needle !== '' && find.includes(needle);
}

export function rosterFind(parts: readonly (string | undefined)[]): string {
  return fold(parts.filter((part) => part !== undefined && part.trim() !== '').join('\n'));
}
