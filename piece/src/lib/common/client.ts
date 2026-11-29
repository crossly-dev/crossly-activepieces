import { AuthenticationType, HttpError, HttpMethod, httpClient } from '@activepieces/pieces-common';

export const CROSSLY_API_BASE = 'https://crossly.net/api';

const MAX_RATE_LIMIT_RETRIES = 3;

export type CrosslyQuery = Record<string, string | number | boolean | string[] | null | undefined>;

export type CrosslyList<T> = {
  data: T[];
  pagination?: { page: number; limit: number; total?: number; totalPages?: number };
};

/**
 * One call to the Crossly API (https://crossly.net/docs). Empty query values are dropped, arrays are sent
 * comma-separated, a 429 waits for the server's Retry-After and tries again, and any other error is rethrown with
 * Crossly's own error code, message and correlation id so the run log says what went wrong.
 */
export async function crosslyRequest<T>({
  token,
  method,
  path,
  query,
  body,
  idempotencyKey,
}: {
  token: string;
  method: HttpMethod;
  path: string;
  query?: CrosslyQuery;
  body?: Record<string, unknown>;
  idempotencyKey?: string;
}): Promise<T> {
  const queryParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length) queryParams[key] = value.join(',');
    } else {
      queryParams[key] = String(value);
    }
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  for (let attempt = 0; ; attempt++) {
    try {
      const response = await httpClient.sendRequest<T>({
        method,
        url: `${CROSSLY_API_BASE}${path}`,
        headers,
        queryParams,
        body,
        authentication: { type: AuthenticationType.BEARER_TOKEN, token },
      });
      return response.body;
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      if (error.response.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
        await sleep(retryAfterMs(error.response.body, attempt));
        continue;
      }
      throw new Error(describeError(error));
    }
  }
}

/** Every page of a `{ data, pagination }` list, up to `max` rows. */
export async function crosslyListAll<T>({
  token,
  path,
  query,
  max,
}: {
  token: string;
  path: string;
  query?: CrosslyQuery;
  max: number;
}): Promise<T[]> {
  const rows: T[] = [];
  const limit = Math.min(100, max);
  for (let page = 1; rows.length < max; page++) {
    const result = await crosslyRequest<CrosslyList<T>>({
      token,
      method: HttpMethod.GET,
      path,
      query: { ...query, page, limit },
    });
    const data = Array.isArray(result.data) ? result.data : [];
    rows.push(...data);
    const totalPages = result.pagination?.totalPages;
    if (data.length < limit || (totalPages !== undefined && page >= totalPages)) break;
  }
  return rows.slice(0, max);
}

/** A path segment, encoded, so an id can never change which endpoint is called. */
export function segment(value: unknown, label: string): string {
  const text = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
  if (!text) throw new Error(`${label} is required.`);
  return encodeURIComponent(text);
}

/**
 * The same key on every retry of one step in one run (and a different one for every other step, even a second step
 * of the same action), so the API can recognise a retry instead of doing the work twice:
 * https://crossly.net/docs/api-errors (idempotency).
 */
export function idempotencyKeyFor(runId: string | undefined, stepName: string | undefined): string | undefined {
  return runId && stepName ? `activepieces-${runId}-${stepName}`.slice(0, 255) : undefined;
}

function describeError(error: HttpError): string {
  const status = error.response.status;
  const body = error.response.body;
  const envelope = isRecord(body) && isRecord(body['error']) ? body['error'] : undefined;
  const code = envelope && typeof envelope['code'] === 'string' ? envelope['code'] : undefined;
  const message = envelope && typeof envelope['message'] === 'string' ? envelope['message'] : undefined;
  const correlationId = isRecord(body) && typeof body['correlationId'] === 'string' ? body['correlationId'] : undefined;
  const hint =
    status === 401
      ? ' Check that the personal access token is correct and has not been revoked.'
      : status === 403
        ? ' The token is missing a scope this step needs: create one with the scopes listed in the connection help.'
        : '';
  const detail = message ? `${code ? `${code}: ` : ''}${message}` : typeof body === 'string' && body ? body.slice(0, 300) : 'request failed';
  return `Crossly API ${status}: ${detail}${correlationId ? ` (correlation id ${correlationId})` : ''}.${hint}`;
}

function retryAfterMs(body: unknown, attempt: number): number {
  const fromBody = isRecord(body) && isRecord(body['error']) ? Number(body['error']['retryAfter']) : NaN;
  const seconds = Number.isFinite(fromBody) && fromBody > 0 ? fromBody : 2 ** attempt * 2;
  return Math.min(seconds, 30) * 1000;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
