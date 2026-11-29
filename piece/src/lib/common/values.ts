/** Drop undefined, null, empty strings and empty arrays, so a PATCH only carries what the user filled in. */
export function compact(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value) && value.length === 0) continue;
    out[key] = value;
  }
  return out;
}

/** An Activepieces array prop of text items -> trimmed, non-empty strings. */
export function textList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.map((v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')).filter(Boolean);
  return items.length ? items : undefined;
}

/** Dollars as typed (12.5) -> integer cents (1250). */
export function toCents(dollars: number | undefined | null): number | undefined {
  if (dollars === undefined || dollars === null || !Number.isFinite(dollars)) return undefined;
  return Math.round(dollars * 100);
}

/** Clamp a "max results" prop to 1..500 (default 100). */
export function maxResults(value: number | undefined | null): number {
  if (value === undefined || value === null || !Number.isFinite(value)) return 100;
  return Math.max(1, Math.min(500, Math.floor(value)));
}

export const CONDITION_OPTIONS = [
  { label: 'New', value: 'new' },
  { label: 'Like new', value: 'like_new' },
  { label: 'Good', value: 'good' },
  { label: 'Fair', value: 'fair' },
  { label: 'Poor', value: 'poor' },
  { label: 'Refurbished', value: 'refurbished' },
];
