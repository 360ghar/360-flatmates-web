import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: { request } }));

import { nextTempId, useMessages, useSendMessage } from "@/features/chat/hooks/useConversations";
import { threadMessages } from "@/features/chat/lib/adapters";
import { chatStore } from "@/features/chat/store";

const CHAT = 5;
type Row = { id: number; body: string; metadata: unknown };

beforeEach(() => {
  request.mockReset();
});

// 87e6a8c, W7: a failed message vanished on the next refetch, and a live update hid one that was still
// on its way. Any order of sends, answers, live updates and refetches. "lost": stored, but no answer came.
it("shows every text exactly once from the moment it is sent, and keeps a failed one", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.scheduler({ act }),
      fc.array(fc.record({ outcome: fc.constantFrom("sent", "refused", "lost"), liveUpdate: fc.boolean() }), { minLength: 1, maxLength: 5 }),
      async (scheduler, sends) => {
        const server: Row[] = [];
        chatStore.getState().reset();
        request.mockImplementation(async ({ method, body }: { method: string; body?: { body: string; metadata: unknown } }) => {
          await scheduler.schedule(Promise.resolve(), `${method} arrives`);
          if (method === "GET") {
            const items = [...server];
            await scheduler.schedule(Promise.resolve(), "GET answered");
            return { items, next_cursor: null, has_more: false, limit: 50, total: null };
          }
          const text = body!.body;
          const { outcome } = sends[Number(text)];
          if (outcome === "refused") throw new Error("503");
          const row = { id: server.length + 1, body: text, metadata: body!.metadata, created_at: `2026-01-01T00:00:0${server.length}Z` };
          server.push(row);
          await scheduler.schedule(Promise.resolve(), "POST answered");
          if (outcome === "lost") throw new Error("timeout");
          return row;
        });

        const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
        const wrapper = ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        );
        const { result, unmount } = renderHook(() => ({ messages: useMessages(CHAT), send: useSendMessage() }), { wrapper });
        const step = async () => {
          if (scheduler.count() > 0) await scheduler.waitOne();
          await act(() => new Promise((resolve) => setTimeout(resolve)));
        };
        while (!result.current.messages.data) await step();

        const shown = () =>
          threadMessages(result.current.messages.data?.pages ?? [], chatStore.getState().unsent[CHAT] ?? []);
        const sent: string[] = [];
        const check = () => {
          expect(shown().map((message) => message.body).sort()).toEqual(sent);
          expect(new Set(shown().map((message) => message.id)).size).toBe(sent.length);
        };
        for (const [index, { liveUpdate }] of sends.entries()) {
          sent.push(String(index));
          await act(async () =>
            result.current.send.mutate({ conversationId: CHAT, senderId: 1, tempId: nextTempId(), payload: { body: String(index) } })
          );
          if (liveUpdate) await act(async () => void client.invalidateQueries({ queryKey: ["conversations"] }));
          await step();
          check();
        }
        while (scheduler.count() > 0) {
          await step();
          check();
        }
        const failed = shown().filter((message) => message.metadata?.__failed).map((message) => message.body).sort();
        expect(failed).toEqual(sent.filter((text) => sends[Number(text)].outcome === "refused"));
        unmount();
        client.clear();
      }
    ),
    { numRuns: 50 }
  );
});
