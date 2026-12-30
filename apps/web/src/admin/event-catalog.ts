export const catalogViews = ['all', 'coming-up', 'ended', 'promoted', 'spreadsheet'] as const;
export type CatalogView = (typeof catalogViews)[number];

function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function catalogMatcher(query: string): (...fields: string[]) => boolean {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return (...fields) => {
    if (terms.length === 0) return true;
    const text = normalize(fields.join(' '));
    return terms.every((term) => text.includes(term));
  };
}
