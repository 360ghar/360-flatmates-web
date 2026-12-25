import type {
  Cleanliness,
  DrinkingType,
  FoodHabits,
  GuestsPolicy,
  LifestyleDimensionKey,
  SleepSchedule,
  SmokingType,
  WorkStyle
} from "@/lib/data";
import type { CompatibilityColor } from "@/lib/data";

export interface CompatibilityProfile {
  id?: number;
  sleep_schedule?: SleepSchedule;
  cleanliness?: Cleanliness;
  food_habits?: FoodHabits;
  smoking?: SmokingType;
  drinking?: DrinkingType;
  guests_policy?: GuestsPolicy;
  work_style?: WorkStyle;
}

export interface CompatibilityDimensionResult {
  name: LifestyleDimensionKey;
  label: string;
  weight: number;
  user_value?: string;
  peer_value?: string;
  score: number;
  match: boolean;
}

export interface CompatibilityResult {
  user_id?: number;
  peer_id?: number;
  /** Null when the two people answered no question in common. */
  overall_percentage: number | null;
  color: CompatibilityColor;
  dimensions: CompatibilityDimensionResult[];
}

export type DimensionScorer<TValue extends string> = (
  userValue: TValue | undefined,
  peerValue: TValue | undefined
) => number;

