import { beforeEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";

const { request, bootstrap, mapLoaded } = vi.hoisted(() => ({
  request: vi.fn(),
  bootstrap: { data: undefined as object | undefined, isLoading: true },
  mapLoaded: vi.fn()
}));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/queries/useBootstrap", () => ({ useBootstrap: () => bootstrap }));
vi.mock("@/features/explore/components/MapView", () => {
  mapLoaded();
  return { MapView: () => <p>map</p> };
});

import { DEFAULT_CENTER, mapStore } from "@/features/explore/store";
import { ExplorePage } from "@/features/explore/pages/ExplorePage";
import { getCityCenter } from "@/lib/data";

function page(client: QueryClient) {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ExplorePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  mapStore.setState(mapStore.getInitialState());
  Object.assign(bootstrap, { data: undefined, isLoading: true });
  request.mockReset().mockImplementation(({ path }: { path: string }) =>
    path === "/properties" ? Promise.resolve({ items: [], has_more: false, next_cursor: null, total: 0 }) : new Promise(() => {})
  );
});

const bengaluru = getCityCenter("Bangalore");

// First in the file: the module of the map is loaded once.
it("downloads the map while the rooms are still loading", async () => {
  request.mockImplementation(() => new Promise(() => {}));
  Object.assign(bootstrap, { data: { profile: { id: 1 } }, isLoading: false });
  render(page(new QueryClient()));

  await waitFor(() => expect(mapLoaded).toHaveBeenCalledOnce());
  expect(screen.queryByText("map")).not.toBeInTheDocument();
});

it.each([
  ["has a city", { profile: { id: 1, city: "Bangalore" } }, bengaluru],
  ["has no city", { profile: { id: 1 } }, DEFAULT_CENTER],
  ["failed to load", undefined, DEFAULT_CENTER]
])("asks for rooms once, around the right centre, when the profile %s", async (_case, data, center) => {
  const client = new QueryClient();
  const { rerender } = render(page(client));
  const rooms = () => request.mock.calls.map(([call]) => call).filter(({ path }) => path === "/properties");
  await act(async () => {});
  expect(rooms()).toHaveLength(0);

  Object.assign(bootstrap, { data, isLoading: false });
  rerender(page(client));

  expect(await screen.findByText("map")).toBeInTheDocument();
  expect(rooms().map(({ query }) => [query.lat, query.lng])).toEqual([[center.lat, center.lng]]);
});
