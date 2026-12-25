import { LIFESTYLE_DIMENSIONS, lifestyleOptions, type CompatibilityColor, type LifestyleDimensionKey } from "@/lib/data";
import type { CompatibilityDimension } from "@/lib/api/types";
import { formatLifestyleLabel, humanizeSnakeCase } from "@/lib/utils/format";

export const VERDICT: Record<CompatibilityColor, { label: string; tone: string }> = {
  green: { label: "Great match", tone: "text-pine" },
  amber: { label: "Workable match", tone: "text-ink-2" },
  red: { label: "Some gaps to talk about", tone: "text-clay" }
};

export function dimensionLabel(key: string): string {
  return LIFESTYLE_DIMENSIONS.find((d) => d.key === key)?.label ?? humanizeSnakeCase(key);
}

export function orderedScale(key: string): readonly { value: string; label: string }[] {
  return lifestyleOptions(key as LifestyleDimensionKey);
}

export function valueLabel(dimension: CompatibilityDimension, who: "user" | "peer"): string | null {
  const value = who === "user" ? dimension.user_value : dimension.peer_value;
  return value ? formatLifestyleLabel(dimension.name, value) : null;
}

/** The score is the weighted average of the questions both people answered. */
function isCompared(dimension: CompatibilityDimension): boolean {
  return Boolean(dimension.user_value && dimension.peer_value);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** The points this dimension adds to the overall score. A question that one of them left open adds none. */
export function contributionFor(dimension: CompatibilityDimension, dimensions: CompatibilityDimension[]): number {
  if (!isCompared(dimension)) return 0;
  const weight = sum(dimensions.filter(isCompared).map((d) => d.weight));
  return Math.round((dimension.weight * Math.round(dimension.score)) / weight);
}

export interface Opportunity {
  dimension: CompatibilityDimension;
  /** Estimated lift in overall percentage points if the user matched the peer. */
  delta: number;
}

/** The answer that would lift the score most if the user agreed with the peer. A lift that rounds to 0 is none. */
export function findTopOpportunity(dimensions: CompatibilityDimension[]): Opportunity | null {
  const compared = dimensions.filter(isCompared);
  const weight = sum(compared.map((d) => d.weight));
  const points = sum(compared.map((d) => d.weight * Math.round(d.score)));
  let best: Opportunity | null = null;
  for (const dim of dimensions) {
    if (!dim.peer_value || dim.user_value === dim.peer_value) continue;
    const agreed = isCompared(dim)
      ? (points + dim.weight * (100 - Math.round(dim.score))) / weight
      : (points + dim.weight * 100) / (weight + dim.weight);
    const delta = agreed - points / weight;
    if (delta >= 0.5 && (!best || delta > best.delta)) best = { dimension: dim, delta };
  }
  return best;
}

export function findIncompleteDimensions(dimensions: CompatibilityDimension[]): CompatibilityDimension[] {
  return dimensions.filter((d) => !d.user_value || !d.peer_value);
}
