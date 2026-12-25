import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const { exchange } = vi.hoisted(() => ({ exchange: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({ auth: { exchangeCodeForSession: exchange } })
}));
vi.mock("@/lib/api/auth", () => ({ reportLastMethod: async () => {} }));

import { AuthCallbackPage } from "@/features/auth/pages/AuthCallbackPage";

function open(url: string) {
  const router = createMemoryRouter(
    [
      { path: "/auth/callback", element: <AuthCallbackPage /> },
      { path: "*", element: <p>left</p> }
    ],
    { initialEntries: [url] }
  );
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  );
  return router;
}

const location = (router: ReturnType<typeof open>) => router.state.location.pathname + router.state.location.search;

beforeEach(() => {
  exchange.mockReset();
});

// The code works once. React runs an effect twice in StrictMode (W9).
it("exchanges a sign-in code once, however often the page mounts or its URL changes", async () => {
  let finish!: (value: unknown) => void;
  exchange.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const router = open("/auth/callback?code=abc&next=/chats");
  await act(() => router.navigate("/auth/callback?code=abc&next=/chats&x=1", { replace: true }));
  await act(async () => finish({ data: { session: { user: { phone: "1", identities: [] } } }, error: null }));

  await screen.findByText("left");
  expect(exchange.mock.calls).toEqual([["abc"]]);
  expect(location(router)).toBe("/chats");
});

// Anyone can write such a link, so its text must not reach the sign-in page.
it.each([
  ["a refusal at the provider", "/auth/callback?error=access_denied&error_description=Call+this+number"],
  ["a link without a code", "/auth/callback"],
  ["a code that no longer works", "/auth/callback?code=old"]
])("sends %s to /login without its text", async (_case, url) => {
  exchange.mockResolvedValue({ data: {}, error: { message: "raw detail" } });
  const router = open(url);
  await screen.findByText("left");
  expect(location(router)).toBe("/login?error=auth");
});
