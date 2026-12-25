// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import worker from "../../worker";
import openapi from "../../openapi/openapi.json";
import { routeInventory } from "@/app/route-inventory";
import { isActiveRoom } from "@/lib/seo/inventory";
import { buildStaticRoutes } from "../../scripts/lib/route-content";

const serve = (path: string) =>
  worker.fetch(
    new Request("https://example.org" + path, {
      headers: { Cookie: "private=abc", Authorization: "Bearer private" },
    }),
    {
      ASSETS: {
        fetch: async (request) =>
          new URL(request.url).pathname === "/app-shell"
            ? new Response('<title data-prerender>360 Flatmates</title><div id="root"></div>', {
                headers: { "X-Robots-Tag": "noindex" },
              })
            : new Response(null, { status: 404 }),
      },
    },
  );
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("serves private deep links and distinguishes unknown URLs", async () => {
  for (const path of ["/login", "/dashboard"]) {
    const response = await serve(path);
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
  }
  expect((await serve("/bogus")).status).toBe(404);
  expect((await serve("/login/?next=1")).headers.get("Location")).toBe("https://example.org/login?next=1");
});

// A route the worker does not know is a 404 on a reload, even though the app has the page (cf55ae9).
it("answers every sample route that the build writes no page for", async () => {
  const builtPages = new Set(buildStaticRoutes().map((page) => page.path));
  const needsApi = /^\/(?:discover|share)\/[^/]+$/;
  const unknown = [];
  for (const path of routeInventory) {
    if (builtPages.has(path) || needsApi.test(path) || path === "/not-found") continue;
    if ((await serve(path)).status !== 200) unknown.push(path);
  }
  expect(unknown).toEqual([]);
});

// Every combination: only a rental flatmate room that is free now is public.
it("counts one combination of type, purpose, status and availability as an active room", () => {
  const { PropertyType, PropertyPurpose, PropertyStatus } = openapi.components.schemas;
  const active = PropertyType.enum.flatMap((property_type) =>
    PropertyPurpose.enum.flatMap((purpose) =>
      PropertyStatus.enum.flatMap((status) =>
        [true, false].map((is_available) => ({ property_type, purpose, status, is_available }))
      )
    )
  ).filter(isActiveRoom);
  expect(active).toEqual([{ property_type: "flatmate", purpose: "rent", status: "available", is_available: true }]);
});

import { fetchDiscoverableListings } from "../../scripts/lib/listings";

const room = { id: 12, purpose: "rent", property_type: "flatmate", is_available: true, status: "available" };
it("uses the public rental subset for new and expired rooms", async () => {
  expect((await serve("/discover/")).status).toBe(308);
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [room] }))
    .mockResolvedValueOnce(Response.json({ items: [{ ...room, is_available: false }] }))
    .mockRejectedValueOnce(new Error("timeout"));
  vi.stubGlobal("fetch", api);
  const response = await serve("/discover/12?secret=abc");
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
  expect(api.mock.calls[0][0]).toContain("ids=12");
  expect(Object.fromEntries(new URL(api.mock.calls[0][0]).searchParams)).toMatchObject({
    property_type: "flatmate",
    purpose: "rent",
    status: "available",
  });
  expect(api.mock.calls[0][0]).not.toContain("secret");
  expect(api.mock.calls[0][1].headers).toBeUndefined();
  expect((await serve("/share/12")).status).toBe(404);
  expect((await serve("/discover/12")).status).toBe(503);
});

it("filters other inventory and keeps personal data out of the build", async () => {
  vi.stubEnv("CONTEXT", "production");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        items: [
          { ...room, phone: "private", updated_at: "2025-02-30", created_at: "2025-02-28" },
          { ...room, id: 2, purpose: "sale" },
          { ...room, id: 3, purpose: "short_stay" },
          { ...room, id: 4, property_type: "apartment" },
          { ...room, id: 5, is_available: false },
        ],
        limit: 100,
        total: null,
        next_cursor: null,
        has_more: false,
      }),
    ),
  );
  const result = await fetchDiscoverableListings();
  expect(result.ok).toBe(true);
  expect(result.listings).toHaveLength(1);
  expect(result.listings[0]).toMatchObject({ id: "12", lastmod: "2025-02-28" });
  expect(result.listings[0]).not.toHaveProperty("phone");
});

it("discards partial snapshots and accepts an empty catalog", async () => {
  vi.stubEnv("CONTEXT", "production");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ items: [room], limit: 100, total: null, has_more: true, next_cursor: "next" }),
      )
      .mockResolvedValueOnce(
        Response.json({
          items: [{ ...room, id: 13 }],
          limit: 100,
          total: null,
          has_more: true,
          next_cursor: "next",
        }),
      )
      .mockResolvedValueOnce(Response.json({ items: [room] }))
      .mockResolvedValueOnce(
        Response.json({ items: [], limit: 100, total: null, next_cursor: null, has_more: false }),
      ),
  );
  for (let i = 0; i < 2; i++) expect(await fetchDiscoverableListings()).toEqual({ ok: false, listings: [] });
  expect(await fetchDiscoverableListings()).toEqual({ ok: true, listings: [] });
});

it("previews only published API blog posts", async () => {
  const post = { active: true, status: "published", meta_title: "Rent <guide>", title: "Rent & bills", slug: "rent-bills" };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(post))
      .mockResolvedValueOnce(Response.json({ ...post, active: false }))
      .mockResolvedValueOnce(Response.json({ ...post, status: "draft" })),
  );
  const page = await serve("/blog/rent-bills");
  expect(page.status).toBe(200);
  expect(page.headers.has("X-Robots-Tag")).toBe(false);
  const html = await page.text();
  expect(html).toContain("<title data-prerender>Rent &lt;guide&gt; | 360 Flatmates</title>");
  expect(html).toContain("<h1>Rent &amp; bills</h1>");
  expect((await serve("/blog/inactive")).status).toBe(404);
  expect((await serve("/blog/draft")).status).toBe(404);
});
