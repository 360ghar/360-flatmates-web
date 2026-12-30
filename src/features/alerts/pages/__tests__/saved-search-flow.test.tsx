import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NuqsAdapter } from "nuqs/adapters/react-router/v7";
import { createBrowserRouter, RouterProvider, Outlet } from "react-router";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { request, auth } = vi.hoisted(() => ({
  request: vi.fn(),
  auth: { user: null as { id: string } | null, loading: false }
}));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));

import { AlertsPage } from "@/features/alerts/pages/AlertsPage";
import { SavedSearchesPage } from "@/features/alerts/pages/SavedSearchesPage";
import { SearchPage } from "@/features/listings/pages/SearchPage";
import { SemanticSearchPage } from "@/features/listings/pages/SemanticSearchPage";
import { SAVED_SEARCHES_KEY, SEARCH_ALERTS_KEY } from "@/lib/storage/saved-searches";
import { uiStore } from "@/lib/stores/ui-store";

const catalogs = { items: [{ key: "cities", payload: [{ id: 1, name: "Gurugram", is_active: true }, { id: 2, name: "Pune", is_active: true }] }] };

function open(entry: string) {
  // nuqs reads the address bar, so the router must use it too.
  window.history.replaceState(null, "", entry);
  const router = createBrowserRouter(
    [
      {
        element: <NuqsAdapter><Outlet /></NuqsAdapter>,
        children: [
          { path: "/search", element: <SearchPage /> },
          { path: "/search/semantic", element: <SemanticSearchPage /> },
          { path: "/saved-searches", element: <SavedSearchesPage /> },
          { path: "/alerts", element: <AlertsPage /> }
        ]
      }
    ]
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <HelmetProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </HelmetProvider>
  );
  return router;
}

const lastSearchQuery = () => request.mock.calls.map(([call]) => call).filter((call) => call.path === "/properties").at(-1)?.query;

beforeEach(() => {
  auth.user = { id: "user-1" };
  window.localStorage.clear();
  uiStore.setState({ toasts: [] });
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  request.mockReset().mockImplementation(async ({ path }: { path: string }) =>
    path === "/flatmates/catalogs" ? catalogs : { items: [], has_more: false, next_cursor: null, total: 0 }
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("saves a search and runs it again with city, bedrooms and price", async () => {
  const router = open("/search?q=balcony&city=2&bedrooms=2&priceMax=20000");
  const save = await screen.findByRole("button", { name: "Save this search" });
  await waitFor(() => expect(save).toBeEnabled());
  await waitFor(() => expect(lastSearchQuery()).toMatchObject({ city: "Pune" }));
  const query = lastSearchQuery();
  fireEvent.click(save);
  await waitFor(() => expect(uiStore.getState().toasts).toEqual([expect.objectContaining({ title: "Search saved" })]));

  fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
  request.mockClear();
  fireEvent.click(await screen.findByRole("button", { name: /^run search/i }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/search"));
  expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({
    q: "balcony", city: "2", bedrooms: "2", priceMax: "20000"
  });
  await waitFor(() => expect(screen.getByLabelText(/filter by city/i)).toHaveValue("2"));
  expect(query).toMatchObject({ q: "balcony", city: "Pune", bedrooms_min: 2, bedrooms_max: 2, price_max: 20000 });
});

it("saves a described search and fills it in again", async () => {
  const router = open("/search/semantic?q=quiet+room&amenities=WiFi");
  fireEvent.click(await screen.findByRole("button", { name: "Save this search" }));
  await waitFor(() => expect(uiStore.getState().toasts).toHaveLength(1));

  await router.navigate("/saved-searches");
  fireEvent.click(await screen.findByRole("button", { name: /^run search/i }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/search/semantic"));
  await waitFor(() =>
    expect(lastSearchQuery()).toMatchObject({ q: "quiet room", semantic_search: true, amenities: ["WiFi"] })
  );
});

it.each(["/search?q=balcony", "/search/semantic?q=quiet+room"])("does not offer a visitor to save %s", async (path) => {
  auth.user = null;
  open(path);
  await waitFor(() => expect(lastSearchQuery()).toBeDefined());
  expect(await screen.findByText(/0 rooms/i)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Save this search" })).not.toBeInTheDocument();
});

it("does not claim a save the browser refused", async () => {
  open("/search?q=balcony");
  const save = await screen.findByRole("button", { name: "Save this search" });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation((key) => {
    if (key === SAVED_SEARCHES_KEY) throw new DOMException("full", "QuotaExceededError");
  });
  fireEvent.click(save);
  await waitFor(() => expect(uiStore.getState().toasts).toEqual([expect.objectContaining({ type: "error" })]));
});

it("says when a saved city cannot be applied", async () => {
  window.localStorage.setItem(
    SAVED_SEARCHES_KEY,
    JSON.stringify([{ id: 1, user_id: 0, name: "Old", filters: { city: "Atlantis" }, alert_enabled: false }])
  );
  open("/saved-searches");
  fireEvent.click(await screen.findByRole("button", { name: /^run search/i }));
  await waitFor(() => expect(uiStore.getState().toasts).toEqual([expect.objectContaining({ title: expect.stringContaining("Atlantis") })]));
});

it("says that alerts stay in this browser and offers no delivery it cannot make", async () => {
  open("/alerts");
  expect((await screen.findAllByText(/in this browser only/i)).length).toBeGreaterThan(0);
  expect(document.body).not.toHaveTextContent(/get told|get notified/i);

  fireEvent.click(screen.getByRole("button", { name: "New alert" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText(/in this browser only/i)).toBeInTheDocument();
  expect(dialog.queryByText(/push|email|daily/i)).not.toBeInTheDocument();
});

const fullFilters = {
  q: "balcony", city: "Pune", price_min: 8000, price_max: 20000, bedrooms_min: 2, bedrooms_max: 2,
  amenities: ["WiFi", "Parking"], furnishing: ["semi_furnished"]
};
const storedAlerts = () => JSON.parse(window.localStorage.getItem(SEARCH_ALERTS_KEY) ?? "[]") as { name: string; filters: unknown }[];

it("makes an alert from a saved search with every filter", async () => {
  window.localStorage.setItem(
    SAVED_SEARCHES_KEY,
    JSON.stringify([{ id: 1, user_id: 0, name: "Pune rooms", filters: fullFilters, alert_enabled: false }])
  );
  const router = open("/saved-searches");
  fireEvent.click(await screen.findByRole("button", { name: /alert/i }));

  const dialog = within(await screen.findByRole("dialog"));
  expect(router.state.location.pathname).toBe("/alerts");
  expect(dialog.getByLabelText("City")).toHaveValue("Pune");
  fireEvent.change(dialog.getByLabelText("Alert name"), { target: { value: "Pune alert" } });
  fireEvent.click(dialog.getByRole("button", { name: "Create alert" }));

  await waitFor(() => expect(storedAlerts()).toHaveLength(1));
  expect(storedAlerts()[0]).toMatchObject({ name: "Pune alert", filters: fullFilters });
  // A reload keeps the history entry: it must not open the form again.
  expect(router.state.location.state).toBeNull();
  // The next alert starts empty.
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "New alert" }));
  const next = within(await screen.findByRole("dialog"));
  fireEvent.change(next.getByLabelText("Alert name"), { target: { value: "Anything" } });
  fireEvent.click(next.getByRole("button", { name: "Create alert" }));
  await waitFor(() => expect(storedAlerts()).toHaveLength(2));
  expect(storedAlerts().find((alert) => alert.name === "Anything")?.filters).toEqual({});
});

it("keeps the filters the alert form does not show, and clears the ones it does", async () => {
  window.localStorage.setItem(
    SEARCH_ALERTS_KEY,
    JSON.stringify([{ id: 1, user_id: 0, name: "Pune rooms", filters: fullFilters, frequency: "daily", channels: [], enabled: true }])
  );
  open("/alerts");
  fireEvent.click(await screen.findByRole("button", { name: "Edit alert: Pune rooms" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("City"), { target: { value: "" } });
  fireEvent.change(dialog.getByLabelText("Max price (₹)"), { target: { value: "18000" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save changes" }));

  const { city: _city, ...rest } = fullFilters;
  await waitFor(() => expect(storedAlerts()[0].filters).toEqual({ ...rest, price_max: 18000 }));
});
