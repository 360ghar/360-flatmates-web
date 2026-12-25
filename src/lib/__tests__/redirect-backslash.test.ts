import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { resolveRedirect } from "../redirect";

// W29 regression: protocol-relative forms never pass as in-app paths.
describe("resolveRedirect", () => {
  it("rejects protocol-relative targets", () => {
    expect(resolveRedirect("//evil.com")).toBe("/home");
    expect(resolveRedirect("/\\evil.com")).toBe("/home");
    expect(resolveRedirect("https://evil.com")).toBe("/home");
  });
  it("keeps same-origin paths", () => {
    expect(resolveRedirect("/chats/4?x=1")).toBe("/chats/4?x=1");
  });
  // A browser drops tabs and line breaks from a URL, so "/\t/evil.com" opens evil.com.
  it("never leaves the site, whatever the text", async () => {
    const piece = fc.constantFrom("/", "\\", "\t", "\n", "\r", " ", "\0", ".", ":", "@", "?", "#", "%2f", "https:", "evil.com", "home");
    await fc.assert(
      fc.property(fc.oneof(fc.array(piece, { maxLength: 8 }).map((pieces) => pieces.join("")), fc.string()), (raw) => {
        const target = resolveRedirect(raw);
        expect(target).toMatch(/^\//);
        expect(new URL(target, "https://flatmates.example").origin).toBe("https://flatmates.example");
      }),
      { numRuns: 1000 }
    );
  });
});
