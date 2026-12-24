import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSwipeAction, useSwipeDeck } from "@/features/swipe/hooks/useSwipes";

const request = vi.fn();
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  apiClient: { request: (...args: unknown[]) => request(...args) },
}));

beforeEach(() => {
  request.mockReset();
});

// W24 regression: swipes overlap, so a failed swipe must put back only its own
// card, never a snapshot that resurrects cards swiped since.
describe("useSwipeAction rollback", () => {
  it("restores only the failed card when swipes overlap", async () => {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const key = ["swipes", "deck", {}];
    client.setQueryData(key, [{ id: 1 }, { id: 2 }, { id: 3 }]);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSwipeAction(), { wrapper });

    let failFirst!: (e: Error) => void;
    request
      .mockImplementationOnce(() => new Promise((_r, reject) => (failFirst = reject)))
      .mockResolvedValueOnce({ did_match: false });

    await act(async () => {
      const first = result.current
        .mutateAsync({ target_type: "user", action: "like", target_user_id: 1 })
        .catch(() => undefined);
      await result.current.mutateAsync({ target_type: "user", action: "pass", target_user_id: 2 });
      failFirst(new Error("network"));
      await first;
    });

    expect(client.getQueryData(key)).toEqual([{ id: 1 }, { id: 3 }]);
  });
});

describe("useSwipeAction refill", () => {
  // Any order of swipes, saves and refills must end with exactly the people the server still offers.
  it("never leaves a swiped card in the deck, or an empty deck while the server has people", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler({ act }),
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 1, max: 8 }),
        async (scheduler, pageSize, swipes) => {
          const swiped = new Set<number>();
          const pool = [1, 2, 3, 4, 5, 6].map((id) => ({ id }));
          request.mockImplementation(async ({ method, body }: { method: string; body?: { target_user_id: number } }) => {
            await scheduler.schedule(Promise.resolve(), `${method} arrives`);
            const items = pool.filter((person) => !swiped.has(person.id)).slice(0, pageSize);
            if (body) swiped.add(body.target_user_id);
            await scheduler.schedule(Promise.resolve(), `${method} answered`);
            return body ? { did_match: false } : { items };
          });
          const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
          const { result, unmount } = renderHook(() => ({ query: useSwipeDeck(), swipe: useSwipeAction() }), {
            wrapper: ({ children }: { children: ReactNode }) => (
              <QueryClientProvider client={client}>{children}</QueryClientProvider>
            )
          });

          const deck = () => client.getQueryData<Array<{ id: number }>>(["swipes", "deck", undefined]);
          const sent = new Set<number>();
          for (let i = 0; i < swipes; i++) {
            const top = deck()?.[0];
            if (top) {
              expect(sent).not.toContain(top.id);
              sent.add(top.id);
              await act(async () => {
                result.current.swipe.mutate({ target_type: "user", action: "pass", target_user_id: top.id });
              });
            }
            if (scheduler.count() > 0) await scheduler.waitOne();
          }
          await scheduler.waitIdle();

          expect(deck()?.map((person) => person.id)).toEqual(
            pool.map((person) => person.id).filter((id) => !sent.has(id)).slice(0, pageSize)
          );
          unmount();
        }
      ),
      { numRuns: 60 }
    );
  });
});
