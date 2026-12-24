import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NuqsAdapter } from "nuqs/adapters/react-router/v7";
import { createBrowserRouter, RouterProvider } from "react-router";
import { HelmetProvider } from "react-helmet-async";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

import { DiscoverPage } from "@/features/listings/pages/DiscoverPage";
import { SemanticSearchPage } from "@/features/listings/pages/SemanticSearchPage";

const room = (id: number) => ({
  id, title: `Room number ${id}`, property_type: "flatmate", purpose: "rent", status: "available",
  is_available: true, monthly_rent: 9000, city: "Pune", locality: "Baner"
});

beforeEach(() => {
  request.mockReset().mockImplementation(async ({ path, query }: { path: string; query?: { cursor?: string } }) => {
    if (path !== "/properties") return { items: [] };
    return query?.cursor
      ? { items: [room(2)], has_more: false, next_cursor: null, limit: 20 }
      : { items: [room(1)], has_more: true, next_cursor: "page-2", limit: 20, total: 2 };
  });
});

it.each([
  ["/discover", DiscoverPage],
  ["/search/semantic", SemanticSearchPage]
])("%s shows every room it counts", async (path, Page) => {
  // nuqs reads the address bar, so the router must use it too.
  window.history.replaceState(null, "", path);
  const router = createBrowserRouter([{ path, element: <NuqsAdapter><Page /></NuqsAdapter> }]);
  render(
    <HelmetProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </HelmetProvider>
  );
  expect((await screen.findAllByText("Room number 1")).length).toBeGreaterThan(0);
  expect(screen.getByText("2 rooms")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Load more rooms" }));

  expect((await screen.findAllByText("Room number 2")).length).toBeGreaterThan(0);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Load more rooms" })).not.toBeInTheDocument());
});
