import { describe, expect, it } from "vitest";
import { calculateCompatibility, type CompatibilityProfile } from "@/lib/compatibility";
import golden from "../fixtures/flatmates_compatibility_golden.json";

/** The server reads null and blank as "not answered"; a web profile leaves such a question out. */
function answered(profile: Record<string, string | null>): CompatibilityProfile {
  return Object.fromEntries(Object.entries(profile).filter(([, value]) => value?.trim()));
}

// The fixture is a copy of tests/fixtures/flatmates_compatibility_golden.json in the backend.
// The server engine writes it (scripts/gen_compatibility_golden.py). Never edit it by hand.
describe("compatibility engine against the server's golden cases", () => {
  it.each(golden.cases.map((item) => [item.name, item] as const))("%s", (_name, { user, peer, expected }) => {
    const result = calculateCompatibility(answered(user), answered(peer));

    expect(result.overall_percentage).toBe(expected.percentage);
    expect(result.color).toBe(expected.color);
    expect(
      result.dimensions.map(({ name, weight, user_value, peer_value, score, match }) => ({
        name,
        weight,
        user_value: user_value ?? null,
        peer_value: peer_value ?? null,
        score,
        match
      }))
    ).toEqual(expected.dimensions.map(({ summary: _summary, ...dimension }) => dimension));
  });
});
