import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isStepValid } from "@/features/hosting/pages/PostPage";
import { listingSchema } from "@/features/hosting/lib/listing-form";

it("accepts a basement flat", () => {
  expect(isStepValid(2, { floor_number: -1 })).toBe(true);
});

// The wizard and the edit form must agree, or a listing can be edited but not posted.
it.each(["bedrooms", "bathrooms", "floor_number", "total_floors", "windows_count", "ventilation_shafts"] as const)(
  "takes the same %s as the edit form",
  async (field) => {
    await fc.assert(
      fc.property(fc.oneof(fc.integer({ min: -10, max: 250 }), fc.constantFrom(0.5, 2.5, -5, 200, 201)), (value) => {
        expect(isStepValid(2, { [field]: value })).toBe(listingSchema.shape[field].safeParse(value).success);
      })
    );
  }
);

it("still needs a rent and a title of five letters on the first step", () => {
  const form = { title: "Sunny room", monthly_rent: 12000 };
  expect(isStepValid(0, form)).toBe(true);
  expect(isStepValid(0, { ...form, monthly_rent: undefined })).toBe(false);
  expect(isStepValid(0, { ...form, monthly_rent: 499 })).toBe(false);
  expect(isStepValid(0, { ...form, title: " Room " })).toBe(false);
});
