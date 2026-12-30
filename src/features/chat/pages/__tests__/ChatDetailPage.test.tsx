import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));
vi.mock("@/features/chat/components/ChatThread", () => ({
  ChatThread: ({ onScheduleVisit }: Pick<ChatThreadProps, "onScheduleVisit">) => (
    <button onClick={() => onScheduleVisit?.({ scheduledDate: "2099-01-02", specialRequirements: "" })}>book</button>
  )
}));

import type { ChatThreadProps } from "@/features/chat/components/ChatThread";
import { ChatDetailPage } from "@/features/chat/pages/ChatDetailPage";

const markedRead = () =>
  request.mock.calls.map(([call]) => call.path as string).filter((path) => path.endsWith("/mark-read"));

beforeEach(() => {
  request.mockReset().mockImplementation(async ({ path }: { path: string }) =>
    path.endsWith("/messages") ? { items: [], has_more: false, next_cursor: null } : { id: 1, status: "active", full_name: "Ravi", peer: { id: 7, full_name: "Aditi" }, context_property: { id: 101 } }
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

// The backend refuses a counterparty on any other visit_context with a 400.
it("books a visit from the chat as a flatmate meet with the peer", async () => {
  fireEvent.click(await screen.findByText("book"));

  await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: "POST", path: "/visits" })));
  const { body } = request.mock.calls.map(([call]) => call).find((call) => call.path === "/visits");
  expect(body).toMatchObject({ property_id: 101, conversation_id: 1, counterparty_user_id: 7, visit_context: "flatmate_meet" });
});
