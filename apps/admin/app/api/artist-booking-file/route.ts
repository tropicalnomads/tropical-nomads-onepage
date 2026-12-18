import { adminActor } from '@web/admin/actions';
import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';

function loadProductionApi() {
  return import('tropical-nomads-api/production');
}

export async function GET(request: Request): Promise<Response> {
  const caller = await adminActor();
  if (!caller) return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const id = params.get('production') ?? '';
  const fileId = params.get('file') ?? '';
  if (!id || !/^[a-f0-9]{16}$/.test(fileId)) return new Response(null, { status: 404 });
  try {
    const file = apiOrigin()
      ? await callPrivate<{ name: string; base64: string } | null>('read-artist-booking-file', { caller, id, fileId })
      : await (await loadProductionApi()).readArtistBookingFile(caller, id, fileId);
    if (!file) return new Response(null, { status: 404 });
    const filename = encodeURIComponent(file.name.toWellFormed()).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
    return new Response(new Uint8Array(Buffer.from(file.base64, 'base64')), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
