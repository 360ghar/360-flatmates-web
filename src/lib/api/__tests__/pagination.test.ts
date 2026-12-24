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

  it("returns ordered prefixes and rejects every back edge without replaying a cursor", async () => {
    for (let n = 1; n <= 8; n++) {
      const prefix = Array.from({ length: n }, (_, i) => `opaque-${i}+/=`);
      const rows = Array.from({ length: n + 1 }, (_, i) => i);
      for (const tail of [null, ...prefix]) {
        const trace: (string | undefined)[] = [];
        const result = fetchAllPages(async (cursor) => {
          trace.push(cursor);
          const index = trace.length - 1;
          return page([index], prefix[index] ?? tail);
        });
        if (tail === null) await expect(result).resolves.toEqual(rows);
        else await expect(result).rejects.toMatchObject({ name: "ListTruncatedError", items: rows });
        expect(trace).toEqual([undefined, ...prefix]);
      }
    }
  });

  it.each([null, "", "  ", 42])("rejects has_more with unusable cursor %j", async (next_cursor) => {
    const request = vi.fn().mockResolvedValue({ ...page([1], null), has_more: true, next_cursor });
    await expect(fetchAllPages(request)).rejects.toBeInstanceOf(ListTruncatedError);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("requires an explicit end and propagates a failed request without returning partial data", async () => {
    const malformed = vi.fn().mockResolvedValue({ ...page([1], null), has_more: undefined });
    await expect(fetchAllPages(malformed)).rejects.toBeInstanceOf(ListTruncatedError);
    const error = new Error("offline");
    const request = vi.fn().mockResolvedValueOnce(page([1], "next")).mockRejectedValueOnce(error);
    await expect(fetchAllPages(request)).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("throws ListTruncatedError with the rows read when maxPages runs out", async () => {
    let sequence = 0;
    const request = vi.fn(async () => page([1], String(++sequence)));
    const err = await fetchAllPages(request, 3).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ListTruncatedError);
    expect((err as ListTruncatedError<number>).items).toEqual([1, 1, 1]);
    expect(request).toHaveBeenCalledTimes(3);
  });
});
