import { apiOrigin } from '@web/api-origin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function feedToken(value: string): string {
  return value.endsWith('.ics') ? value.slice(0, -4) : value;
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }): Promise<Response> {
  const token = feedToken((await context.params).token);
  try {
    const origin = apiOrigin();
    const ics = origin
      ? await fetch(`${origin}/social-calendar/${encodeURIComponent(token)}`, { cache: 'no-store' }).then(async (response) => {
        if (!response.ok) return undefined;
        return response.text();
      })
      : await (await import('tropical-nomads-api/social-calendar')).readSocialCalendarIcs(token);
    if (!ics) {
      return new Response(null, { status: 404 });
    }
    return new Response(ics, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
