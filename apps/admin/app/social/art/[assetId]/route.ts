import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';
import { readStaff } from '../../../../src/staff';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const assetIdPattern = /^asset-[a-f0-9]{12}$/;

function loadSocialApi() {
  return import('tropical-nomads-api/social');
}

function extensionFor(contentType: string): string {
  switch (contentType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'video/mp4':
      return 'mp4';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

function downloadName(raw: string | null, contentType: string): string {
  const base = (raw ?? 'art').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'art';
  return `${base}.${extensionFor(contentType)}`;
}

export async function GET(request: Request, context: { params: Promise<{ assetId: string }> }): Promise<Response> {
  const staff = await readStaff();
  if (staff === 'signed-out' || staff === 'denied' || staff.role === 'door') {
    return new Response(null, { status: 404 });
  }
  const { assetId } = await context.params;
  if (!assetIdPattern.test(assetId)) {
    return new Response(null, { status: 404 });
  }
  try {
    const art = apiOrigin()
      ? await callPrivate<{ contentType: string; bytes: string }>('read-social-art', { assetId }).then((file) => ({
        contentType: file.contentType,
        bytes: Buffer.from(file.bytes, 'base64'),
      }))
      : await (await loadSocialApi()).readSocialArt({ role: staff.role, actorId: staff.actorId }, assetId);
    const download = new URL(request.url).searchParams.get('download') === '1';
    const filename = downloadName(new URL(request.url).searchParams.get('name'), art.contentType);
    return new Response(Buffer.from(art.bytes), {
      headers: {
        'Content-Type': art.contentType,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        ...(download ? { 'Content-Disposition': `attachment; filename="${filename}"` } : { 'Content-Disposition': 'inline' }),
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
