import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createSessionTools, sessionCookieName } from 'tropical-nomads-account';
import { attachVerifiedSignIn } from 'tropical-nomads-shared';
import { imageKind, productSlug, readShopProductDraft } from '../../api/src/shop-products.ts';

const host = '127.0.0.1';
function port(env, fallback) {
  const found = Number(process.env[env] ?? fallback);
  assert.ok(Number.isInteger(found) && found >= 1024 && found <= 65_535, `Invalid ${env}`);
  return found;
}

export const apiPort = port('SHOP_QA_API_PORT', 4991);
export const appPort = port('SHOP_QA_APP_PORT', 4992);
assert.notEqual(apiPort, appPort, 'Next and the fixture API need different loopback ports');
export const apiOrigin = `http://${host}:${apiPort}`;
export const origin = `http://${host}:${appPort}`;
export const secret = 'synthetic-admin-shop-browser-test-key';
export const sessions = createSessionTools(() => secret);

const stamp = '2026-03-01T10:00:00.000Z';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAIAAADtz9qMAAAAEElEQVR4nGOQSYiCIwYyOAAa4xC5SSQvvQAAAABJRU5ErkJggg==', 'base64');
const sizes = ['P', 'M', 'G', 'GG', '2XL'];
const media = (id) => `/shop/media/${id}`;
const stock = (counts) => sizes.map((code) => ({ code, count: counts[code] ?? 0 }));
export const longProduct = 'IntercontinentalPsychedelicGatheringAndSolsticeRetrospectiveCommemorativeEdition';
export const longBuyer = 'NorthAtlanticIntercontinentalFestivalCrewCollectiveWithoutSpacesAtCheckout';
export const lowId = 'shop-low';
export const stockId = 'shop-stock';
export const unpaidId = 'order-000000000000000001';
export const soldOutId = 'order-000000000000000002';
export const paidId = 'order-000000000000000003';
export const ticketId = 'order-000000000000000004';
export const accentName = 'Camiseta Edição Atlântica';
export const hiddenName = 'Hidden studio edition';
export const longDescription = `**Crew edition**\n\n${longProduct.repeat(8)}\n\n*Last paragraph*`;

function product(id, name, counts, extra = {}) {
  return {
    id, name, stock: stock(counts), amount: 48, currency: 'EUR', image: '', imageAlt: name,
    description: { en: longDescription, pt: longDescription }, hidden: false, ...extra,
  };
}

function profile(sub, role = sub) {
  const parsed = attachVerifiedSignIn([], {
    sub, provider: 'cognito', providerSubject: sub, email: `${sub}@example.test`,
    emailVerified: true, username: sub, givenName: 'Fixture', familyName: sub,
  }, stamp);
  assert.ok(parsed.ok);
  return { ...parsed.value.profile, role, ...(sub === 'disabled-admin' ? { status: 'disabled' } : {}) };
}

const profiles = ['admin', 'designer', 'door', 'user', 'disabled-admin'].map((sub) => profile(sub, sub === 'disabled-admin' ? 'admin' : sub));
const accounts = { schemaVersion: 1, profiles, billingAddresses: [], paymentMethods: [] };
const emptyCatalog = { events: [], artists: [], venues: [] };

function order(id, buyer, status, lines, extra = {}) {
  return { id, buyer, status, lines, purpose: 'shop', country: 'Ireland', city: 'Dublin', currency: 'EUR', amount: 96, createdAt: stamp, ...extra };
}

function line(productId, name, detail, quantity) {
  return { kind: 'shop', productId, name, detail, quantity };
}

function sessionSub(cookie) {
  const prefix = `${sessionCookieName}=`;
  const value = cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return value && sessions.readSessionSub(decodeURIComponent(value));
}

async function payload(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8_000_000) throw new Error('fixture payload is too large');
    chunks.push(chunk);
  }
  return sessions.openPayload(JSON.parse(Buffer.concat(chunks).toString('utf8')).token);
}

const writes = new Set(['save-shop-product', 'delete-shop-product', 'mark-order-paid']);
const shopActions = new Set(['admin-shop-products', 'admin-shop-product', 'admin-orders', ...writes]);

export async function startFixture() {
  const products = new Map();
  const images = new Map();
  const orders = new Map();
  const calls = [];
  const unexpected = [];
  let hold;
  let failure;

  function reset({ empty = false } = {}) {
    assert.ok(!hold, 'Release the pending mutation before resetting');
    failure = undefined;
    products.clear();
    images.clear();
    orders.clear();
    if (empty) return;
    for (const item of [
      product(lowId, longProduct, { M: 2, GG: 3 }, { image: media(lowId) }),
      product(stockId, accentName, { M: 9, G: 4 }),
      product('shop-out', 'Sold out release', {}),
      product('shop-hidden', hiddenName, { P: 1 }, { hidden: true }),
    ]) products.set(item.id, item);
    images.set(lowId, { contentType: 'image/png', bytes: png.toString('base64') });
    for (const item of [
      order(unpaidId, longBuyer, 'pending_provider', [line(stockId, accentName, 'M', 2)]),
      order(soldOutId, 'Second fixture buyer', 'pending_provider', [
        line(stockId, accentName, 'M', 1), line('shop-out', 'Sold out release', 'M', 1),
      ]),
      order(paidId, 'Paid fixture buyer', 'confirmed', [line(lowId, longProduct, 'GG', 1)], { currency: 'GBP', amount: 55 }),
      order(ticketId, 'Ticket fixture buyer', 'confirmed', [{ kind: 'ticket', name: 'Fixture show', detail: 'General admission', quantity: 1 }], { purpose: 'tickets', amount: 20 }),
    ]) orders.set(item.id, item);
  }

  function save(input) {
    const draft = readShopProductDraft(input);
    const baseId = productSlug(draft.name);
    let id = draft.id ?? baseId;
    if (!draft.id) {
      for (let suffix = 2; products.has(id); suffix++) id = `${baseId}-${suffix}`;
    }
    const prior = products.get(id);
    if (draft.id && !prior) throw new Error('product was not saved');
    const change = draft.imageChange;
    let image = prior?.image ?? '';
    if (change.kind === 'replace') {
      image = media(id);
      images.set(id, { contentType: imageKind(change.image), bytes: Buffer.from(change.image).toString('base64') });
    } else if (change.kind === 'remove') {
      images.delete(id);
      image = '';
    }
    products.set(id, product(id, draft.name, draft.stock, {
      amount: draft.amount, description: { en: draft.description, pt: draft.description },
      hidden: draft.hidden ?? prior?.hidden ?? false, image,
    }));
    return { id };
  }

  function markPaid(id) {
    const target = orders.get(id);
    if (!target) throw new Error('order was not found');
    if (target.status !== 'confirmed') {
      const adjustments = new Map();
      for (const item of target.lines.filter((item) => item.kind === 'shop')) {
        const key = `${item.productId}/${item.detail}`;
        const change = adjustments.get(key) ?? {
          size: products.get(item.productId)?.stock.find(({ code }) => code === item.detail), quantity: 0,
        };
        change.quantity += item.quantity;
        adjustments.set(key, change);
      }
      if ([...adjustments.values()].some(({ size, quantity }) => (size?.count ?? 0) < quantity)) throw new Error('sold out');
      for (const { size, quantity } of adjustments.values()) size.count -= quantity;
      target.status = 'confirmed';
    }
    return { id, status: 'confirmed' };
  }

  reset();
  const server = createServer(async (req, res) => {
    const json = (body, status = 200) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const ok = (result) => json({ ok: true, result });
    const error = (status, error) => json({ ok: false, error }, status);
    if (req.method === 'GET') {
      if (['/catalog', '/events', '/events/past', '/events/upcoming'].includes(req.url)) return json(emptyCatalog);
      if (req.url === '/partners') return json({ partners: [] });
      if (req.url === '/ticket-sales') return json({ sales: [] });
    }
    if (req.method !== 'POST' || req.url !== '/private') {
      unexpected.push(`${req.method} ${req.url}`);
      return error(404, 'unknown fixture route');
    }
    try {
      const signedIn = sessionSub(req.headers.cookie);
      const request = await payload(req);
      if (!signedIn || !request) return error(403, 'request was not accepted');
      const actor = profiles.find(({ sub }) => sub === signedIn);
      const { action, input } = request;
      calls.push({ action, sub: signedIn, input: structuredClone(input) });
      if (action === 'session-profile') return ok(actor ?? null);
      if (!actor || actor.status !== 'active') return error(403, 'request was not accepted');
      if (actor.role === 'door' && action === 'snapshot') {
        return ok({ accounts, tickets: [], orders: [], invites: [], guestLists: [], checkIns: [], traces: [], parties: [], eventIds: [], titles: [] });
      }
      if (actor.role !== 'admin') return error(403, 'request was not accepted');
      if (!shopActions.has(action)) {
        unexpected.push(action);
        return error(405, 'unexpected fixture action');
      }
      if (hold?.action === action && !hold.used) {
        hold.used = true;
        hold.arrive();
        await hold.wait;
      }
      if (failure?.action === action) {
        const { message } = failure;
        failure = undefined;
        return error(422, message);
      }
      switch (action) {
        case 'admin-shop-products': return ok([...products.values()]);
        case 'admin-shop-product': return ok(products.get(input.id) ?? null);
        case 'admin-orders': return ok([...orders.values()]);
        case 'save-shop-product': return ok(save(input));
        case 'delete-shop-product':
          if (!products.delete(input.id)) throw new Error('product was not deleted');
          images.delete(input.id);
          return ok({ id: input.id });
        case 'mark-order-paid': return ok(markPaid(input.orderId));
        default: throw new Error(`Unknown Shop fixture action: ${action}`);
      }
    } catch (issue) {
      return error(422, issue.message);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(apiPort, host, resolve);
  });

  return {
    calls, unexpected, reset,
    product: (id) => structuredClone(products.get(id)),
    image: (id) => structuredClone(images.get(id)),
    order: (id) => structuredClone(orders.get(id)),
    writes: () => calls.filter(({ action }) => writes.has(action)),
    privateReads: () => calls.filter(({ action }) => shopActions.has(action) && !writes.has(action)),
    holdNext(action) {
      assert.ok(writes.has(action) && !hold);
      const { promise: arrived, resolve: arrive, reject } = Promise.withResolvers();
      const timeout = setTimeout(() => reject(new Error(`Fixture did not receive ${action}`)), 10_000);
      // The timeout can fire while Playwright is still completing the click.
      void arrived.catch(() => {});
      const { promise: wait, resolve: resume } = Promise.withResolvers();
      const release = () => { clearTimeout(timeout); hold = undefined; resume(); };
      hold = { action, arrive: () => { clearTimeout(timeout); arrive(); }, wait, release, used: false };
      return { arrived, release };
    },
    failNext(action, message) {
      assert.ok(writes.has(action) && !failure);
      failure = { action, message };
    },
    close() {
      hold?.release();
      return new Promise((resolve, reject) => server.close((issue) => issue ? reject(issue) : resolve()));
    },
  };
}
