import { catalogAssetResponse } from '../../../../src/local-images';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ kind: string; file: string }> }): Promise<Response> {
  const { kind, file } = await context.params;
  return catalogAssetResponse(kind, file);
}
