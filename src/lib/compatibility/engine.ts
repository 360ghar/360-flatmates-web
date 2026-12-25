import { LIFESTYLE_DIMENSIONS } from "@/lib/data";
import type { LifestyleDimensionKey } from "@/lib/data";
import {
  COMPATIBILITY_MATCH_THRESHOLD,
  scoreCleanliness,
  scoreDrinking,
  scoreFoodHabits,
  scoreGuestsPolicy,
  scoreSleepSchedule,
  scoreSmoking,
  scoreWorkStyle
} from "./dimensions";
import type {
  CompatibilityDimensionResult,
  CompatibilityProfile,
  CompatibilityResult
} from "./types";

export function getCompatibilityColor(score: number): CompatibilityResult["color"] {
  if (score >= 70) {
    return "green";
  }

  if (score >= 40) {
    return "amber";
  }

  return "red";
}

/** Python's round(): a tie goes to the even number, so 82.5 is 82. */
function roundHalfToEven(value: number): number {
  const rounded = Math.round(value);
  return rounded - value === 0.5 && rounded % 2 !== 0 ? rounded - 1 : rounded;
}

function scoreDimension(
  key: LifestyleDimensionKey,
  user: CompatibilityProfile,
  peer: CompatibilityProfile
): number {
  switch (key) {
    case "sleep_schedule":
      return scoreSleepSchedule(user.sleep_schedule, peer.sleep_schedule);
    case "cleanliness":
      return scoreCleanliness(user.cleanliness, peer.cleanliness);
    case "food_habits":
      return scoreFoodHabits(user.food_habits, peer.food_habits);
    case "smoking":
      return scoreSmoking(user.smoking, peer.smoking);
    case "drinking":
      return scoreDrinking(user.drinking, peer.drinking);
    case "guests_policy":
      return scoreGuestsPolicy(user.guests_policy, peer.guests_policy);
    case "work_style":
      return scoreWorkStyle(user.work_style, peer.work_style);
  }
}

/**
 * The same result as `calculate_compatibility` in the backend
 * (app/services/flatmates/compatibility.py). The golden contract test compares them.
 * The score is the weighted average of the questions both people answered.
 */
export function calculateCompatibility(
  user: CompatibilityProfile,
  peer: CompatibilityProfile
): CompatibilityResult {
  let weightedScore = 0;
  let comparedWeight = 0;

  const dimensions = LIFESTYLE_DIMENSIONS.map((definition) => {
    const key = definition.key;
    const userValue = user[key];
    const peerValue = peer[key];
    const score = scoreDimension(key, user, peer);

    if (userValue && peerValue) {
      weightedScore += score * definition.weight;
      comparedWeight += definition.weight;
    }

    return {
      name: key,
      label: definition.label,
      weight: definition.weight,
      user_value: userValue,
      peer_value: peerValue,
      score,
      match: score >= COMPATIBILITY_MATCH_THRESHOLD
    } satisfies CompatibilityDimensionResult;
  });

  const overall = comparedWeight > 0 ? roundHalfToEven(weightedScore / comparedWeight) : null;

  return {
    user_id: user.id,
    peer_id: peer.id,
    overall_percentage: overall,
    color: overall === null ? "red" : getCompatibilityColor(overall),
    dimensions
  };
}
