import { isRecord } from './client';

export type FlatValue = string | number | boolean | null;
export type FlatRecord = Record<string, FlatValue>;

const MAX_DEPTH = 3;

/** `quantityAvailable` -> `quantity_available`, so output keys read well as spreadsheet columns. */
export function snakeCase(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

/**
 * Flatten an API object into one level of snake_case keys with primitive values:
 * `{ buyerAddress: { city: 'Austin' } }` -> `{ buyer_address_city: 'Austin' }`. Lists of plain values are joined
 * with ", "; lists of objects (and anything nested deeper than three levels) are kept as JSON text.
 */
export function flattenRecord(value: unknown, prefix = '', depth = 0, out: FlatRecord = {}): FlatRecord {
  if (!isRecord(value)) return out;
  for (const [rawKey, item] of Object.entries(value)) {
    const key = prefix ? `${prefix}_${snakeCase(rawKey)}` : snakeCase(rawKey);
    if (item === undefined) continue;
    if (item === null || typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
      out[key] = item;
    } else if (Array.isArray(item)) {
      out[key] = item.every((v) => v === null || ['string', 'number', 'boolean'].includes(typeof v))
        ? item.map((v) => String(v)).join(', ')
        : JSON.stringify(item);
    } else if (isRecord(item) && depth < MAX_DEPTH) {
      flattenRecord(item, key, depth + 1, out);
    } else {
      out[key] = JSON.stringify(item);
    }
  }
  return out;
}

/** Flatten every row and give them all the same keys (missing ones as null), so a list maps cleanly to columns. */
export function flattenRows(rows: unknown[]): FlatRecord[] {
  const flat = rows.map((row) => flattenRecord(row));
  const keys = new Set<string>();
  for (const row of flat) for (const key of Object.keys(row)) keys.add(key);
  return flat.map((row) => {
    const full: FlatRecord = {};
    for (const key of keys) full[key] = row[key] ?? null;
    return full;
  });
}
