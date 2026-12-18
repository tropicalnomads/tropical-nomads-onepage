import { apiImageResponse } from '../../../../src/local-images';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const productIdPattern = /^[A-Za-z0-9_-]{1,40}$/;

export async function GET(_request: Request, context: { params: Promise<{ productId: string }> }): Promise<Response> {
  const { productId } = await context.params;
  return apiImageResponse('/product-image', productId, productIdPattern);
}
