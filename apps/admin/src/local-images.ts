import { readFile } from 'node:fs/promises';
import { apiOrigin } from '../../web/src/api-origin.ts';
import { catalogAsset } from '../../web/src/events/assets.ts';

const missingHeaders = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

function missing(): Response {
  return new Response(null, { status: 404, headers: missingHeaders });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function imageType(value: string): value is 'image/jpeg' | 'image/png' | 'image/webp' {
  switch (value) {
    case 'image/jpeg':
    case 'image/png':
    case 'image/webp':
      return true;
    default:
      return false;
  }
}

export async function catalogAssetResponse(kind: string, file: string): Promise<Response> {
  const asset = catalogAsset(kind, file);
  if (!asset) {
    return missing();
  }
  const bytes = await readFile(asset.path);
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': asset.contentType,
      'content-security-policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=3600',
      'x-frame-options': 'DENY',
    },
  });
}

export async function apiImageResponse(path: string, id: string, pattern: RegExp): Promise<Response> {
  const origin = apiOrigin();
  if (!origin || !pattern.test(id)) {
    return missing();
  }
  let response: Response;
  try {
    response = await fetch(`${origin}${path}/${id}`, { cache: 'no-store' });
  } catch {
    return missing();
  }
  if (!response.ok) {
    return missing();
  }
  const body: unknown = await response.json();
  if (!isRecord(body) || typeof body.contentType !== 'string' || typeof body.bytes !== 'string' || body.bytes.length > 7_000_000 || !imageType(body.contentType)) {
    return missing();
  }
  return new Response(Buffer.from(body.bytes, 'base64'), {
    status: 200,
    headers: {
      'content-type': body.contentType,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
