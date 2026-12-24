import { describe, expect, it } from "vitest";
import {
  calculateCompatibility,
  getCompatibilityColor
} from "@/lib/compatibility";
import type { CompatibilityProfile } from "@/lib/compatibility";

const baseProfile = {
  id: 1,
  sleep_schedule: "early_bird",
  cleanliness: "tidy",
  food_habits: "vegetarian",
  smoking: "never",
  drinking: "never",
  guests_policy: "occasional_ok",
  work_style: "wfh"
} satisfies CompatibilityProfile;

describe("compatibility engine", () => {
  it("scores an exact lifestyle match at 100 with green status", () => {
    const result = calculateCompatibility(baseProfile, {
      ...baseProfile,
      id: 2
    });

    expect(result.overall_percentage).toBe(100);
    expect(result.color).toBe("green");
    expect(result.dimensions).toHaveLength(7);
    expect(result.dimensions.every((dimension) => dimension.match)).toBe(true);
  });

  it("weights strict lifestyle gaps into an amber compatibility score", () => {
    const result = calculateCompatibility(baseProfile, {
      id: 3,
      sleep_schedule: "night_owl",
      cleanliness: "minimal",
      food_habits: "non_vegetarian",
      smoking: "regularly",
      drinking: "never",
      guests_policy: "open_house",
      work_style: "office"
    });

    // 40 with the 100/70/40 smoking/drinking scale (matches the backend
    // _score_lifestyle_level and the Flutter engine).
    expect(result.overall_percentage).toBe(40);
    expect(result.color).toBe("amber");
    expect(result.dimensions.find((item) => item.name === "food_habits")?.score).toBe(0);
    expect(result.summary).toContain("Food habits: preference gap");
  });

  it("uses DESIGN.md compatibility thresholds", () => {
    expect(getCompatibilityColor(70)).toBe("green");
    expect(getCompatibilityColor(40)).toBe("amber");
    expect(getCompatibilityColor(39)).toBe("red");
  });
});
