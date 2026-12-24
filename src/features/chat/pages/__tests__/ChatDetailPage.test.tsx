import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/features/chat/components/ChatThread", () => ({ ChatThread: () => null }));

import { ChatDetailPage } from "@/features/chat/pages/ChatDetailPage";

const markedRead = () =>
  request.mock.calls.map(([call]) => call.path as string).filter((path) => path.endsWith("/mark-read"));

beforeEach(() => {
  request.mockReset().mockImplementation(async ({ path }: { path: string }) =>
    path.endsWith("/messages") ? { items: [], has_more: false, next_cursor: null } : { id: 1, full_name: "Ravi", peer: { id: 7, full_name: "Aditi" } }
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/chats/1"]}>
        <Link to="/chats/2">second chat</Link>
        <Routes>
          <Route path="/chats/:id" element={<ChatDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
});

// The split view keeps this page mounted while the user moves between chats.
it("marks each chat as read when it opens", async () => {
  await waitFor(() => expect(markedRead()).toEqual(["/flatmates/conversations/1/mark-read"]));

  fireEvent.click(screen.getByText("second chat"));

  await waitFor(() => expect(markedRead()).toContain("/flatmates/conversations/2/mark-read"));
});

it("marks the open chat again when the tab comes back", async () => {
  await waitFor(() => expect(markedRead()).toHaveLength(1));
  await waitFor(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    expect(markedRead().length).toBeGreaterThan(1);
  });
});
