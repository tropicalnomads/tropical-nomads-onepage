import type { SocialArtFormat, SocialPostKind } from 'tropical-nomads-shared';

const shareArtworkOrder = {
  feed: ['post', 'story', 'motion'],
  carousel: ['post', 'story', 'motion'],
  story: ['story', 'post', 'motion'],
  reel: ['motion', 'post', 'story'],
} as const satisfies Record<SocialPostKind, readonly SocialArtFormat[]>;

const artworkExtensions = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
  ['video/mp4', 'mp4'], ['application/pdf', 'pdf'],
]);

// Keep native-share preparation bounded; larger originals remain downloadable.
const artworkShareLimit = 12_000_000;

export function selectShareArtwork<T>(kind: SocialPostKind, assets: Partial<Record<SocialArtFormat, T | undefined>>): T | undefined {
  return shareArtworkOrder[kind].map((format) => assets[format]).find((asset) => asset !== undefined);
}

export async function readShareArtwork(response: Response, expectedType: string): Promise<File> {
  const contentType = response.headers.get('content-type')?.split(';', 1)[0]?.trim();
  const extension = artworkExtensions.get(expectedType);
  if (!response.ok || response.redirected || !response.body || !extension || contentType !== expectedType ||
    Number(response.headers.get('content-length')) > artworkShareLimit) {
    throw new Error('Artwork is unavailable for native sharing');
  }
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > artworkShareLimit) {
        await reader.cancel();
        throw new Error('Artwork is too large for native sharing');
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  if (!total) throw new Error('Artwork is empty');
  return new File(chunks, `social-artwork.${extension}`, { type: expectedType });
}

export function postShareData(caption: string, artwork?: File, canShare?: (data: ShareData) => boolean): ShareData | undefined {
  const text = caption.trim() ? { text: caption } : undefined;
  if (artwork && canShare) {
    const data = { ...text, files: [artwork] };
    try {
      if (canShare(data)) return data;
    } catch {
      // Some browsers reject canShare for unsupported file types.
    }
  }
  return text;
}

export async function handOffPost(share: (data: ShareData) => Promise<void>, data: ShareData): Promise<'opened' | 'cancelled' | 'blocked'> {
  try {
    // This call must stay before any await, while the tap still grants activation.
    await share(data);
    return 'opened';
  } catch (error) {
    return error && typeof error === 'object' && 'name' in error && error.name === 'AbortError' ? 'cancelled' : 'blocked';
  }
}
