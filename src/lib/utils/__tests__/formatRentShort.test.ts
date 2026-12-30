import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatRentShort } from "../format";

describe("formatRentShort", () => {
  it("does not round a rent up into the next unit", () => {
    expect(formatRentShort(99_999)).toBe("₹99.9k");
    expect(formatRentShort(199_999)).toBe("₹1.9L");
    expect(formatRentShort(22_000)).toBe("₹22k");
    expect(formatRentShort(150_000)).toBe("₹1.5L");
    expect(formatRentShort(999)).toBe("₹999");
  });

  it("is at most one tenth of a unit below the rent, and never above it", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 99_99_999 }), (rent) => {
        const [, digits, unit] = /^₹(\d+(?:\.[1-9])?)([kL]?)$/.exec(formatRentShort(rent))!;
        const size = unit === "L" ? 100_000 : unit === "k" ? 1_000 : 1;
        const shown = Math.round(Number(digits) * size);
        expect(shown).toBeLessThanOrEqual(rent);
        expect(rent - shown).toBeLessThan(Math.max(size / 10, 1));
        expect(Number(digits)).toBeLessThan(unit === "L" ? 100 : unit === "k" ? 100 : 1000);
      })
    );
  });
});
