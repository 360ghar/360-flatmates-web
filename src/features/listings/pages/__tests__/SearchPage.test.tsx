import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsAdapter } from "nuqs/adapters/react-router/v7";
import { createBrowserRouter, RouterProvider } from "react-router";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

import { SearchPage } from "@/features/listings/pages/SearchPage";

const catalogs = { items: [{ key: "cities", payload: [{ id: 2, name: "Pune", is_active: true }] }] };

function open(entry: string) {
  // nuqs reads the address bar, so the router must use it too.
  window.history.replaceState(null, "", entry);
  const router = createBrowserRouter([{ path: "/search", element: <NuqsAdapter><SearchPage /></NuqsAdapter> }]);
  render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </HelmetProvider>
  );
}

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  request.mockReset().mockImplementation(async ({ path }: { path: string }) =>
    path === "/flatmates/catalogs" ? catalogs : { items: [], has_more: false, next_cursor: null, total: 0 }
  );
});
afterEach(() => vi.unstubAllGlobals());

it("lets the user clear a price that came with the link", async () => {
  open("/search?priceMax=10000");

  fireEvent.click(await screen.findByRole("button", { name: "Clear" }));

  await waitFor(() => expect(window.location.search).toBe(""));
});

it("clears the city when it is chosen again", async () => {
  open("/search?city=2");
  fireEvent.click(await screen.findByRole("button", { name: /filters/i }));

  fireEvent.click(await screen.findByRole("checkbox", { name: "Pune" }));

  await waitFor(() => expect(window.location.search).not.toContain("city"));
});
