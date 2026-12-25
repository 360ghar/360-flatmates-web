import { expect, it } from "vitest";
import * as domain from "@/lib/data/domain";
import { AREA_MAX, FLOOR_MAX, MONEY_MAX } from "@/lib/api/property-fields";
import { listingSchema } from "@/features/hosting/lib/listing-form";
import openapi from "../../openapi/openapi.json";

type Field = { type?: string; minimum?: number; maximum?: number; maxLength?: number; anyOf?: Field[] };
const schemas = openapi.components.schemas as unknown as Record<string, { enum?: string[]; properties?: Record<string, Field> }>;

/** Each list the app keeps by hand, with the backend enum it copies. */
const COPIES = {
  FLATMATE_MODE_VALUES: "FlatmatesMode",
  PROFILE_STATUS_VALUES: "FlatmatesProfileStatus",
  MOVE_IN_FILTER_VALUES: "MoveInTimeline",
  SLEEP_SCHEDULE_VALUES: "SleepSchedule",
  CLEANLINESS_VALUES: "Cleanliness",
  FOOD_HABITS_VALUES: "FoodHabits",
  SMOKING_VALUES: "FlatmatesSmokingType",
  DRINKING_VALUES: "FlatmatesDrinkingType",
  GUESTS_POLICY_VALUES: "GuestsPolicy",
  WORK_STYLE_VALUES: "WorkStyle",
  GENDER_PREFERENCE_VALUES: "ListingGenderPreference",
  LISTING_SHARING_TYPE_VALUES: "ListingSharingType",
  KITCHEN_TYPE_VALUES: "KitchenType",
  VENTILATION_TYPE_VALUES: "VentilationType",
  FURNISHING_LEVEL_VALUES: "FurnishingLevel",
  SEARCH_SORT_VALUES: "SortBy",
  VISIT_CONTEXT_VALUES: "VisitContext",
  VISIT_STATUS_VALUES: "VisitStatus",
  LISTING_MODERATION_STATUS_VALUES: "ListingModerationStatus",
  REPORT_STATUS_VALUES: "UserReportStatus",
  REPORT_ACTION_VALUES: "ReportAction"
} as const;

it.each(Object.entries(COPIES))("%s holds the same values as %s", (copy, name) => {
  expect([...domain[copy as keyof typeof COPIES]].sort()).toEqual([...schemas[name].enum!].sort());
});

// The backend stores these as text, so the snapshot has no enum. The app shows a subset of these two.
it("lets people post only listing types the backend has", () => {
  expect(schemas.PropertyType.enum).toEqual(expect.arrayContaining([...domain.PROPERTY_TYPE_VALUES]));
  expect(schemas.PropertyPurpose.enum).toEqual(expect.arrayContaining([...domain.PROPERTY_PURPOSE_VALUES]));
});

it("offers one option for every value", () => {
  for (const [values, options] of [
    [domain.FLATMATE_MODE_VALUES, domain.FLATMATE_MODE_OPTIONS],
    [domain.MOVE_IN_TIMELINE_VALUES, domain.MOVE_IN_TIMELINE_OPTIONS],
    [domain.NON_NEGOTIABLE_VALUES, domain.NON_NEGOTIABLE_OPTIONS],
    [domain.LISTING_SHARING_TYPE_VALUES, domain.LISTING_SHARING_TYPE_OPTIONS],
    [domain.KITCHEN_TYPE_VALUES, domain.KITCHEN_TYPE_OPTIONS],
    [domain.VENTILATION_TYPE_VALUES, domain.VENTILATION_TYPE_OPTIONS],
    [domain.FURNISHING_LEVEL_VALUES, domain.FURNISHING_LEVEL_OPTIONS],
    [domain.SLEEP_SCHEDULE_VALUES, domain.lifestyleOptions("sleep_schedule")],
    [domain.CLEANLINESS_VALUES, domain.lifestyleOptions("cleanliness")],
    [domain.FOOD_HABITS_VALUES, domain.lifestyleOptions("food_habits")],
    [domain.SMOKING_VALUES, domain.lifestyleOptions("smoking")],
    [domain.DRINKING_VALUES, domain.lifestyleOptions("drinking")],
    [domain.GUESTS_POLICY_VALUES, domain.lifestyleOptions("guests_policy")],
    [domain.WORK_STYLE_VALUES, domain.lifestyleOptions("work_style")]
  ] as const) {
    expect(options.map((option) => option.value).sort()).toEqual([...values].sort());
  }
});

// Whatever the listing form accepts, POST and PUT /properties accept. The edges are where they can differ.
it.each(["PropertyCreate", "PropertyUpdate"])("keeps every number of the listing form inside %s", (name) => {
  const numbers = Object.keys(listingSchema.shape).flatMap((key) => {
    const field = schemas[name].properties![key];
    const rule = field?.anyOf?.find((option) => option.type !== "null") ?? field;
    return rule && (rule.type === "number" || rule.type === "integer") ? [[key, rule] as const] : [];
  });
  expect(numbers.map(([key]) => key)).toEqual(expect.arrayContaining(["monthly_rent", "area_sqft", "floor_number"]));

  for (const [key, rule] of numbers) {
    const accepts = (value: number) =>
      listingSchema.shape[key as keyof typeof listingSchema.shape].safeParse(value).success;
    expect(accepts(rule.minimum! - 1), `${key} below the minimum`).toBe(false);
    expect(accepts(rule.maximum! + 1), `${key} above the maximum`).toBe(false);
    if (rule.type === "integer") expect(accepts(rule.maximum! - 0.5), `${key} with a fraction`).toBe(false);
  }
});

it("uses the largest numbers the backend takes", () => {
  const rule = (key: string) => schemas.PropertyCreate.properties![key].anyOf!.find((option) => option.type !== "null")!;
  expect([MONEY_MAX, AREA_MAX, FLOOR_MAX]).toEqual(
    ["monthly_rent", "area_sqft", "floor_number"].map((key) => rule(key).maximum)
  );
});
