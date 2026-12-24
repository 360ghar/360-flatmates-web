import { isActiveRoom, ROOM_QUERY } from "../../src/lib/seo/inventory";
import type { Property } from "../../src/lib/api/types";

/** Only these public fields may enter the build snapshot. */
export interface DiscoverableListing {
  id: string;
  monthly_rent?: number;
  city?: string;
  locality?: string;
  bedrooms?: number;
  area_sqft?: number;
  main_image_url?: string;
  features?: string[];
  /** Source-supplied modification date, falling back to the known creation date. */
  lastmod?: string;
  /** Listing image URLs for image-sitemap entries (main + additional). */
  images?: string[];
  /** Listing title used as image:title in the image sitemap. */
  title?: string;
}

export interface FetchListingsResult {
  listings: DiscoverableListing[];
  /**
   * `false` if the fetch failed (network error, non-2xx, parse error, timeout).
   * `true` if the API responded OK — including an empty result (genuinely zero
   * listings). Distinguishes an outage from a genuinely empty catalog.
   */
  ok: boolean;
}

/**
 * API base URL for fetching listings at build time.
 * Override via SITEMAP_API_BASE_URL (the name is shared with the sitemap for
 * backward compatibility) if the endpoint changes (staging vs production).
 *
 * Keep the build anonymous to match the public edge eligibility check.
 */
const API_BASE =
  process.env.SITEMAP_API_BASE_URL ?? "https://api.360ghar.com/api/v1";
const REQUEST_TIMEOUT_MS = 10_000;
const LISTING_PAGE_SIZE = 100;
/** Stops a backend that keeps answering `has_more: true`; 100 rows a page. */
const LISTING_MAX_PAGES = 200;

/**
 * Decide whether the build is allowed to call the listing API at all.
 *
 * Returns true ONLY for a production build: Netlify `CONTEXT=production`, or a
 * Cloudflare Workers Build of `main` (`WORKERS_CI_BRANCH=main`). Every other
 * context — local builds (CONTEXT unset), Workers Builds of other branches,
 * Netlify deploy previews (`deploy-preview`), and Netlify branch deploys
 * (`branch-deploy`) — skips the fetch so a single contributor running
 * `npm run build` repeatedly, or every PR opening a preview, does not hammer
 * the FastAPI backend / Supabase.
 *
 * No manual override env var by design: the auto-detection matches the only
 * context that needs listing data, and skipping everywhere else is the
 * default. Consumers (sitemap, static HTML) tolerate the empty result; the
 * SPA fallback handles deep listing links client-side at runtime.
 */
export function shouldFetchListingData(): boolean {
  return process.env.CONTEXT === "production" || process.env.WORKERS_CI_BRANCH === "main";
}

/** Keep only calendar-valid, unambiguous ISO dates supplied by the feed. */
export function sourceDate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.exec(value);
  if (!match || !Number.isFinite(Date.parse(value))) return undefined;
  const calendar = new Date(match[1] + "T00:00:00Z");
  return Number.isFinite(calendar.getTime()) && calendar.toISOString().slice(0, 10) === match[1] ? value : undefined;
}

/**
 * Fetch every discoverable listing from the public `/properties` endpoint.
 *
 * The endpoint is unauthenticated (`security: []` in the OpenAPI spec) and
 * returns only active/approved listings. The list is a `CursorPage`
 * (`items`, `next_cursor`, `has_more`; `limit` at most 100); this function
 * follows `next_cursor` until `has_more` is false.
 *
 * A failed or incomplete fetch must stop the production build.
 */
export async function fetchDiscoverableListings(): Promise<FetchListingsResult> {
  if (!shouldFetchListingData()) {
    console.log(
      `[listings] Skipped — CONTEXT is "${process.env.CONTEXT ?? "<unset>"}" ` +
        "(not \"production\"). Returning an empty listing set for this build.",
    );
    return { listings: [], ok: true };
  }

  const listings: DiscoverableListing[] = [];
  let cursor: string | null = null;
  let page = 0;
  const ids = new Set<number>();
  const cursors = new Set<string>();

  try {
    do {
      page++;
      const url = new URL(`${API_BASE}/properties`);
      for (const [key, value] of Object.entries(ROOM_QUERY)) url.searchParams.set(key, value);
      if (cursor) url.searchParams.set("cursor", cursor);
      url.searchParams.set("limit", String(LISTING_PAGE_SIZE));
      // sort_by=newest gives most-recently-created first — useful order for a
      // sitemap and avoids any geo-bias from the default relevance sort.
      url.searchParams.set("sort_by", "newest");

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      const headers: HeadersInit = { Accept: "application/json" };


      const res = await fetch(url.toString(), {
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        console.warn(
          `[listings] API returned HTTP ${res.status} on page ${page}. ` +
            "Returning an empty listing set for this build.",
        );
        return { listings: [], ok: false };
      }

      const data = await res.json() as { items: Property[]; next_cursor: string | null; has_more: boolean };
      if (!Array.isArray(data.items) || typeof data.has_more !== "boolean" ||
          (data.has_more && (!data.next_cursor || typeof data.next_cursor !== "string" || !data.items.length))) {
        throw new Error("Incomplete properties page");
      }
      for (const prop of data.items) {
        if (!Number.isSafeInteger(prop.id) || prop.id <= 0 || ids.has(prop.id) ||
            !prop.purpose || !prop.property_type || !prop.status || typeof prop.is_available !== "boolean") {
          throw new Error("Invalid or repeated property");
        }
        ids.add(prop.id);
        if (!isActiveRoom(prop)) continue;
        const images = [...new Set([prop.main_image_url, ...(prop.images ?? []).map(i => i.image_url)]
          .filter((url): url is string => !!url && url.startsWith("https://") && URL.canParse(url)))];
        for (const amount of [prop.monthly_rent, prop.bedrooms, prop.area_sqft]) {
          if (amount != null && (!Number.isFinite(amount) || amount < 0)) throw new Error("Invalid numeric listing field");
        }
        listings.push({
          id: String(prop.id), title: prop.title?.trim() || undefined,
          city: prop.city ?? undefined, locality: prop.locality ?? undefined,
          monthly_rent: prop.monthly_rent ?? undefined,
          bedrooms: prop.bedrooms ?? undefined, area_sqft: prop.area_sqft ?? undefined,
          features: prop.features ?? undefined, images, main_image_url: images[0],
          lastmod: sourceDate(prop.updated_at) ?? sourceDate(prop.created_at),
        });
      }

      const nextCursor = data.has_more ? data.next_cursor : null;
      if (nextCursor && (cursors.has(nextCursor) || page >= LISTING_MAX_PAGES)) {
        // Truncated: report it as a failed fetch so builds do not ship a partial set.
        console.warn(
          `[listings] Stopped after ${page} page(s): the API kept reporting more rows ` +
            "(repeated cursor or page cap). Discarding the partial listing set.",
        );
        return { listings: [], ok: false };
      }
      if (nextCursor) cursors.add(nextCursor);
      cursor = nextCursor;

      // Brief delay between paginated requests to respect rate limits.
      if (cursor) {
        await new Promise((r) => setTimeout(r, 200));
      }
    } while (cursor);

    console.log(`[listings] Fetched ${listings.length} discoverable listing(s).`);
    return { listings, ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[listings] Could not fetch listings (${msg}). ` +
        "Returning an empty listing set for this build.",
    );
    return { listings: [], ok: false };
  }
}

