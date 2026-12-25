import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  calculateCompatibility,
  getCompatibilityColor
} from "@/lib/compatibility";
import {
  CLEANLINESS_VALUES,
  DRINKING_VALUES,
  FOOD_HABITS_VALUES,
  GUESTS_POLICY_VALUES,
  SLEEP_SCHEDULE_VALUES,
  SMOKING_VALUES,
  WORK_STYLE_VALUES
} from "@/lib/data";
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
  });

  it("uses DESIGN.md compatibility thresholds", () => {
    expect(getCompatibilityColor(70)).toBe("green");
    expect(getCompatibilityColor(40)).toBe("amber");
    expect(getCompatibilityColor(39)).toBe("red");
  });
});

it("gives both people the same score, from 0 to 100, and a perfect one to twins", async () => {
  const answers = fc.record({
    sleep_schedule: fc.option(fc.constantFrom(...SLEEP_SCHEDULE_VALUES), { nil: undefined }),
    cleanliness: fc.option(fc.constantFrom(...CLEANLINESS_VALUES), { nil: undefined }),
    food_habits: fc.option(fc.constantFrom(...FOOD_HABITS_VALUES), { nil: undefined }),
    smoking: fc.option(fc.constantFrom(...SMOKING_VALUES), { nil: undefined }),
    drinking: fc.option(fc.constantFrom(...DRINKING_VALUES), { nil: undefined }),
    guests_policy: fc.option(fc.constantFrom(...GUESTS_POLICY_VALUES), { nil: undefined }),
    work_style: fc.option(fc.constantFrom(...WORK_STYLE_VALUES), { nil: undefined })
  });
  await fc.assert(
    fc.property(answers, answers, (mine, theirs) => {
      const score = (a: typeof mine, b: typeof mine) => calculateCompatibility({ id: 1, ...a }, { id: 2, ...b }).overall_percentage;
      const result = score(mine, theirs);
      expect(score(theirs, mine)).toBe(result);
      const shared = Object.keys(mine).some((key) => mine[key as keyof typeof mine] && theirs[key as keyof typeof mine]);
      expect(result !== null).toBe(shared);
      if (result !== null) expect(Number.isInteger(result) && result >= 0 && result <= 100).toBe(true);
      if (Object.values(mine).some(Boolean)) expect(score(mine, mine)).toBe(100);
    }),
    { numRuns: 500 }
  );
});
