import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@/test-utils";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/queries/useBootstrap", () => ({
  useBootstrap: () => ({ data: { profile: { id: 1, city: "Pune" } }, isLoading: false, error: null, refetch: vi.fn() })
}));

import { HomePage } from "@/features/home/pages/HomePage";

beforeEach(() => {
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
