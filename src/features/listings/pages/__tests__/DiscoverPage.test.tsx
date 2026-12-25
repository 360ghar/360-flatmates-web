import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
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

const locate = vi.fn();

/** Opens "Nearby" and returns the browser's answer to the location request, to give later. */
async function openNearby() {
  window.history.replaceState(null, "", "/discover?filter=Nearby");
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
  await waitFor(() => expect(locate).toHaveBeenCalled());
  return { router, answer: () => locate.mock.calls[0][0]({ coords: { latitude: 12.97, longitude: 77.59 } }) };
}

beforeEach(() => {
  locate.mockReset();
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
