import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { MOVE_IN_FILTER_VALUES, SEARCH_SORT_VALUES } from "@/lib/data";
import { upgradeLegacyFilters } from "@/lib/stores/search-store";
import {
  LEGACY_SAVED_SEARCHES_KEY,
  SAVED_SEARCHES_KEY,
  createSavedSearch,
  createSearchAlert,
  deleteSavedSearchById,
  loadSavedSearches,
  loadSearchAlerts,
  updateSavedSearch,
  updateSearchAlert
} from "./saved-searches";

describe("saved searches storage", () => {
  beforeEach(() => window.localStorage.clear());

  it("upgrades v1 entries to single-value filters and removes the v1 key", () => {
    window.localStorage.setItem(
      LEGACY_SAVED_SEARCHES_KEY,
      JSON.stringify([
        {
          id: 1,
          user_id: 0,
          name: "Koramangala rooms",
          alert_enabled: false,
          filters: {
            city: "Bengaluru",
            sharing_type: ["private_room", "shared_room"],
            move_in: ["immediately"],
            search_type: "listings",
            sort_by: "match_percentage"
          }
        }
      ])
    );

    const [saved] = loadSavedSearches();

    expect(saved.filters).toEqual({ city: "Bengaluru", sharing_type: "private_room", move_in: "immediate" });
    expect(window.localStorage.getItem(LEGACY_SAVED_SEARCHES_KEY)).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(SAVED_SEARCHES_KEY) ?? "[]")).toHaveLength(1);
  });

  it("reads v2 entries as stored", () => {
    window.localStorage.setItem(
      SAVED_SEARCHES_KEY,
      JSON.stringify([{ id: 2, user_id: 0, name: "n", alert_enabled: false, filters: { city: "Pune" } }])
    );
    expect(loadSavedSearches()[0].filters).toEqual({ city: "Pune" });
  });

  it("keeps the stored fields a partial update leaves unset", () => {
    const saved = createSavedSearch({ name: "Pune rooms", filters: { city: "Pune" }, alert_enabled: true });
    updateSavedSearch(saved.id, { name: "Pune flats", filters: undefined, alert_enabled: undefined });
    expect(loadSavedSearches()[0]).toMatchObject({ name: "Pune flats", filters: { city: "Pune" }, alert_enabled: true });

    const alert = createSearchAlert({ name: "Daily", filters: { city: "Pune" }, frequency: "weekly", channels: ["email"] });
    updateSearchAlert(alert.id, { name: undefined, filters: undefined, frequency: undefined, channels: undefined, enabled: false });
    expect(loadSearchAlerts()[0]).toMatchObject({
      name: "Daily",
      filters: { city: "Pune" },
      frequency: "weekly",
      channels: ["email"],
      enabled: false
    });
  });
});

const filterValue = fc.oneof(
  fc.constantFrom("private_room", "immediately", "immediate", "newest", "best", "any", ""),
  fc.array(fc.constantFrom("private_room", "immediately", "flexible"), { maxLength: 3 }),
  fc.integer(),
  fc.constant(null)
);

it("upgrades an old filter once: a second upgrade changes nothing", async () => {
  await fc.assert(
    fc.property(
      fc.dictionary(
        fc.constantFrom("sharing_type", "gender_preference", "move_in", "sort_by", "search_type", "society_type", "sub_locality", "city"),
        filterValue
      ),
      (old) => {
        const once = upgradeLegacyFilters({ ...old });
        expect(upgradeLegacyFilters({ ...once })).toEqual(once);
        if ("move_in" in once) expect(MOVE_IN_FILTER_VALUES).toContain(once.move_in);
        if ("sort_by" in once) expect(SEARCH_SORT_VALUES).toContain(once.sort_by);
      }
    )
  );
});

it("keeps exactly the searches that were saved and not deleted, newest first", async () => {
  const step = fc.oneof(fc.record({ save: fc.string({ minLength: 1 }) }), fc.record({ remove: fc.nat({ max: 5 }) }));
  await fc.assert(
    fc.property(fc.array(step, { maxLength: 12 }), (steps) => {
      localStorage.clear();
      let kept: Array<{ id: number; name: string }> = [];
      for (const next of steps) {
        if ("save" in next) kept = [{ id: createSavedSearch({ name: next.save, filters: {} }).id, name: next.save }, ...kept];
        else if (kept[next.remove]) {
          deleteSavedSearchById(kept[next.remove].id);
          kept = kept.filter((_search, index) => index !== next.remove);
        }
      }
      expect(loadSavedSearches().map(({ id, name }) => ({ id, name }))).toEqual(kept);
    })
  );
});
