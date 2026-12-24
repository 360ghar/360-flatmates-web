import * as fc from "fast-check";
import { expect, it } from "vitest";
import { INDIAN_PHONE_RE, normalizePhone } from "../redirect";

const digits = (length: number) => fc.stringMatching(new RegExp(`^\\d{${length}}$`));

it("keeps a local number that itself starts with 91", () => {
  expect(normalizePhone("9123456789")).toBe("+919123456789");
});

it("gives the same number for every way of writing it", async () => {
  await fc.assert(
    fc.property(
      digits(10),
      fc.constantFrom("", "0", "91", "+91", "+91 ", "0091", "+91 0", "00910"),
      fc.constantFrom("", " ", "-"),
      (local, prefix, gap) => {
        const typed = `${prefix}${local.slice(0, 5)}${gap}${local.slice(5)}`;
        expect(normalizePhone(typed)).toBe(`+91${local}`);
      }
    )
  );
});

it("never turns a number of the wrong length into a valid one", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 0, max: 9 }).chain(digits), (short) => {
      expect(normalizePhone(short)).not.toMatch(INDIAN_PHONE_RE);
    })
  );
  expect(normalizePhone("98765432101")).not.toMatch(INDIAN_PHONE_RE);
});
