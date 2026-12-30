import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiClient: { request }
}));

import { ChatDetailPage } from "@/features/chat/pages/ChatDetailPage";
import { chatStore } from "@/features/chat/store";

let status: string;

/** The server: it refuses a message in any chat that is not active, as `send_message` does. */
function openChat() {
  request.mockReset().mockImplementation(async ({ method, path }: { method: string; path: string }) => {
    if (method === "POST" && path.endsWith("/messages")) throw new Error("Conversation is not active");
    if (path.endsWith("/messages")) return { items: [], has_more: false, next_cursor: null };
    if (path.startsWith("/flatmates/conversations/")) {
      return { id: 1, status, peer: { id: 7, full_name: "Aditi" }, context_property: { id: 101 } };
    }
    return { id: 1, full_name: "Ravi" };
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/chats/1"]}>
        <Routes>
          <Route path="/chats/:id" element={<ChatDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function expectNoRefusedAction() {
  expect(screen.queryByRole("textbox", { name: "Type a message" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send message" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Schedule a visit" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry sending message" })).not.toBeInTheDocument();
}

beforeEach(() => chatStore.setState({ unsent: {} }));

it.each(["closed", "blocked", "archived"])("says a %s chat is closed and offers nothing the backend refuses", async (value) => {
  status = value;
  chatStore.getState().putUnsent({
    id: -1,
    conversation_id: 1,
    sender_id: 1,
    body: "hello",
    message_type: "text",
    metadata: { __failed: true },
    created_at: "2026-12-01T10:00:00Z"
  });
  openChat();

  expect(await screen.findByText("hello")).toBeInTheDocument();
  expectNoRefusedAction();
  expect(screen.getByText(/this chat is closed/i)).toBeInTheDocument();
  expect(screen.getByText("Not sent")).toBeInTheDocument();
  // Report and block still work on a closed chat.
  expect(screen.getByRole("button", { name: "Conversation options" })).toBeInTheDocument();
});

it("does not ask for a first message in a closed chat", async () => {
  status = "closed";
  openChat();

  expect(await screen.findByText("No messages")).toBeInTheDocument();
  expect(screen.queryByText("Start the conversation")).not.toBeInTheDocument();
});

it("closes the open chat when a send is refused because the peer unmatched", async () => {
  status = "active";
  openChat();
  const input = await screen.findByRole("textbox", { name: "Type a message" });
  fireEvent.change(input, { target: { value: "hello" } });
  await vi.waitFor(() => expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled());

  status = "closed";
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));

  expect(await screen.findByText(/this chat is closed/i)).toBeInTheDocument();
  expect(await screen.findByText("Not sent")).toBeInTheDocument();
  expectNoRefusedAction();
});
