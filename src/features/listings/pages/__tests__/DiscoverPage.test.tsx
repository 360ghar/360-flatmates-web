import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsAdapter } from "nuqs/adapters/react-router/v7";
import { createBrowserRouter, RouterProvider } from "react-router";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request: async () => ({ items: [], has_more: false, next_cursor: null, total: 0 }) }
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

import { DiscoverPage } from "@/features/listings/pages/DiscoverPage";
import { uiStore } from "@/lib/stores/ui-store";

const locate = vi.fn();

function open(address: string) {
  window.history.replaceState(null, "", address);
  const router = createBrowserRouter([
    { path: "/discover", element: <NuqsAdapter><DiscoverPage /></NuqsAdapter> },
    { path: "/listing/5", element: <p>a listing</p> }
  ]);
  render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </HelmetProvider>
  );
  return router;
}

/** Opens "Nearby" and returns the browser's answer to the location request, to give later. */
async function openNearby() {
  const router = open("/discover?filter=Nearby");
  await waitFor(() => expect(locate).toHaveBeenCalled());
  return { router, answer: () => locate.mock.calls[0][0]({ coords: { latitude: 12.97, longitude: 77.59 } }) };
}

beforeEach(() => {
  locate.mockReset();
  uiStore.setState({ toasts: [] });
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: locate } });
});
afterEach(() => vi.unstubAllGlobals());

it("searches around the person once the browser gives a position", async () => {
  const { answer } = await openNearby();
  await act(async () => answer());
  await waitFor(() => expect(window.location.search).toContain("12.97"));
});

it("does not write a late position into the address of the next page", async () => {
  const { router, answer } = await openNearby();
  await act(() => router.navigate("/listing/5"));
  await screen.findByText("a listing");
  await act(async () => answer());
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(window.location.pathname + window.location.search).toBe("/listing/5");
});

// Every way to get no position, from every way to ask for one.
const NO_POSITION: Array<[string, () => void]> = [
  ["refused", () => locate.mockImplementation((_ok, fail) => fail({ code: 1 }))],
  ["unavailable", () => locate.mockImplementation((_ok, fail) => fail({ code: 2 }))],
  ["timed out", () => locate.mockImplementation((_ok, fail) => fail({ code: 3 }))],
  ["not supported", () => Reflect.deleteProperty(navigator, "geolocation")]
];
const START: Array<[string, string, boolean, string[]]> = [
  ["the first visit", "/discover", false, []],
  ["a link to Nearby", "/discover?filter=Nearby", false, []],
  ["the chip, with no filter on", "/discover?filter=", true, []],
  ["the chip, with another filter on", "/discover?filter=2BHK", true, ["2BHK"]]
];

it.each(NO_POSITION.flatMap(([answer, set]) => START.map(([start, address, click, kept]) => ({ answer, set, start, address, click, kept }))))(
  "switches Nearby off and says so: position $answer, asked by $start",
  async ({ set, address, click, kept }) => {
    set();
    open(address);
    if (click) fireEvent.click(await screen.findByRole("checkbox", { name: "Nearby" }));
    await waitFor(() => expect(uiStore.getState().toasts).toHaveLength(1));
    expect(uiStore.getState().toasts[0].title).toBe("Could not get your location");
    await waitFor(() => expect(screen.queryAllByRole("checkbox", { checked: true }).map((chip) => chip.textContent)).toEqual(kept));
    // The address says the same, so a reload does not switch the chip on again.
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("filter")).toBe(kept[0] ?? ""));
  }
);
