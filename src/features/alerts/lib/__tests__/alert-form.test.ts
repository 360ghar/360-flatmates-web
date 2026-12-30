import * as fc from "fast-check";
import { expect, it } from "vitest";
import { buildFilters, formFromFilters } from "@/features/alerts/lib/alert-form";
import type { SearchFilters } from "@/lib/api/types";

const text = fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,12}[A-Za-z]$/);
const shown = { city: text, locality: text, price_min: fc.nat(), price_max: fc.nat() };
const hidden = {
  q: text,
  bedrooms_min: fc.nat(50),
  bedrooms_max: fc.nat(50),
  amenities: fc.array(text),
  furnishing: fc.constant(["semi_furnished"]),
  semantic_search: fc.boolean()
};
const filtersOf = (fields: object) => fc.record(fields, { requiredKeys: [] }) as fc.Arbitrary<SearchFilters>;
/** As localStorage keeps it: a field set to undefined is gone. */
const stored = (filters: SearchFilters) => JSON.parse(JSON.stringify(filters)) as SearchFilters;

it("an edit replaces the fields the form shows, cleared ones too, and keeps every other filter", () => {
  fc.assert(
    fc.property(filtersOf(hidden), filtersOf(shown), filtersOf(shown), (rest, before, after) => {
      expect(stored(buildFilters(formFromFilters("", after), { ...rest, ...before }))).toEqual({ ...rest, ...after });
    })
  );
});
