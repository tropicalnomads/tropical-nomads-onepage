export interface SocialLink {
  id: string;
  platform: 'instagram' | 'facebook';
  label: string;
  handle: string;
  url: string;
}

async function fetchJson<T>(path: string): Promise<T> {
  const url = `${path}?v=${__APP_VERSION__}`;
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}`);
  }
  return (await response.json()) as T;
}

export async function loadSocialLinks(): Promise<SocialLink[]> {
  return fetchJson<SocialLink[]>('/data/socials.json');
}
