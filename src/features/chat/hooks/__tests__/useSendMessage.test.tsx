import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import { beforeEach, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: { request } }));

import { useMessages, useSendMessage } from "@/features/chat/hooks/useConversations";
import { chatStore } from "@/features/chat/store";

const CHAT = 5;
type Row = { id: number; body: string };

beforeEach(() => {
  request.mockReset();
});

// 87e6a8c, W7: a failed message vanished on the next refetch. Any order of sends, answers and refetches.
it("shows every text exactly once from the moment it is sent, and keeps a failed one", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.scheduler({ act }),
      fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }),
      async (scheduler, works) => {
        const server: Row[] = [];
        chatStore.getState().reset();
        request.mockImplementation(async ({ method, body }: { method: string; body?: { body: string } }) => {
          await scheduler.schedule(Promise.resolve(), `${method} arrives`);
          if (method === "GET") {
            const items = [...server];
            await scheduler.schedule(Promise.resolve(), "GET answered");
            return { items, next_cursor: null, has_more: false, limit: 50, total: null };
          }
          const text = body!.body;
          if (!works[Number(text)]) throw new Error("503");
          const row = { id: server.length + 1, body: text, created_at: `2026-01-01T00:00:0${server.length}Z` };
          server.push(row);
          await scheduler.schedule(Promise.resolve(), "POST answered");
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

        const shown = () => [
          ...(result.current.messages.data?.pages.flatMap((page) => page.items) ?? []),
          ...(chatStore.getState().failedSends[CHAT] ?? [])
        ];
        const sent: string[] = [];
        const check = () => {
          expect(shown().map((message) => message.body).sort()).toEqual(sent);
          expect(new Set(shown().map((message) => message.id)).size).toBe(sent.length);
        };
        for (const index of works.keys()) {
          sent.push(String(index));
          await act(async () =>
            result.current.send.mutate({ conversationId: CHAT, senderId: 1, payload: { body: String(index) } })
          );
          await step();
          check();
        }
        while (scheduler.count() > 0) {
          await step();
          check();
        }
        const failed = (chatStore.getState().failedSends[CHAT] ?? []).map((message) => message.body).sort();
        expect(failed).toEqual(sent.filter((text) => !works[Number(text)]));
        unmount();
        client.clear();
      }
    ),
    { numRuns: 50 }
  );
});
