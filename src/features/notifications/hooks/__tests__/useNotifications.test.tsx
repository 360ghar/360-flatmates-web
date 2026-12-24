import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiClient: { request } }));

import { useInfiniteNotifications } from "@/features/notifications/hooks/useNotifications";

it("follows next_cursor through the notification list", async () => {
  request
    .mockResolvedValueOnce({ items: [{ id: "1" }], has_more: true, next_cursor: "page-2" })
    .mockResolvedValueOnce({ items: [{ id: "2" }], has_more: false, next_cursor: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useInfiniteNotifications(), { wrapper });
  await waitFor(() => expect(result.current.hasNextPage).toBe(true));

  await result.current.fetchNextPage();

  await waitFor(() => expect(result.current.data?.pages.flatMap((page) => page.items)).toHaveLength(2));
  expect(request).toHaveBeenLastCalledWith(
    expect.objectContaining({ path: "/flatmates/notifications", query: { cursor: "page-2", limit: 20 } })
  );
  expect(result.current.hasNextPage).toBe(false);
});
