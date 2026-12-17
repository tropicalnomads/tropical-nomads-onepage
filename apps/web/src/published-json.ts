import { apiOrigin } from './api-origin.ts';

/**
 * Reads one public catalog route.
 * The in-process API is only for local tests. Loading it from a public page also loads the database client and crashes the hosted site.
 */
export async function readPublishedJson(path: string): Promise<unknown> {
  const origin = apiOrigin();
  if (origin) {
    const response = await fetch(`${origin}${path}`, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('catalog is unavailable');
    }
    return response.json();
  }
  const { api } = await import('tropical-nomads-api');
  const response = await api.request(path);
  if (response.status !== 200) {
    throw new Error('catalog is unavailable');
  }
  return response.json();
}
