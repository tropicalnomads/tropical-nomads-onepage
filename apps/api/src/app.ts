import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { validator } from 'hono/validator';
import { artistsFrom, readArtistCatalog, readPartyCatalog, serveStoredRecords } from './catalog.ts';
import { abandonOnDatabaseAuthFailure, databaseSettings } from './database.ts';
import { loadCatalogImages, loadShopProducts } from './s3-load.ts';
import { apiHealth } from './health.ts';
import { handlePrivate } from './private-api.ts';
import { loadProductCatalog } from './products.ts';
import { assertNoPrivateFields, eventsView, pastEvents, publishedEventsFrom, publishedSchema, readCatalog, upcomingEvents, type PublishedCatalog } from './published.ts';
import { readStoredCatalog, type StoredCatalog } from './sql-store.ts';
import { loadGuestLists, publicGuestListOffers } from './check-in.ts';
import { loadOrders, summarizeTicketSales } from './tickets.ts';

export interface TodayQuery {
  today?: string;
}

export interface ApiError {
  error: string;
}

const bookingsOrigins = new Set([
  'https://bookings.tropical-nomads.com',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
]);

export function parseToday(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('today must be YYYY-MM-DD');
  }
  const [yearText, monthText, dayText] = value.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const today = new Date(year, month - 1, day);
  if (today.getFullYear() !== year || today.getMonth() !== month - 1 || today.getDate() !== day) {
    throw new Error('today must be YYYY-MM-DD');
  }
  return today;
}

function startOfToday(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

const todayQuery = validator('query', (query: TodayQuery, c): { today?: string } | Response => {
  const rawQuery = query as Record<string, unknown>;
  for (const key of Object.keys(rawQuery)) {
    if (key !== 'today') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
  }
  const raw = rawQuery.today;
  if (typeof raw === 'string' && raw !== '') {
    try {
      parseToday(raw);
      return { today: raw };
    } catch {
      return c.json({ error: 'today must be YYYY-MM-DD' } satisfies ApiError, 400);
    }
  }
  if (raw === undefined) {
    return { today: undefined };
  }
  return c.json({ error: 'today must be YYYY-MM-DD' } satisfies ApiError, 400);
});

function requireSchema(catalog: PublishedCatalog): void {
  if (publishedSchema(catalog).length === 0) {
    throw new Error('catalog schema is empty');
  }
}

function selectedDay(today: string | undefined): Date {
  return today === undefined ? startOfToday() : parseToday(today);
}

function catalogResponse(catalog: PublishedCatalog): Record<string, unknown> | unknown[] {
  requireSchema(catalog);
  const body = readCatalog(catalog);
  if (typeof body !== 'object' || body === null) {
    throw new Error('catalog is not a json object');
  }
  return body;
}

async function storedCatalog(catalog: PublishedCatalog): Promise<unknown> {
  requireSchema(catalog);
  if (!databaseSettings()) {
    if (catalog === 'events') {
      return readPartyCatalog();
    }
    if (catalog === 'artists') {
      return readArtistCatalog();
    }
    return catalogResponse(catalog);
  }
  const stored = await readStoredCatalog(catalog satisfies StoredCatalog);
  assertNoPrivateFields(stored);
  if (catalog === 'events') {
    const events = publishedEventsFrom(stored);
    return eventsView(events, serveStoredRecords(events.events));
  }
  if (catalog === 'artists') {
    return artistsFrom(stored);
  }
  return stored;
}

const routes = new Hono()
  .get('/social-calendar/:token', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    const { readSocialCalendarIcs } = await import('./social-calendar.ts');
    const ics = await readSocialCalendarIcs(c.req.param('token'));
    if (!ics) {
      return c.json({ error: 'not found' } satisfies ApiError, 404);
    }
    return c.body(ics, 200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    });
  })
  .get('/health', (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    return c.json(apiHealth());
  })
  .get('/events', todayQuery, async (c) => c.json(publishedEventsFrom(await storedCatalog('events'))))
  .get('/events/upcoming', todayQuery, async (c) => {
    const events = publishedEventsFrom(await storedCatalog('events'));
    return c.json(eventsView(events, upcomingEvents(events.events, selectedDay(c.req.valid('query').today))));
  })
  .get('/events/past', todayQuery, async (c) => {
    const events = publishedEventsFrom(await storedCatalog('events'));
    return c.json(eventsView(events, pastEvents(events.events, selectedDay(c.req.valid('query').today))));
  })
  .get('/artists', todayQuery, async (c) => c.json(await storedCatalog('artists')))
  .get('/venues', todayQuery, async (c) => c.json(await storedCatalog('venues')))
  .get('/labels', todayQuery, async (c) => c.json(await storedCatalog('labels')))
  .get('/partners', todayQuery, async (c) => c.json(await storedCatalog('partners')))
  .get('/socials', todayQuery, async (c) => c.json(await storedCatalog('socials')))
  .get('/agencies', todayQuery, async (c) => c.json(await storedCatalog('agencies')))
  .get('/products', todayQuery, async (c) => c.json({ products: await loadProductCatalog() }))
  .get('/product-image/:id', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    const image = await (await loadShopProducts()).readProductImage(c.req.param('id'));
    if (!image) {
      return c.json({ error: 'not found' } satisfies ApiError, 404);
    }
    return c.json({ contentType: image.contentType, bytes: Buffer.from(image.bytes).toString('base64') });
  })
  .get('/ticket-sales', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    try {
      return c.json({ sales: summarizeTicketSales(await loadOrders()) });
    } catch {
      return c.json({ sales: [] });
    }
  })
  .get('/guest-list-offers', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    try {
      return c.json({ offers: publicGuestListOffers(await loadGuestLists()) });
    } catch {
      return c.json({ offers: [] });
    }
  })
  .get('/event-image/:id', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    const image = await (await loadCatalogImages()).readCatalogImage('event', c.req.param('id'));
    if (!image) {
      return c.json({ error: 'not found' } satisfies ApiError, 404);
    }
    return c.json({ contentType: image.contentType, bytes: Buffer.from(image.bytes).toString('base64') });
  })
  .get('/artist-image/:id', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    const image = await (await loadCatalogImages()).readCatalogImage('artist', c.req.param('id'));
    if (!image) {
      return c.json({ error: 'not found' } satisfies ApiError, 404);
    }
    return c.json({ contentType: image.contentType, bytes: Buffer.from(image.bytes).toString('base64') });
  })
  .post('/private', async (c) => {
    if (new URL(c.req.url).search !== '') {
      return c.json({ error: 'unknown query' } satisfies ApiError, 400);
    }
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      body = undefined;
    }
    const result = await handlePrivate(body, c.req.header('cookie'));
    return c.json(result.body, result.status);
  })
  .notFound((c) => c.json({ error: 'not found' } satisfies ApiError, 404))
  .onError((error, c) => {
    abandonOnDatabaseAuthFailure(error);
    return c.json({ error: 'catalog unavailable' } satisfies ApiError, 500);
  });

export const api = new Hono()
  .use(
    '*',
    secureHeaders({
      strictTransportSecurity: false,
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"],
      },
      crossOriginResourcePolicy: false,
      referrerPolicy: 'no-referrer',
      xFrameOptions: 'DENY',
    }),
  )
  .use('*', async (c, next) => {
    await next();
    if (!new URL(c.req.url).pathname.startsWith('/social-calendar/')) {
      c.header('Content-Type', 'application/json; charset=utf-8');
      c.header('Cache-Control', 'no-store');
    }
    const origin = c.req.header('origin') ?? '';
    const sharedCatalog = new URL(c.req.url).pathname === '/artists' && bookingsOrigins.has(origin);
    c.header('Cross-Origin-Resource-Policy', sharedCatalog ? 'cross-origin' : 'same-origin');
    if (sharedCatalog) {
      c.header('Access-Control-Allow-Origin', origin);
      c.header('Vary', 'Origin');
    }
  })
  .use('*', async (c, next) => {
    const pathname = new URL(c.req.url).pathname;
    if (c.req.method === 'OPTIONS' && pathname === '/artists' && bookingsOrigins.has(c.req.header('origin') ?? '')) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': c.req.header('origin') ?? '',
          'Access-Control-Allow-Methods': 'GET, HEAD',
          'Access-Control-Allow-Headers': 'content-type',
          Vary: 'Origin',
          'Cross-Origin-Resource-Policy': 'cross-origin',
        },
      });
    }
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD' && !(c.req.method === 'POST' && pathname === '/private')) {
      return c.json({ error: 'method not allowed' } satisfies ApiError, 405);
    }
    if (c.req.method === 'HEAD') {
      const url = new URL(c.req.url);
      const response = await routes.request(`${url.pathname}${url.search}`, { method: 'GET' });
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      return new Response(null, { status: response.status, headers });
    }
    return next();
  })
  .route('/', routes)
  .notFound((c) => c.json({ error: 'not found' } satisfies ApiError, 404))
  .onError((error, c) => {
    abandonOnDatabaseAuthFailure(error);
    return c.json({ error: 'catalog unavailable' } satisfies ApiError, 500);
  });

export type ApiApp = typeof api;
