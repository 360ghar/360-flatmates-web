import * as fc from "fast-check";
import { expect, it } from "vitest";
import { calculateCompatibility, type CompatibilityProfile } from "@/lib/compatibility";
import { LIFESTYLE_DIMENSIONS } from "@/lib/data";
import type { CompatibilityDimension } from "@/lib/api/types";
import { contributionFor, findTopOpportunity } from "./compatibility-view";

/** Any answers, each of them possibly missing. */
const profile: fc.Arbitrary<CompatibilityProfile> = fc.record(
  Object.fromEntries(
    LIFESTYLE_DIMENSIONS.map(({ key, options }) => [key, fc.constantFrom(...options.map((option) => option.value))])
  ),
  { requiredKeys: [] }
);

function score(user: CompatibilityProfile, peer: CompatibilityProfile) {
  const result = calculateCompatibility(user, peer);
  return { overall: result.overall_percentage, dimensions: result.dimensions as CompatibilityDimension[] };
}

it("splits the overall score into the points each question adds", async () => {
  await fc.assert(
    fc.property(profile, profile, (user, peer) => {
      const { overall, dimensions } = score(user, peer);
      const points = dimensions.map((dimension) => contributionFor(dimension, dimensions));
      // Every part is rounded on its own, so the sum can be off by half a point per part.
      const sum = points.reduce((total, part) => total + part, 0);
      expect(Math.abs(sum - (overall ?? 0))).toBeLessThanOrEqual((dimensions.length + 1) / 2);
    })
  );
});

it("promises the score that agreeing would really give", async () => {
  await fc.assert(
    fc.property(profile, profile, (user, peer) => {
      const { overall, dimensions } = score(user, peer);
      fc.pre(overall !== null);
      const opportunity = findTopOpportunity(dimensions);
      const gain = (key: string) =>
        score({ ...user, [key]: peer[key as keyof CompatibilityProfile] }, peer).overall! - overall!;

      if (opportunity) {
        expect(opportunity.delta).toBeGreaterThanOrEqual(0.5);
        expect(Math.abs(gain(opportunity.dimension.name) - opportunity.delta)).toBeLessThanOrEqual(1);
      } else {
        for (const { name, peer_value } of dimensions) if (peer_value) expect(gain(name)).toBeLessThanOrEqual(1);
      }
    })
  );
});
