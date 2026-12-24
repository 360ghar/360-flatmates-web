// Explicitly opt into URL notifications after verifying the live deployment.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const host = "flatmates.360ghar.com";
const origin = "https://" + host;
const [mode, ...paths] = process.argv.slice(2);
const key = process.env.INDEXNOW_KEY;
if (key)
  assert(/^[a-zA-Z0-9-]{8,128}$/.test(key), "Invalid INDEXNOW_KEY format");
if (mode === "--prepare") {
  if (key) writeFileSync("dist/" + key + ".txt", key);
} else {
  assert(
    !mode || ["--submit", "--dry-run"].includes(mode),
    "Use --dry-run or --submit",
  );
  const sitemap = readFileSync("dist/sitemap.xml", "utf8");
  const xml = new JSDOM(sitemap, { contentType: "text/xml" });
  const allowed = new Set(
    [...xml.window.document.querySelectorAll("url > loc")].map(
      (node) => node.textContent,
    ),
  );
  xml.window.close();
  const urlList = [...new Set(paths.map((path) => new URL(path, origin).href))];
  for (const url of urlList) {
    assert(
      new URL(url).origin === origin &&
        (allowed.has(url) ||
          new RegExp("^/discover/[1-9][0-9]*$").test(url.slice(origin.length))),
      "Not a public URL on this host",
    );
  }
  if (mode !== "--submit") {
    console.log(
      "Dry run. No network calls.",
      urlList.length ? urlList : [...allowed],
    );
  } else {
    assert(
      key && urlList.length,
      "Supply INDEXNOW_KEY and explicit changed paths",
    );
    async function get(path) {
      const response = await fetch(origin + path, {
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, 200, "Check deployment");
      return response.text();
    }
    assert((await get("/" + key + ".txt")).trim() === key, "Live key mismatch");
    assert(
      (await get("/sitemap.xml")).trim() === sitemap.trim(),
      "Live sitemap differs from this build",
    );
    for (const url of urlList) {
      const result = await fetch(url, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
      assert(
        allowed.has(url)
          ? result.status === 200
          : [404, 410].includes(result.status),
        "Unexpected live status " + url,
      );
    }
    for (let start = 0; start < urlList.length; start += 10000) {
      const response = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host,
          key,
          urlList: urlList.slice(start, start + 10000),
        }),
        signal: AbortSignal.timeout(15000),
      });
      assert(
        [200, 202].includes(response.status),
        "IndexNow returned " + response.status,
      );
      console.log("IndexNow response", response.status);
    }
  }
}
