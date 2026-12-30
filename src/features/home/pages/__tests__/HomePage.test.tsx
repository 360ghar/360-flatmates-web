import { beforeEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { render, screen } from "@/test-utils";

const { request, bootstrap } = vi.hoisted(() => {
  const loaded: { data?: object; isLoading: boolean } = { data: { profile: { id: 1, city: "Pune" } }, isLoading: false };
  return { request: vi.fn(), bootstrap: { loaded, now: loaded } };
});
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/queries/useBootstrap", () => ({
  useBootstrap: () => ({ ...bootstrap.now, error: null, refetch: vi.fn() })
}));

import { HomePage } from "@/features/home/pages/HomePage";

beforeEach(() => {
  bootstrap.now = bootstrap.loaded;
  request.mockReset().mockImplementation(async ({ path }: { path: string }) =>
    path === "/flatmates/profiles"
      ? { items: [{ id: 7, full_name: "Aditi Rao", city: "Pune" }], has_more: false, next_cursor: null }
      : path === "/flatmates/profile"
        ? { id: 1, full_name: "Ravi", city: "Pune" }
        : { items: [], has_more: false, next_cursor: null }
  );
});

it("asks for people once and shows each person once", async () => {
  render(<HomePage />);

  expect(await screen.findAllByText(/Aditi/)).toHaveLength(1);
  const peopleRequests = request.mock.calls.filter(([call]) => call.path === "/flatmates/profiles");
  expect(peopleRequests).toHaveLength(1);
});

it("opens the real filter for each quick filter, not a text search", async () => {
  render(<HomePage />);

  for (const [name, query] of [["Furnished", "furnishing=furnished"], ["Vegetarian", "kitchen=vegetarian"]]) {
    expect(await screen.findByRole("link", { name })).toHaveAttribute("href", `/search?${query}`);
  }
});

it.each([
  ["has a city", { profile: { id: 1, city: "Pune" } }, "Pune"],
  ["has no city", { profile: { id: 1 } }, undefined],
  ["failed to load", undefined, undefined]
])("asks for each feed once, after the profile answer, when the profile %s", async (_case, data, city) => {
  bootstrap.now = { isLoading: true };
  const answer = request.getMockImplementation()!;
  request.mockImplementation((call) => (call.path === "/flatmates/profile" ? new Promise(() => {}) : answer(call)));
  const client = new QueryClient();
  const { rerender } = render(<HomePage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    )
  });
  const feeds = () => request.mock.calls.map(([call]) => call).filter(({ path }) => path !== "/flatmates/profile");
  expect(feeds()).toHaveLength(0);

  bootstrap.now = { data, isLoading: false };
  rerender(<HomePage />);
  expect(await screen.findAllByText(/Aditi/)).toHaveLength(1);

  expect(feeds().map(({ path, query }) => [path, query.city])).toEqual([["/properties", city], ["/flatmates/profiles", city]]);
});
