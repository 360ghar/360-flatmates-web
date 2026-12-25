// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { compile } from "tailwindcss";
import { expect, it } from "vitest";

const SRC = resolve(__dirname, "../..");

// 2e5977a: `text-body-sm` was used 18 times and defined nowhere, so the text had no size. The build does not notice.
it("defines every text, colour, corner and shadow class that a component uses", async () => {
  const used = new Set<string>();
  for (const file of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".tsx") || file.includes("__tests__") || file.includes(".test.")) continue;
    for (const [, text] of readFileSync(join(SRC, file), "utf8").matchAll(/["'`]([^"'`]*)["'`]/g)) {
      for (const [name] of text.matchAll(/(?<=^|\s|:)(?:text|bg|rounded|shadow)-[a-z][a-z0-9-]*(?=$|\s|\/)/g)) used.add(name);
    }
  }
  const css = readFileSync(join(SRC, "styles/globals.css"), "utf8");
  const tailwind = resolve(SRC, "../node_modules/tailwindcss/index.css");
  const { build } = await compile(css, {
    loadStylesheet: async (_id, base) => ({ path: tailwind, base, content: readFileSync(tailwind, "utf8") })
  });
  const rules = build([...used]);
  const missing = [...used].filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(rules));

  expect(used.size).toBeGreaterThan(50);
  expect(missing).toEqual([]);
});
