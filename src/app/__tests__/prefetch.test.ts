import { QueryClient } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));

import { prefetchRouteQueries } from "@/app/prefetch";

beforeEach(() => request.mockReset().mockResolvedValue({ items: [], has_more: false }));

/** Keys that each page reads on mount. A prefetch of any other key is a request nobody uses. */
it.each([
  ["/home", [["bootstrap"], ["profile", "me"]]],
  ["/swipe", [["swipes", "deck", undefined]]],
  ["/likes", []],
  ["/manage", [["properties", "mine"]]],
  ["/profile", [["profile", "me"]]],
  ["/search", [["catalogs"]]],
  ["/explore", [["catalogs"]]],
  ["/chats", [["matches"]]],
  ["/notifications", []]
])("hovering %s loads only what the page reads", async (path, keys) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await prefetchRouteQueries(client, path);
  expect(client.getQueryCache().getAll().map((query) => query.queryKey)).toEqual(keys);
});
