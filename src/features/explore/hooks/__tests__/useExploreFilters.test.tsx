import { act, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import { expect, it, vi } from "vitest";

vi.mock("@/hooks/queries/useCatalogs", () => ({ useAmenities: () => ({ data: [], isLoading: false }) }));

import { useExploreFilters } from "@/features/explore/hooks/useExploreFilters";
import { searchStore } from "@/lib/stores/search-store";

const BUDGETS = {
  under5k: [undefined, 5000],
  "5k-10k": [5000, 10000],
  "10k-20k": [10000, 20000],
  "20k-30k": [20000, 30000],
  "30k+": [30000, undefined]
} as const;
type Budget = keyof typeof BUDGETS;

const price = () => {
  const { price_min, price_max } = searchStore.getState().filters;
  return [price_min, price_max];
};

it("holds the bounds of the last budget picked, and none after picking it twice", async () => {
  const { result } = renderHook(() => useExploreFilters());
  await fc.assert(
    fc.property(fc.array(fc.constantFrom(...(Object.keys(BUDGETS) as Budget[])), { maxLength: 6 }), (picks) => {
      act(() => searchStore.getState().resetFilters());
      let selected: Budget | null = null;
      for (const pick of picks) {
        act(() => result.current.handleFilterToggle("budget", pick));
        selected = selected === pick ? null : pick;
        expect(price()).toEqual(selected ? BUDGETS[selected] : [undefined, undefined]);
      }
    })
  );
});
