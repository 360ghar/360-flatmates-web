import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/hooks/queries/useBootstrap", () => ({ useBootstrap: () => ({ data: null }) }));

import { SwipePage } from "@/features/swipe/pages/SwipePage";
import { ApiClientError } from "@/lib/api/errors";
import { uiStore } from "@/lib/stores/ui-store";

const NAMES = ["Asha", "Bela", "Charu", "Divya", "Esha", "Farah"];

/** A server that leaves out the people whose swipe it has saved. Swipes save when `save` runs. */
function serve(pageSize: number) {
  const swiped = new Set<number>();
  const saves: Array<() => void> = [];
  request.mockReset().mockImplementation(({ method, body }: { method: string; body?: { target_user_id: number } }) => {
    if (method === "GET") {
      const items = NAMES.map((full_name, id) => ({ id: id + 1, full_name })).filter((p) => !swiped.has(p.id));
      return Promise.resolve({ items: items.slice(0, pageSize), has_more: false, next_cursor: null });
    }
    return new Promise((resolve) => {
      saves.push(() => {
        swiped.add(body!.target_user_id);
        resolve({ did_match: false });
      });
    });
  });
  return { save: (count = saves.length) => saves.splice(0, count).forEach((run) => run()) };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
async function pass() {
  fireEvent.click(screen.getByRole("button", { name: "Pass" }));
  await wait(400);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.setItem("360-flatmates-swipe-hint-dismissed", "1");
  uiStore.setState({ toasts: [] });
});
afterEach(() => vi.useRealTimers());

async function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><SwipePage /></MemoryRouter>
    </QueryClientProvider>
  );
  await wait(50);
}

it("does not bring back a card whose swipe is still saving", async () => {
  const server = serve(4);
  await open();
  expect(screen.getAllByText(/Asha/).length).toBeGreaterThan(0);

  await pass();
  await wait(100);
  expect(screen.queryByText(/Asha/)).not.toBeInTheDocument();

  server.save();
  await wait(400);
  expect(screen.queryByText(/Asha/)).not.toBeInTheDocument();
  expect(screen.getAllByText(/Bela/).length).toBeGreaterThan(0);
});

it("keeps a later card away when an earlier swipe saves first", async () => {
  const server = serve(4);
  await open();
  await pass();
  await pass();

  // Only Asha is saved, so the refill still offers Bela.
  server.save(1);
  await wait(400);

  expect(request.mock.calls.filter(([call]) => call.method === "GET")).toHaveLength(2);
  expect(screen.queryByText(/Bela/)).not.toBeInTheDocument();
  expect(screen.getAllByText(/Charu/).length).toBeGreaterThan(0);
});

it("keeps the cards that are left when a refill fails", async () => {
  const server = serve(4);
  await open();
  await pass();

  request.mockRejectedValue(new Error("down"));
  server.save();
  await wait(400);

  expect(request.mock.calls.filter(([call]) => call.method === "GET")).toHaveLength(2);
  expect(screen.queryByText("Could not load people")).not.toBeInTheDocument();
  expect(screen.getAllByText(/Bela/).length).toBeGreaterThan(0);
});

it("fetches more people when fast swipes empty the deck", async () => {
  const server = serve(2);
  await open();

  await pass();
  await pass();
  expect(screen.queryByText("No profiles waiting")).not.toBeInTheDocument();
  server.save();
  await wait(400);

  expect(screen.getAllByText(/Charu/).length).toBeGreaterThan(0);
});

// The server has no daily cap on super-likes: a 429 is the general request limit.
it.each(["Like", "Super Like"])("does not blame a super-like limit when a %s gets a 429", async (action) => {
  serve(6);
  await open();
  request.mockRejectedValue(new ApiClientError({ type: "rate_limit", message: "Slow down" }, 429));

  fireEvent.click(screen.getByRole("button", { name: action }));
  await wait(400);

  expect(uiStore.getState().toasts).toEqual([expect.objectContaining({ title: "Swipe not saved" })]);
});
