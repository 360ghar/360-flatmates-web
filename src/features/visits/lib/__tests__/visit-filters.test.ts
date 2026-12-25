import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Visit } from "@/lib/api/types";
import { VISIT_STATUS_VALUES } from "@/lib/data";
import { dayKey, filterVisitsByTab, groupVisitsByDay } from "../visit-filters";

const visit = (id: number, status: Visit["status"], scheduled_date: string) => ({ id, status, scheduled_date }) as Visit;
const visits = [
  visit(1, "confirmed", "2026-09-30T11:00:00"),
  visit(2, "requested", "2026-09-01T11:00:00"),
  visit(3, "completed", "2026-10-02T11:00:00"),
  visit(4, "cancelled", "2026-09-30T15:00:00")
];

describe("visit filters", () => {
  it("splits visits into upcoming, past and cancelled", () => {
    const ids = (tab: Parameters<typeof filterVisitsByTab>[1]) => filterVisitsByTab(visits, tab, "2026-09-25").map((v) => v.id);
    expect(ids("upcoming")).toEqual([1]);
    expect(ids("past")).toEqual([2, 3]);
    expect(ids("cancelled")).toEqual([4]);
  });

  it("groups visits by local day", () => {
    expect(groupVisitsByDay(visits).get("2026-09-30")?.map((v) => v.id)).toEqual([1, 4]);
  });
});

it("shows every visit under exactly one tab", async () => {
  const day = fc.date({ min: new Date("2026-01-01"), max: new Date("2028-12-31"), noInvalidDate: true });
  await fc.assert(
    fc.property(
      fc.constantFrom(...VISIT_STATUS_VALUES),
      fc.oneof(day.map((date) => date.toISOString()), fc.constantFrom("", "soon")),
      day.map(dayKey),
      (status, date, today) => {
        const one = visit(1, status, date);
        const tabs = (["upcoming", "past", "cancelled"] as const).filter((tab) => filterVisitsByTab([one], tab, today).length > 0);
        expect(tabs).toHaveLength(1);
      }
    )
  );
});
