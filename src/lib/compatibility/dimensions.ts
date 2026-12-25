import {
  CLEANLINESS_VALUES,
  DRINKING_VALUES,
  GUESTS_POLICY_VALUES,
  SLEEP_SCHEDULE_VALUES,
  SMOKING_VALUES
} from "@/lib/data";
import type {
  Cleanliness,
  DrinkingType,
  FoodHabits,
  GuestsPolicy,
  SleepSchedule,
  SmokingType,
  WorkStyle
} from "@/lib/data";
import type { DimensionScorer } from "./types";

export const COMPATIBILITY_MATCH_THRESHOLD = 60;

function scoreOrdered<TValue extends string>(
  values: readonly TValue[],
  exactScore: number,
  adjacentScore: number,
  distantScore: number
): DimensionScorer<TValue> {
  return (userValue, peerValue) => {
    if (!userValue || !peerValue) {
      return 0;
    }

    const distance = Math.abs(values.indexOf(userValue) - values.indexOf(peerValue));

    if (distance === 0) {
      return exactScore;
    }

    if (distance === 1) {
      return adjacentScore;
    }

    return distantScore;
  };
}

export const scoreSleepSchedule: DimensionScorer<SleepSchedule> = scoreOrdered(
  SLEEP_SCHEDULE_VALUES,
  100,
  50,
  0
);

export const scoreCleanliness: DimensionScorer<Cleanliness> = scoreOrdered(
  CLEANLINESS_VALUES,
  100,
  50,
  0
);

export const scoreGuestsPolicy: DimensionScorer<GuestsPolicy> = scoreOrdered(
  GUESTS_POLICY_VALUES,
  100,
  60,
  20
);

export const scoreFoodHabits: DimensionScorer<FoodHabits> = (
  userValue,
  peerValue
) => {
  if (!userValue || !peerValue) {
    return 0;
  }

  if (userValue === peerValue) {
    return 100;
  }

  if (userValue === "no_preference" || peerValue === "no_preference") {
    return 70;
  }

  // Strict diets: vegetarian and vegan are compatible with each other
  const strict = new Set(["vegetarian", "vegan"]);
  if (strict.has(userValue) && strict.has(peerValue)) {
    return 100;
  }
  // One strict, other not
  if (strict.has(userValue) || strict.has(peerValue)) {
    return 0;
  }

  // Both non-strict (non_vegetarian, eggetarian)
  return 80;
};

/** Same spectrum for smoking: never vs occasionally scores higher than
 *  never vs regularly, and exact matches are perfect. Values match the
 *  backend `_score_lifestyle_level` (100/70/40). */
export const scoreSmoking: DimensionScorer<SmokingType> = scoreOrdered(
  SMOKING_VALUES,
  100,
  70,
  40
);

/** Same spectrum for drinking: never vs occasionally scores higher than
 *  never vs regularly, and exact matches are perfect. */
export const scoreDrinking: DimensionScorer<DrinkingType> = scoreOrdered(
  DRINKING_VALUES,
  100,
  70,
  40
);

export const scoreWorkStyle: DimensionScorer<WorkStyle> = (
  userValue,
  peerValue
) => {
  if (!userValue || !peerValue) {
    return 0;
  }

  if (userValue === peerValue) {
    return 100;
  }

  return 70;
};

