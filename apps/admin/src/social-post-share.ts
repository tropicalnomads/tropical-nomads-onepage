export function socialPostPath(postId: string): string {
  return `/social/${encodeURIComponent(postId)}`;
}

export function socialPostLink(origin: string, postId: string): string {
  return new URL(socialPostPath(postId), origin).href;
}

export async function handOffPostLink(share: (data: ShareData) => Promise<void>, url: string): Promise<'opened' | 'cancelled' | 'blocked'> {
  try {
    // This call must stay before any await, while the tap still grants activation.
    await share({ url });
    return 'opened';
  } catch (error) {
    return error && typeof error === 'object' && 'name' in error && error.name === 'AbortError' ? 'cancelled' : 'blocked';
  }
}
