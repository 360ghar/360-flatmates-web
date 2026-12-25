import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { visitDateToUtcIso } from "@/features/visits/lib/schedule";
import { dayKey, dayKeyFromValue } from "@/features/visits/lib/visit-filters";

const at = (local: string) => new Date(local);

describe("visitDateToUtcIso", () => {
  it("books noon on a future day", () => {
    expect(visitDateToUtcIso("2026-10-22", at("2026-10-21T09:00:00"))).toBe(
      new Date("2026-10-22T12:00:00").toISOString()
    );
  });

  it("books the next full hour today after midday", () => {
    expect(visitDateToUtcIso("2026-10-21", at("2026-10-21T15:20:00"))).toBe(
      new Date("2026-10-21T16:00:00").toISOString()
    );
  });

  it("refuses today when the next hour is tomorrow", () => {
    expect(visitDateToUtcIso("2026-10-21", at("2026-10-21T23:10:00"))).toBeNull();
  });

  it("refuses a past day and a malformed date", () => {
    expect(visitDateToUtcIso("2026-10-20", at("2026-10-21T09:00:00"))).toBeNull();
    expect(visitDateToUtcIso("2026-10-22T10:00", at("2026-10-21T09:00:00"))).toBeNull();
    expect(visitDateToUtcIso("2026-13-40", at("2026-10-21T09:00:00"))).toBeNull();
    // A day that does not exist must not roll over to the next month.
    expect(visitDateToUtcIso("2027-02-31", at("2026-10-21T09:00:00"))).toBeNull();
  });
});

// Every day of a leap year and a normal one, at any hour: a month end or a late evening must not book another day.
describe("visitDateToUtcIso over whole years", () => {
  it("books the chosen local day, in the future, or nothing", async () => {
    await fc.assert(
      fc.property(
        fc.date({ min: at("2027-01-01T00:00:00"), max: at("2028-12-31T23:59:59"), noInvalidDate: true }),
        fc.integer({ min: -3, max: 400 }),
        (now, days) => {
          const chosen = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12);
          const booked = visitDateToUtcIso(dayKey(chosen), now);
          if (days < 0) expect(booked).toBeNull();
          else if (days > 0) expect(booked).toBe(chosen.toISOString());
          else if (booked === null) expect(now.getHours()).toBe(23);
          if (booked === null) return;
          expect(new Date(booked).getTime()).toBeGreaterThan(now.getTime());
          expect(dayKeyFromValue(booked)).toBe(dayKey(chosen));
        }
      ),
      { numRuns: 500 }
    );
  });
});
