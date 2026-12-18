import { apiImageResponse } from '../../../../src/local-images';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const artistId = /^[A-Za-z0-9_-]{1,80}$/;

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  return apiImageResponse('/artist-image', id, artistId);
}
