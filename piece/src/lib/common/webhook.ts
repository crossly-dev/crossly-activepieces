import { createHmac, timingSafeEqual } from 'crypto';
import { HttpMethod } from '@activepieces/pieces-common';

import { crosslyRequest, isRecord, segment } from './client';
import { FlatRecord, flattenRecord } from './flatten';

/** Deliveries older than this are refused (https://crossly.net/docs/api-webhooks#verifying-signatures). */
const TOLERANCE_SECONDS = 300;
const STORE_KEY = 'crossly_webhook';
const SEEN_KEY = 'crossly_seen_event_ids';
const SEEN_LIMIT = 200;

type StoredWebhook = { webhookId: string; secret: string };

type TriggerStore = {
  get<T>(key: string): Promise<T | null>;
  put<T>(key: string, value: T): Promise<T>;
  delete(key: string): Promise<void>;
};

/**
 * Register a Crossly webhook for these events pointing at the flow's URL, and keep its id and signing secret (the
 * secret is returned once, on creation). An empty `events` list subscribes to every event.
 */
export async function registerWebhook({
  token,
  store,
  webhookUrl,
  events,
  label,
}: {
  token: string;
  store: TriggerStore;
  webhookUrl: string;
  events: string[];
  label: string;
}): Promise<void> {
  const created = await crosslyRequest<{ id?: string; secret?: string }>({
    token,
    method: HttpMethod.POST,
    path: '/v1/webhooks',
    body: { url: webhookUrl, events, description: `Activepieces: ${label}`.slice(0, 500) },
  });
  if (typeof created.id !== 'string' || typeof created.secret !== 'string') {
    throw new Error('Crossly did not return the new webhook id and signing secret.');
  }
  try {
    await store.put<StoredWebhook>(STORE_KEY, { webhookId: created.id, secret: created.secret });
  } catch (error) {
    await deleteWebhook(token, created.id).catch(() => undefined);
    throw error;
  }
}

export async function unregisterWebhook({ token, store }: { token: string; store: TriggerStore }): Promise<void> {
  const stored = toStoredWebhook(await store.get(STORE_KEY));
  if (stored) await deleteWebhook(token, stored.webhookId);
  await store.delete(STORE_KEY);
  await store.delete(SEEN_KEY);
}

async function deleteWebhook(token: string, webhookId: string): Promise<void> {
  try {
    await crosslyRequest({ token, method: HttpMethod.DELETE, path: `/v1/webhooks/${segment(webhookId, 'Webhook ID')}` });
  } catch (error) {
    // Already gone (deleted in Settings, or the token's app was disconnected): nothing left to clean up.
    if (error instanceof Error && error.message.startsWith('Crossly API 404')) return;
    throw error;
  }
}

/**
 * Check `Crossly-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>` in constant time, refusing a
 * stale timestamp. The raw bytes are what was signed: a re-serialised body would not match.
 */
export function verifySignature({
  rawBody,
  header,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
}: {
  rawBody: unknown;
  header: string | undefined;
  secret: string | undefined;
  nowSeconds?: number;
}): boolean {
  const body = rawBodyBuffer(rawBody);
  if (!body || !header || !secret) return false;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value);
    if (key === 'v1' && /^[0-9a-f]+$/i.test(value)) signatures.push(value);
  }
  if (timestamp === null || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest();
  return signatures.some((signature) => {
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}

/**
 * Turn one delivery into the flow's trigger output: verify it, keep it only if it is one of `events` (every
 * endpoint also receives `test.ping`), drop a retry of an event already handled (deliveries are at-least-once),
 * and flatten it.
 */
export async function handleDelivery({
  payload,
  store,
  events,
}: {
  payload: { body: unknown; headers: Record<string, string>; rawBody?: unknown };
  store: TriggerStore;
  events: string[];
}): Promise<FlatRecord[]> {
  const stored = toStoredWebhook(await store.get(STORE_KEY));
  const valid = verifySignature({
    rawBody: payload.rawBody,
    header: headerValue(payload.headers, 'crossly-signature'),
    secret: stored?.secret,
  });
  if (!valid) return [];

  const body = typeof payload.body === 'string' ? safeJson(payload.body) : payload.body;
  if (!isRecord(body) || typeof body['type'] !== 'string' || typeof body['id'] !== 'string') return [];
  if (events.length > 0 && !events.includes(body['type'])) return [];

  const seenRaw = await store.get<unknown>(SEEN_KEY);
  const seen = Array.isArray(seenRaw) ? seenRaw.filter((id): id is string => typeof id === 'string') : [];
  if (seen.includes(body['id'])) return [];
  await store.put(SEEN_KEY, [...seen, body['id']].slice(-SEEN_LIMIT));

  return [eventOutput(body)];
}

/** `{ id, type, created, data: {...} }` -> one flat row: event_id, event_type, event_created, then the data fields. */
export function eventOutput(event: Record<string, unknown>): FlatRecord {
  return {
    event_id: typeof event['id'] === 'string' ? event['id'] : null,
    event_type: typeof event['type'] === 'string' ? event['type'] : null,
    event_created: typeof event['created'] === 'string' ? event['created'] : null,
    ...flattenRecord(event['data']),
  };
}

function toStoredWebhook(value: unknown): StoredWebhook | null {
  if (!isRecord(value)) return null;
  const { webhookId, secret } = value;
  return typeof webhookId === 'string' && typeof secret === 'string' ? { webhookId, secret } : null;
}

function headerValue(headers: Record<string, string> | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  for (const [key, value] of Object.entries(headers)) if (key.toLowerCase() === name) return value;
  return undefined;
}

function rawBodyBuffer(rawBody: unknown): Buffer | undefined {
  if (Buffer.isBuffer(rawBody)) return rawBody;
  if (typeof rawBody === 'string') return Buffer.from(rawBody, 'utf8');
  if (rawBody instanceof Uint8Array) return Buffer.from(rawBody);
  return undefined;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
