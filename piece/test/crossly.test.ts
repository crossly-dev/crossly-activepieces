import { createHmac } from 'crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpError, HttpRequest, httpClient } from '@activepieces/pieces-common';
import { AppConnectionType, createMockActionContext } from '@activepieces/pieces-framework';

import { crossly } from '../src';
import { addTrackingAction } from '../src/lib/actions/add-tracking';
import { createInventoryItemAction } from '../src/lib/actions/create-inventory-item';
import { crosspostListingAction } from '../src/lib/actions/crosspost-listing';
import { delistListingAction } from '../src/lib/actions/delist-listing';
import { findInventoryItemsAction } from '../src/lib/actions/find-inventory-items';
import { respondToOfferAction } from '../src/lib/actions/respond-to-offer';
import { setStockAction } from '../src/lib/actions/set-stock';
import { updateListingAction } from '../src/lib/actions/update-listing';
import { crosslyRequest, idempotencyKeyFor } from '../src/lib/common/client';
import { CROSSLY_EVENTS } from '../src/lib/common/events';
import { flattenRecord, flattenRows, snakeCase } from '../src/lib/common/flatten';
import { eventOutput, handleDelivery, registerWebhook, unregisterWebhook, verifySignature } from '../src/lib/common/webhook';
import { TRIGGER_SPECS } from '../src/lib/triggers/specs';

const BASE = 'https://crossly.net/api';
const auth = { type: AppConnectionType.SECRET_TEXT, secret_text: 'crossly_pat_test_abc' };

type Sent = HttpRequest;

/** Replace httpClient.sendRequest with a queue of canned bodies (or errors), recording each request. */
function mockHttp(...responses: unknown[]): Sent[] {
  const sent: Sent[] = [];
  vi.spyOn(httpClient, 'sendRequest').mockImplementation(async (request: HttpRequest) => {
    sent.push(request);
    const next = responses.length > 1 ? responses.shift() : responses[0];
    if (next instanceof Error) throw next;
    return { status: 200, headers: {}, body: next };
  });
  return sent;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ctx(propsValue: Record<string, unknown>, stepName = 'step_1'): any {
  return { ...createMockActionContext({ propsValue }), auth, step: { name: stepName } };
}

function memoryStore() {
  const data = new Map<string, unknown>();
  return {
    data,
    async get<T>(key: string): Promise<T | null> {
      return (data.has(key) ? data.get(key) : null) as T | null;
    },
    async put<T>(key: string, value: T): Promise<T> {
      data.set(key, value);
      return value;
    },
    async delete(key: string): Promise<void> {
      data.delete(key);
    },
  };
}

function sign(body: string, secret: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('piece metadata', () => {
  it('every hand-written action declares audience, aiMetadata and classification', () => {
    const actions = Object.values(crossly.actions()).filter((a) => a.name !== 'custom_api_call');
    expect(actions.length).toBe(15);
    for (const action of actions) {
      expect(action.audience, action.name).toBe('both');
      expect(action.aiMetadata?.description, action.name).toBeTruthy();
      expect(typeof action.aiMetadata?.idempotent, action.name).toBe('boolean');
      expect(['READ', 'SEARCH', 'WRITE', 'DESTRUCTIVE'], action.name).toContain(action.classification);
    }
  });

  it('every trigger is READ, described for agents, and has a sample from the catalog', () => {
    const triggers = Object.values(crossly.triggers());
    expect(triggers.length).toBe(TRIGGER_SPECS.length + 1);
    for (const trigger of triggers) {
      expect(trigger.classification, trigger.name).toBe('READ');
      expect(trigger.aiMetadata?.description, trigger.name).toBeTruthy();
      expect(trigger.sampleData, trigger.name).toMatchObject({ event_id: expect.any(String), event_type: expect.any(String) });
    }
  });

  it('trigger names are unique and every trigger event is in the catalog', () => {
    expect(new Set(TRIGGER_SPECS.map((t) => t.name)).size).toBe(TRIGGER_SPECS.length);
    const keys = new Set(CROSSLY_EVENTS.map((e) => e.key));
    for (const spec of TRIGGER_SPECS) expect(keys.has(spec.event), spec.event).toBe(true);
  });
});

describe('flatten', () => {
  it('snake_cases and flattens nested objects and lists', () => {
    expect(snakeCase('quantityAvailable')).toBe('quantity_available');
    expect(snakeCase('platformOrderId')).toBe('platform_order_id');
    expect(
      flattenRecord({ buyerAddress: { city: 'Austin', zip: '78701' }, tags: ['denim', 'vintage'], lines: [{ sku: 'A' }], gone: undefined }),
    ).toEqual({ buyer_address_city: 'Austin', buyer_address_zip: '78701', tags: 'denim, vintage', lines: '[{"sku":"A"}]' });
  });

  it('gives every row the same keys', () => {
    expect(flattenRows([{ a: 1 }, { b: 2 }])).toEqual([
      { a: 1, b: null },
      { a: null, b: 2 },
    ]);
  });
});

describe('client', () => {
  it('sends the bearer token, drops empty query values and joins arrays', async () => {
    const sent = mockHttp({ data: [] });
    await crosslyRequest({ token: 'tok', method: 'GET' as never, path: '/v1/listings', query: { a: '', b: undefined, tag: ['x', 'y'], n: 0 } });
    expect(sent[0].url).toBe(`${BASE}/v1/listings`);
    expect(sent[0].queryParams).toEqual({ tag: 'x,y', n: '0' });
    expect(sent[0].authentication).toEqual({ type: 'BEARER_TOKEN', token: 'tok' });
  });

  it('retries a 429 and then succeeds', async () => {
    vi.spyOn(global, 'setTimeout').mockImplementation(((fn: () => void) => {
      fn();
      return 0;
    }) as never);
    const sent = mockHttp(new HttpError({}, { status: 429, responseBody: { error: { code: 'rate_limited', message: 'slow down', retryAfter: 1 } } }), { ok: true });
    await expect(crosslyRequest({ token: 't', method: 'GET' as never, path: '/v1/me' })).resolves.toEqual({ ok: true });
    expect(sent.length).toBe(2);
  });

  it("rethrows other errors with Crossly's code, message and correlation id", async () => {
    mockHttp(new HttpError({}, { status: 403, responseBody: { error: { code: 'insufficient_scope', message: 'needs listings:write' }, correlationId: 'c-1' } }));
    await expect(crosslyRequest({ token: 't', method: 'GET' as never, path: '/v1/me' })).rejects.toThrow(
      /Crossly API 403: insufficient_scope: needs listings:write \(correlation id c-1\)\. The token is missing a scope/,
    );
  });

  it('idempotency keys differ per step and repeat per retry', () => {
    expect(idempotencyKeyFor('run1', 'step_1')).toBe(idempotencyKeyFor('run1', 'step_1'));
    expect(idempotencyKeyFor('run1', 'step_1')).not.toBe(idempotencyKeyFor('run1', 'step_2'));
    expect(idempotencyKeyFor(undefined, 'step_1')).toBeUndefined();
  });
});

describe('actions send what the Crossly API expects', () => {
  it('Create Inventory Item maps fields and sends an idempotency key', async () => {
    const sent = mockHttp({ id: 'i1', defaultTitle: 'Levi 501', quantityAvailable: 2 });
    const out = await createInventoryItemAction.run(
      ctx({ title: 'Levi 501', sku: 'LEV-1', quantity: 2, colors: ['Blue', ' '], tags: [], images: ['https://x/1.jpg'], cost: 12.5 }),
    );
    expect(sent[0]).toMatchObject({ method: 'POST', url: `${BASE}/v1/inventory` });
    expect(sent[0].body).toEqual({ defaultTitle: 'Levi 501', sku: 'LEV-1', quantity: 2, color: ['Blue'], images: ['https://x/1.jpg'], costBasisCents: 1250 });
    expect(sent[0].headers?.['Idempotency-Key']).toBe('activepieces-test-run-id-step_1');
    expect(out).toMatchObject({ id: 'i1', default_title: 'Levi 501', quantity_available: 2 });
  });

  it('Set Stock posts one id to bulk-quantity', async () => {
    const sent = mockHttp({ affected: 1, skipped: 0, bulkJobId: 'job-1' });
    const out = await setStockAction.run(ctx({ item: 'i1', mode: 'set', value: 3 }));
    expect(sent[0]).toMatchObject({ method: 'POST', url: `${BASE}/v1/inventory/bulk-quantity`, body: { ids: ['i1'], mode: 'set', value: 3 } });
    expect(out).toEqual({ inventory_item_id: 'i1', changed: true, affected: 1, skipped: 0, sync_job_id: 'job-1' });
    await expect(setStockAction.run(ctx({ item: 'i1', mode: 'set', value: 1.5 }))).rejects.toThrow(/whole number/);
  });

  it('Crosspost Listing puts listing fields under data and reports the queued marketplaces', async () => {
    const sent = mockHttp({ listing: { id: 'l1', title: 'Levi 501', price: '84.00' }, jobs: [{ platform: 'ebay' }, { platform: 'poshmark' }] });
    const out = await crosspostListingAction.run(
      ctx({ platforms: ['ebay', 'poshmark'], title: 'Levi 501', price: 84, condition: 'good', tags: ['denim'], createInventoryItem: true, referenceId: 'LEV-1' }),
    );
    expect(sent[0].body).toEqual({
      platforms: ['ebay', 'poshmark'],
      createInventoryItem: true,
      clientReferenceId: 'LEV-1',
      condition: 'good',
      data: { title: 'Levi 501', price: 84, tags: ['denim'] },
    });
    expect(out).toMatchObject({ listing_id: 'l1', listing_price: '84.00', queued_platforms: 'ebay, poshmark', queued_count: 2, already_existed: false });
  });

  it('Crosspost Listing with an inventory item does not also create one', async () => {
    const sent = mockHttp({ listing: { id: 'l1' }, jobs: [] });
    await crosspostListingAction.run(ctx({ platforms: ['ebay'], item: 'i1', title: 'T', price: 5, createInventoryItem: true }));
    expect(sent[0].body).toMatchObject({ inventoryItemId: 'i1' });
    expect(sent[0].body).not.toHaveProperty('createInventoryItem');
  });

  it('Update Listing sends only the changes, and refuses an empty update', async () => {
    const sent = mockHttp({ jobs: [{ platform: 'ebay' }] });
    await updateListingAction.run(ctx({ listing: 'l 1', price: 78, platforms: [] }));
    expect(sent[0]).toMatchObject({ method: 'PATCH', url: `${BASE}/v1/listings/l%201`, body: { changes: { price: 78 } } });
    await expect(updateListingAction.run(ctx({ listing: 'l1' }))).rejects.toThrow(/at least one/);
  });

  it('Delist Listing passes the marketplaces as a query', async () => {
    const sent = mockHttp({ jobs: [{ platform: 'poshmark' }] });
    await delistListingAction.run(ctx({ listing: 'l1', platforms: ['poshmark', 'mercari'] }));
    expect(sent[0]).toMatchObject({ method: 'DELETE', url: `${BASE}/v1/listings/l1`, queryParams: { platforms: 'poshmark,mercari' } });
  });

  it('Add Tracking strips spaces from the number', async () => {
    const sent = mockHttp({ jobId: 'j1' });
    const out = await addTrackingAction.run(ctx({ order: 'o1', carrier: 'usps', trackingNumber: '9405 5118 9956' }));
    expect(sent[0]).toMatchObject({ url: `${BASE}/v1/orders/o1/tracking`, body: { carrier: 'usps', trackingNumber: '940551189956' } });
    expect(out).toMatchObject({ job_id: 'j1' });
  });

  it('Respond to Offer converts a counter to cents and requires a price for it', async () => {
    const sent = mockHttp({ ok: true, status: 'countered' });
    await respondToOfferAction.run(ctx({ offer: 'of1', response: 'counter', counterPrice: 89 }));
    expect(sent[0]).toMatchObject({ url: `${BASE}/v1/offers/of1/respond`, body: { action: 'counter', counterCents: 8900 } });
    await expect(respondToOfferAction.run(ctx({ offer: 'of1', response: 'counter' }))).rejects.toThrow(/Counter Price/);
  });

  it('Find Inventory Items pages until a short page', async () => {
    const page = (n: number) => ({ data: Array.from({ length: n }, (_, i) => ({ id: `i${i}` })) });
    const sent = mockHttp(page(100), page(3));
    const rows = await findInventoryItemsAction.run(ctx({ sku: 'LEV-1', max: 500 }));
    expect(rows.length).toBe(103);
    expect(sent.map((s) => s.queryParams?.['page'])).toEqual(['1', '2']);
    expect(sent[0].queryParams).toMatchObject({ sku: 'LEV-1', limit: '100' });
  });
});

describe('webhooks', () => {
  const secret = 'f3a1b2c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0a1b2';
  const event = { id: 'evt-1', type: 'sale.detected', created: '2026-05-22T19:08:42.110Z', data: { saleId: 's1', salePrice: 84 } };
  const raw = JSON.stringify(event);

  it('verifies a fresh signature over the raw body, and only that', () => {
    expect(verifySignature({ rawBody: raw, header: sign(raw, secret), secret })).toBe(true);
    expect(verifySignature({ rawBody: Buffer.from(raw), header: sign(raw, secret), secret })).toBe(true);
    expect(verifySignature({ rawBody: raw + ' ', header: sign(raw, secret), secret })).toBe(false);
    expect(verifySignature({ rawBody: raw, header: sign(raw, 'other'), secret })).toBe(false);
    expect(verifySignature({ rawBody: raw, header: sign(raw, secret, Math.floor(Date.now() / 1000) - 600), secret })).toBe(false);
    expect(verifySignature({ rawBody: raw, header: undefined, secret })).toBe(false);
    expect(verifySignature({ rawBody: undefined, header: sign(raw, secret), secret })).toBe(false);
  });

  it('registers on enable and deletes on disable', async () => {
    const store = memoryStore();
    const sent = mockHttp({ id: 'wh1', secret }, { ok: true });
    await registerWebhook({ token: 't', store, webhookUrl: 'https://cloud.activepieces.com/api/v1/webhooks/abc', events: ['sale.detected'], label: 'New Sale' });
    expect(sent[0]).toMatchObject({
      method: 'POST',
      url: `${BASE}/v1/webhooks`,
      body: { url: 'https://cloud.activepieces.com/api/v1/webhooks/abc', events: ['sale.detected'], description: 'Activepieces: New Sale' },
    });
    expect(store.data.get('crossly_webhook')).toEqual({ webhookId: 'wh1', secret });
    await unregisterWebhook({ token: 't', store });
    expect(sent[1]).toMatchObject({ method: 'DELETE', url: `${BASE}/v1/webhooks/wh1` });
    expect(store.data.has('crossly_webhook')).toBe(false);
  });

  it('disable still succeeds when the webhook was already deleted in Crossly', async () => {
    const store = memoryStore();
    await store.put('crossly_webhook', { webhookId: 'gone', secret });
    mockHttp(new HttpError({}, { status: 404, responseBody: { error: { code: 'not_found', message: 'no such webhook' } } }));
    await expect(unregisterWebhook({ token: 't', store })).resolves.toBeUndefined();
  });

  it('emits a signed delivery once, flattened, and drops forgeries, other events and retries', async () => {
    const store = memoryStore();
    await store.put('crossly_webhook', { webhookId: 'wh1', secret });
    const delivery = (body: string, header: string) => ({ body: JSON.parse(body), rawBody: body, headers: { 'Crossly-Signature': header } });

    expect(await handleDelivery({ payload: delivery(raw, sign(raw, 'forged')), store, events: ['sale.detected'] })).toEqual([]);

    const ping = JSON.stringify({ ...event, id: 'evt-ping', type: 'test.ping' });
    expect(await handleDelivery({ payload: delivery(ping, sign(ping, secret)), store, events: ['sale.detected'] })).toEqual([]);

    const first = await handleDelivery({ payload: delivery(raw, sign(raw, secret)), store, events: ['sale.detected'] });
    expect(first).toEqual([{ event_id: 'evt-1', event_type: 'sale.detected', event_created: '2026-05-22T19:08:42.110Z', sale_id: 's1', sale_price: 84 }]);
    expect(await handleDelivery({ payload: delivery(raw, sign(raw, secret)), store, events: ['sale.detected'] })).toEqual([]);

    // The "any event" trigger with no events selected takes everything.
    expect(await handleDelivery({ payload: delivery(ping, sign(ping, secret)), store, events: [] })).toHaveLength(1);
  });

  it('every catalog sample flattens to a row with the event fields', () => {
    for (const e of CROSSLY_EVENTS) expect(eventOutput(e.sample), e.key).toMatchObject({ event_type: e.key });
  });
});
