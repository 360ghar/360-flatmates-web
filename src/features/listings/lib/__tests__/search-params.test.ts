import * as fc from "fast-check";
import { createLoader } from "nuqs/server";
import { expect, it } from "vitest";
import { FURNISHING_LEVEL_VALUES, KITCHEN_TYPE_VALUES } from "@/lib/data";
import { filtersFromSearchParams, savedSearchName, savedSearchPath, searchPageParams } from "../search-params";

const cities = [
  { id: 1, name: "Gurugram", is_active: true },
  { id: 2, name: "Pune", is_active: true }
];
const load = createLoader(searchPageParams);
// nuqs reads a literal "%2C" inside a list item as a comma, so leave "%" out.
const text = fc.string({ minLength: 1 }).filter((value) => value.trim() !== "" && !value.includes("%"));

it("opens a saved search with the exact filters it was saved with", () => {
  fc.assert(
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
        const saved = filtersFromSearchParams({ ...chosen, cursor: "" }, cities);
        const stored = JSON.parse(JSON.stringify(saved)) as typeof saved;
        const reopened = load(new URL(savedSearchPath(stored, cities), "https://example.org"));
        expect(filtersFromSearchParams(reopened, cities)).toEqual(saved);
      }
    )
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
