import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { toPropertyCreate, toPropertyUpdate, type ListingDraftForm } from "../listing-payload";
import type { ListingFormData } from "../listing-form";

describe("toPropertyCreate", () => {
  it("leaves blank and NaN values out of the body", () => {
    const form = {
      title: "  Sunny room  ",
      monthly_rent: 12000,
      available_from: "",
      area_sqft: Number.NaN
    } as unknown as ListingDraftForm;
    const body = toPropertyCreate(form);
    expect(body).not.toBeNull();
    expect(body).not.toHaveProperty("available_from");
    expect(body).not.toHaveProperty("area_sqft");
    expect(body?.title).toBe("Sunny room");
    expect(body?.base_price).toBe(12000);
  });

  it("returns null for a whitespace-only title", () => {
    expect(toPropertyCreate({ title: "   ", monthly_rent: 1000 } as unknown as ListingDraftForm)).toBeNull();
  });
});

describe("toPropertyUpdate", () => {
  const values = { title: "   ", description: "  ", monthly_rent: 9000 } as unknown as ListingFormData;

  it("treats whitespace as cleared: null for an optional key, skipped for the title", () => {
    const body = toPropertyUpdate(values, { title: true, description: true });
    expect(body).toEqual({ description: null });
  });

  it("clears a NaN number and sends a trimmed string", () => {
    const body = toPropertyUpdate(
      { title: "  New  ", area_sqft: Number.NaN, monthly_rent: 9000 } as unknown as ListingFormData,
      { title: true, area_sqft: true, monthly_rent: true }
    );
    expect(body).toEqual({ title: "New", area_sqft: null, monthly_rent: 9000, base_price: 9000 });
  });
});

const text = fc.constantFrom("", "  ", " Sunny room ", "Pune", "Near the lake");
const money = fc.constantFrom(Number.NaN, 0, 500, 12000);
const values = fc.record(
  {
    title: text, description: text, city: text, locality: text, address: text, available_from: text, video_tour_url: text,
    monthly_rent: money, security_deposit: money, area_sqft: money, bedrooms: money
  },
  { requiredKeys: [] }
);
const keys = [
  "title", "description", "city", "locality", "address", "available_from", "video_tour_url",
  "monthly_rent", "security_deposit", "area_sqft", "bedrooms"
] as const;
const sentAs = (key: string) => (key === "address" ? "full_address" : key);
const isBlank = (value: unknown) => value === undefined || Number.isNaN(value) || (typeof value === "string" && value.trim() === "");

it("sends every changed key and no other, and never a value the backend refuses", async () => {
  await fc.assert(
    fc.property(
      values,
      fc.dictionary(fc.constantFrom(...keys), fc.boolean()),
      (form, dirty) => {
        const body = toPropertyUpdate(form as ListingFormData, dirty) as Record<string, unknown>;
        const changed = Object.keys(dirty).filter((key) => dirty[key]).map(sentAs);
        for (const [key, value] of Object.entries(body)) {
          expect(key === "base_price" ? changed.includes("monthly_rent") : changed.includes(key)).toBe(true);
          expect(value).not.toBeNaN();
          expect(value).not.toBe("");
        }
        for (const key of keys) {
          if (!dirty[key]) continue;
          const value = form[key];
          // A cleared title or rent is left out: the backend refuses null there.
          const cleared = key === "title" || key === "monthly_rent" ? undefined : null;
          expect(body[sentAs(key)]).toBe(isBlank(value) ? cleared : typeof value === "string" ? value.trim() : value);
        }
        expect(body.title).not.toBeNull();
        expect(body.monthly_rent).not.toBeNull();
        expect(body.base_price).toBe(body.monthly_rent);
      }
    )
  );
});

it("creates a rent listing with everything the person filled in, or nothing", async () => {
  await fc.assert(
    fc.property(values, fc.array(fc.webUrl()), (typed, photos) => {
      const form = { ...typed, image_urls: photos };
      const body = toPropertyCreate(form as ListingDraftForm) as Record<string, unknown> | null;
      if (!form.title?.trim() || form.monthly_rent === undefined || Number.isNaN(form.monthly_rent)) {
        expect(body).toBeNull();
        return;
      }
      expect(body).toMatchObject({ purpose: "rent", title: form.title.trim(), monthly_rent: form.monthly_rent, base_price: form.monthly_rent });
      expect(body).not.toHaveProperty("address");
      expect(body?.image_urls).toEqual(photos);
      for (const key of keys) {
        const value = form[key];
        if (isBlank(value)) continue;
        expect(body?.[sentAs(key)]).toBe(key === "title" || key === "address" ? String(value).trim() : value);
      }
      for (const value of Object.values(body!)) {
        expect(value).not.toBe("");
        expect(value).not.toBeNaN();
      }
    })
  );
});
