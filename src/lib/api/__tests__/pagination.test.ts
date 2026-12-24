import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { fetchAllPages, ListTruncatedError } from "../pagination";

const page = (items: number[], next: string | null) => ({
  items,
  next_cursor: next,
  has_more: next !== null,
  limit: 100,
  total: null
});

describe("fetchAllPages", () => {
  it("follows next_cursor until has_more is false", async () => {
    const request = vi.fn(async (cursor: string | undefined) => (cursor ? page([2], null) : page([1], "c2")));
    await expect(fetchAllPages(request)).resolves.toEqual([1, 2]);
    expect(request).toHaveBeenNthCalledWith(2, "c2");
  });

  it("throws ListTruncatedError with the rows read when maxPages runs out", async () => {
    let next = 0;
    const request = vi.fn(async () => page([1], `c${(next += 1)}`));
    const err = await fetchAllPages(request, 3).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ListTruncatedError);
    expect((err as ListTruncatedError<number>).items).toEqual([1, 1, 1]);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("returns every row of a finite list, and throws when a cursor comes back", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 20 }), fc.option(fc.nat({ max: 19 })), async (pages, loopTo) => {
        // The last page ends the list, or points back at an earlier cursor.
        const back = loopTo === null || loopTo >= pages ? null : `c${loopTo}`;
        const request = vi.fn(async (cursor: string | undefined) => {
          const index = cursor ? Number(cursor.slice(1)) : 0;
          return page([index], index + 1 < pages ? `c${index + 1}` : back);
        });
        const rows = Array.from({ length: pages }, (_, index) => index);
        if (back === null) {
          await expect(fetchAllPages(request)).resolves.toEqual(rows);
        } else {
          await expect(fetchAllPages(request)).rejects.toBeInstanceOf(ListTruncatedError);
          // c0 is new to the reader: the first page was asked for without a cursor.
          expect(request).toHaveBeenCalledTimes(back === "c0" ? pages + 1 : pages);
        }
      })
    );
  });
});
