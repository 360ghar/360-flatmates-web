import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { flatmatesProfileSchema, type OwnProfile } from "@/lib/schemas/profile";
import { profileCompletion } from "./profile-progress";

describe("profileCompletion", () => {
  it("is 100 for a completed onboarding", () => {
    expect(profileCompletion(flatmatesProfileSchema.parse({ id: 1, onboarding_completed: true }))).toBe(100);
  });

  it("is 0 for an empty profile and grows with each answer", () => {
    const empty = flatmatesProfileSchema.parse({ id: 1, full_name: null, mode: null });
    expect(profileCompletion(empty)).toBe(0);
    const some = flatmatesProfileSchema.parse({ id: 1, full_name: "Aditi", city: "Pune", mode: "seeker" });
    expect(profileCompletion(some)).toBeGreaterThan(0);
    expect(profileCompletion(some)).toBeLessThan(100);
  });
});

// 05e43e3: a card said "100%" and "complete your profile" at the same time.
it("says 100 only when onboarding is complete, and never drops for one more answer", async () => {
  const answers = {
    mode: "seeker", city: "Pune", locality: "Baner", full_name: "Aditi", age: 27, profession: "Nurse",
    profile_image_url: "https://example.org/a.webp", sleep_schedule: "early_bird", cleanliness: "tidy",
    food_habits: "vegetarian", smoking: "never", drinking: "never", guests_policy: "occasional_ok", work_style: "wfh",
    budget_min: 1, budget_max: 2, move_in_timeline: "flexible", gender_preference: "any"
  } as unknown as OwnProfile;
  const keys = Object.keys(answers) as (keyof OwnProfile)[];
  await fc.assert(
    fc.property(fc.subarray(keys), fc.constantFrom(...keys), (filled, next) => {
      const share = (fields: (keyof OwnProfile)[]) =>
        profileCompletion(Object.fromEntries(fields.map((key) => [key, answers[key]])) as OwnProfile);
      const [before, after] = [share(filled), share([...new Set([...filled, next])])];
      expect(before >= 0 && before <= after && after <= 99).toBe(true);
      expect(after > before).toBe(!filled.includes(next));
    })
  );
});
