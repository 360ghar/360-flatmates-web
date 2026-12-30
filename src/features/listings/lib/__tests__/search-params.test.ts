import * as fc from "fast-check";
import { createLoader } from "nuqs/server";
import { expect, it } from "vitest";
import { MONEY_MAX } from "@/lib/api/property-fields";
import { FURNISHING_LEVEL_VALUES, KITCHEN_TYPE_VALUES } from "@/lib/data";
import { filtersFromSearchParams, filtersSummary, savedSearchName, savedSearchPath, searchPageParams } from "../search-params";

const cities = [
  { id: 1, name: "Gurugram", is_active: true },
  { id: 2, name: "Pune", is_active: true }
];
const load = createLoader(searchPageParams);
// nuqs reads a literal "%2C" inside a list item as a comma, so leave "%" out.
const text = fc.string({ minLength: 1 }).filter((value) => value.trim() !== "" && !value.includes("%"));

it("opens a saved search with the exact filters it was saved with", async () => {
  await fc.assert(
    fc.property(
      fc.record({
        q: fc.option(text, { nil: "" }),
        city: fc.constantFrom(0, 1, 2),
        bedrooms: fc.constantFrom("", "0", "1", "2", "3", "4", "4+", "50"),
        amenities: fc.uniqueArray(text, { maxLength: 4 }),
        furnishing: fc.subarray([...FURNISHING_LEVEL_VALUES]),
        kitchen: fc.subarray([...KITCHEN_TYPE_VALUES]),
        priceMin: fc.option(fc.nat({ max: 100_000 })),
        priceMax: fc.option(fc.nat({ max: 100_000 }))
      }),
      (chosen) => {
        const saved = filtersFromSearchParams(chosen, cities);
        const stored = JSON.parse(JSON.stringify(saved)) as typeof saved;
        const reopened = load(new URL(savedSearchPath(stored, cities), "https://example.org"));
        expect(filtersFromSearchParams(reopened, cities)).toEqual(saved);
      }
    )
  );
});

// The backend answers 422 for a value out of range, a range the wrong way round or a value it does not know.
it("asks the backend for a valid range, whatever the URL says", async () => {
  const value = fc.oneof(fc.string(), fc.integer().map(String), fc.double().map(String), fc.constantFrom("4+", "NaN", "1e999", "-1"));
  await fc.assert(
    fc.property(
      fc.record({ q: value, city: value, bedrooms: value, furnishing: value, kitchen: value, priceMin: value, priceMax: value }),
      (query) => {
        const filters = filtersFromSearchParams(load(new URLSearchParams(query)), cities);
        const { price_min: min, price_max: max, bedrooms_min: rooms } = filters;
        for (const price of [min, max]) if (price !== undefined) expect(price >= 0 && price <= MONEY_MAX).toBe(true);
        if (min !== undefined && max !== undefined) expect(min).toBeLessThanOrEqual(max);
        if (rooms !== undefined) expect(Number.isInteger(rooms) && rooms >= 0 && rooms <= 50).toBe(true);
        for (const level of filters.furnishing ?? []) expect(FURNISHING_LEVEL_VALUES).toContain(level);
        for (const kitchen of filters.kitchen_type ?? []) expect(KITCHEN_TYPE_VALUES).toContain(kitchen);
      }
    )
  );
});

it("keeps both prices, the lower one as the minimum, in whatever order they were typed", async () => {
  const price = fc.nat({ max: 100_000 });
  await fc.assert(
    fc.property(price, price, (one, other) => {
      const typed = new URLSearchParams({ priceMin: String(one), priceMax: String(other) });
      expect(filtersFromSearchParams(load(typed), cities)).toMatchObject({
        price_min: Math.min(one, other),
        price_max: Math.max(one, other)
      });
    })
  );
});

it("sends a described search back to the page that can run it", () => {
  expect(savedSearchPath({ q: "quiet room", semantic_search: true, amenities: ["WiFi"] }, cities)).toBe(
    "/search/semantic?q=quiet+room&amenities=WiFi"
  );
});

it("names a saved search after its main filters", () => {
  expect(savedSearchName({ city: "Pune", bedrooms_min: 2, bedrooms_max: 2, price_max: 20000 })).toBe(
    "2 BHK in Pune, up to ₹20,000"
  );
  expect(savedSearchName({ bedrooms_min: 4 })).toBe("4+ BHK");
  expect(savedSearchName({ q: "balcony" })).toBe("Rooms, balcony");
});

it("sums up a saved search with what sets it apart first", () => {
  expect(
    filtersSummary({
      property_type: ["flatmate"],
      purpose: "rent",
      amenities: ["wifi"],
      gender_preference: "female",
      sharing_type: "private_room",
      price_max: 25000,
      locality: "Koramangala",
      city: "Bangalore"
    })
  ).toBe("Koramangala, Bangalore · Up to ₹25,000 · Private room · Female only · WiFi");
  expect(filtersSummary({ property_type: ["flatmate"], purpose: "rent" })).toBe("");
});
