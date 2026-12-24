import type { CursorPage } from "./common.types";

/** Largest `limit` the backend accepts on a list route. */
export const MAX_PAGE_LIMIT = 100;

/** Thrown on an incomplete list. `items` holds the rows already read. */
export class ListTruncatedError<T> extends Error {
  constructor(readonly items: T[]) {
    super(`Incomplete list after ${items.length} rows. The cursor was invalid, repeated or exceeded the page limit.`);
    this.name = "ListTruncatedError";
  }
}

/**
 * Read every row of a list: request a page, follow `next_cursor` while
 * `has_more` is true. `request` must send the same filters on every page.
 * `maxPages` stops a runaway list (100 rows a page); a list that is still
 * `has_more` then throws `ListTruncatedError` instead of passing as complete.
 */
export async function fetchAllPages<T>(
  request: (cursor: string | undefined) => Promise<CursorPage<T>>,
  maxPages = 50
): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  const pageCap = Number.isFinite(maxPages) ? Math.trunc(maxPages) : 50;
  for (let page = 0; page < pageCap; page += 1) {
    const result = await request(cursor);
    items.push(...result.items);
    if (result.has_more === false) return items;
    const next = result.next_cursor;
    if (result.has_more !== true || typeof next !== "string" || !next.trim() || seen.has(next)) {
      throw new ListTruncatedError(items);
    }
    seen.add(next);
    cursor = next;
  }
  throw new ListTruncatedError(items);
}

/**
 * Opt in only for views with per-row actions. A truncated read is still a
 * failed query: never cache it as a complete list or use it for totals.
 */
export function listForDisplay<T>(
  data: T[] | undefined,
  error: Error | null,
  key: (item: T) => string | number
) {
  if (!(error instanceof ListTruncatedError) || !error.items.length) {
    return { data, error, partial: false };
  }
  // A cursor loop can repeat an entire page. Show each action only once.
  const rows = new Map<string | number, T>();
  for (const item of error.items as T[]) rows.set(key(item), item);
  return { data: Array.from(rows.values()), error: null, partial: true };
}
