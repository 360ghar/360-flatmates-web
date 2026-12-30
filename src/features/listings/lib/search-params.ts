/**
 * nuqs parser definitions for URL search params.
 *
 * These parsers define the shape of query-string state for /search and /discover.
 * They enable deep-linking (visiting /search?city=Delhi pre-fills filters) and
 * shareable URLs out of the box.
 *
 * Usage:
 *   import { searchPageParams, discoverPageParams } from "@/features/listings/lib/search-params";
 *   const [params, setParams] = useQueryStates(searchPageParams);
 */
import {
  parseAsString,
  parseAsInteger,
  parseAsArrayOf,
  createParser,
  createSerializer,
  type inferParserType,
} from "nuqs";
import type { CatalogCity, SearchFilters } from "@/lib/api/types";
import { MONEY_MAX } from "@/lib/api/property-fields";
import { readEnumList } from "@/lib/api/schema";
import { FURNISHING_LEVEL_VALUES, KITCHEN_TYPE_VALUES } from "@/lib/data";
import { formatBudgetRange, formatCurrencyINR, formatLocation, formatSharingType, humanizeSnakeCase } from "@/lib/utils/format";

// ── Search page params ─────────────────────────────────────────
// URL: /search?q=Delhi&city=1&bedrooms=2&amenities=WiFi,Parking&priceMin=3000&priceMax=15000
//
// Note: the `page` URL param is intentionally NOT included. Backend list
// endpoints now accept an opaque `cursor` only; passing `page=` no longer
// matches the wire protocol. For backwards-compat, callers that still receive
// a deep link with `page=` should treat it as a hint to reset to the first
// page (handled by useRemoveLegacyPage).

/** Strict lat parser: empty/invalid/out-of-bounds → null (never 0,0 from ""). */
const parseAsLatitude = createParser({
  parse: (v) => {
    if (v.trim() === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < -90 || n > 90) return null;
    return Number(n.toFixed(4));
  },
  serialize: (v) => v.toString(),
});

/** Strict lng parser: empty/invalid/out-of-bounds → null (never 0,0 from ""). */
const parseAsLongitude = createParser({
  parse: (v) => {
    if (v.trim() === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < -180 || n > 180) return null;
    return Number(n.toFixed(4));
  },
  serialize: (v) => v.toString(),
});

export const searchPageParams = {
  q: parseAsString.withDefault(""),
  city: parseAsInteger.withDefault(0),
  bedrooms: parseAsString.withDefault(""),
  amenities: parseAsArrayOf(parseAsString, ",").withDefault([]),
  furnishing: parseAsArrayOf(parseAsString, ",").withDefault([]),
  kitchen: parseAsArrayOf(parseAsString, ",").withDefault([]),
  priceMin: parseAsInteger,
  priceMax: parseAsInteger,
};

// ── Discover page params ───────────────────────────────────────
// URL: /discover?city=2&filter=Nearby&latitude=12.97&longitude=77.59

export const discoverPageParams = {
  city: parseAsInteger.withDefault(0),
  filter: parseAsString.withDefault("Nearby"),
  latitude: parseAsLatitude,
  longitude: parseAsLongitude,
};

// ── Filters and saved searches ─────────────────────────────────

/** `value` when it is a finite number inside the range, else undefined: a hand-edited URL must not send a 422. */
function inRangeOrUndefined(value: number | null | undefined, min: number, max: number): number | undefined {
  return value != null && Number.isFinite(value) && value >= min && value <= max ? value : undefined;
}

/** The filters the user chose on /search. A URL can carry any text, so only values the backend knows go out. */
export function filtersFromSearchParams(
  params: inferParserType<typeof searchPageParams>,
  cities: CatalogCity[]
): SearchFilters {
  const furnishing = readEnumList(FURNISHING_LEVEL_VALUES, params.furnishing);
  const kitchenTypes = readEnumList(KITCHEN_TYPE_VALUES, params.kitchen);
  // The backend declares bedrooms as an integer 0..50: 2.5 would be a 422.
  const bedroomCount = Number(params.bedrooms || NaN);
  const bedrooms = params.bedrooms === "4+" ? 4 : Number.isInteger(bedroomCount) ? inRangeOrUndefined(bedroomCount, 0, 50) : undefined;
  const prices = [params.priceMin, params.priceMax].map((price) => inRangeOrUndefined(price, 0, MONEY_MAX));
  // Bounds typed the wrong way round are a 422 too: the lower one is the minimum.
  if (prices[0] !== undefined && prices[1] !== undefined && prices[0] > prices[1]) prices.reverse();
  return {
    q: params.q || undefined,
    city: cities.find((c) => c.id === params.city)?.name,
    // "4+" has no upper bound; a plain number is exact.
    bedrooms_min: bedrooms,
    bedrooms_max: params.bedrooms === "4+" ? undefined : bedrooms,
    amenities: params.amenities.length > 0 ? params.amenities : undefined,
    furnishing: furnishing.length > 0 ? furnishing : undefined,
    kitchen_type: kitchenTypes.length > 0 ? kitchenTypes : undefined,
    price_min: prices[0],
    price_max: prices[1]
  };
}

const serializeSearch = createSerializer(searchPageParams);

function findCity(name: string | undefined, cities: CatalogCity[]): CatalogCity | undefined {
  return cities.find((c) => c.name.toLowerCase() === name?.toLowerCase());
}

/** The page that runs a saved search again, with every filter it can hold (inverse of `filtersFromSearchParams`). */
export function savedSearchPath(filters: SearchFilters, cities: CatalogCity[]): string {
  const { bedrooms_min: min, bedrooms_max: max } = filters;
  return serializeSearch(filters.semantic_search ? "/search/semantic" : "/search", {
    // An old entry can hold a locality. /search has no field for it, but text search covers it.
    q: filters.q ?? filters.locality ?? "",
    city: findCity(filters.city, cities)?.id ?? 0,
    bedrooms: min === undefined ? "" : min === 4 && max === undefined ? "4+" : String(min),
    amenities: filters.amenities ?? [],
    furnishing: filters.furnishing ?? [],
    kitchen: filters.kitchen_type ?? [],
    priceMin: filters.price_min ?? null,
    priceMax: filters.price_max ?? null
  });
}

function roomsLabel({ bedrooms_min: min, bedrooms_max: max }: SearchFilters): string {
  return min === undefined ? "" : `${min}${max === undefined ? "+" : ""} BHK`;
}

/** A saved search in one line, what sets it apart first. Leaves out what every search here shares, such as the rent purpose. */
export function filtersSummary(filters: SearchFilters): string {
  const { price_min: priceMin, price_max: priceMax, gender_preference: gender } = filters;
  const words = [...(filters.furnishing ?? []), ...(filters.kitchen_type ?? []), ...(filters.amenities ?? [])];
  return [
    filters.q,
    formatLocation(filters.locality, filters.city),
    (priceMin !== undefined || priceMax !== undefined) && formatBudgetRange(priceMin, priceMax),
    roomsLabel(filters),
    formatSharingType(filters.sharing_type),
    gender && gender !== "any" && `${gender} only`,
    ...words.map(humanizeSnakeCase)
  ].filter(Boolean).map((part) => String(part).replace(/^./, (c) => c.toUpperCase())).join(" · ");
}

/** A first name for a saved search. The user can rename it. */
export function savedSearchName(filters: SearchFilters): string {
  const { q, city, price_max: priceMax } = filters;
  const rooms = roomsLabel(filters) || "Rooms";
  return [
    city ? `${rooms} in ${city}` : rooms,
    q,
    priceMax !== undefined && `up to ${formatCurrencyINR(priceMax)}`
  ].filter(Boolean).join(", ");
}
