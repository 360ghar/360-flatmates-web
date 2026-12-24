import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { matchRoutes, MemoryRouter, Routes, Route } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";

import { authStore } from "@/lib/stores/auth-store";

const mockUseAuth = vi.fn();
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockUseAuth(),
}));
// The stage request never answers here; a test that needs a stage seeds the cache.
vi.mock("@/lib/api/auth", () => ({ getAuthState: () => new Promise(() => {}) }));

import { AdminGuard, AuthGuard, AuthRedirectGuard } from "@/app/guards";
import { routes } from "@/app/routes";
import { authStageOptions } from "@/hooks/queries/useAuthStage";

const signedInUser = { id: "user-1" } as User;

let queryClient: QueryClient;

function renderLoginUnderGuard() {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route element={<AuthRedirectGuard />}>
            <Route path="/login" element={<div>login page</div>} />
          </Route>
          <Route path="/home" element={<div>home page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("AuthRedirectGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient();
    authStore.setState({ midAuthFlow: false });
  });

  it("redirects a signed-in user off /login to /home", () => {
    mockUseAuth.mockReturnValue({ user: signedInUser, loading: false });
    queryClient.setQueryData(authStageOptions.queryKey, { stage: "active", missing_fields: [] });

    renderLoginUnderGuard();

    expect(screen.getByText("home page")).toBeInTheDocument();
  });

  it("waits on /login while a signed-in user's auth stage is unknown", () => {
    mockUseAuth.mockReturnValue({ user: signedInUser, loading: false });

    const { container } = renderLoginUnderGuard();

    expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    expect(screen.queryByText("home page")).not.toBeInTheDocument();
  });

  it("holds a signed-in user on /login while midAuthFlow is set (mandatory set-password)", () => {
    // OTP verification creates a session before the set-password / new-password
    // step completes — the guard must not bounce the user mid-flow.
    mockUseAuth.mockReturnValue({ user: signedInUser, loading: false });
    authStore.getState().setMidAuthFlow(true);

    renderLoginUnderGuard();

    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("renders /login normally for a signed-out user", () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });

    renderLoginUnderGuard();

    expect(screen.getByText("login page")).toBeInTheDocument();
  });
});

describe("AdminGuard", () => {
  it.each([
    ["a signed-out visitor", { user: null, loading: false }, "login page"],
    ["a user", { user: signedInUser, loading: false }, "home page"],
    ["an admin", { user: { ...signedInUser, app_metadata: { role: "admin" } }, loading: false }, "admin page"]
  ])("sends %s to the right page", (_who, auth, page) => {
    mockUseAuth.mockReturnValue(auth);
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route element={<AuthGuard />}>
            <Route element={<AdminGuard />}>
              <Route path="/admin" element={<div>admin page</div>} />
            </Route>
          </Route>
          <Route path="/login" element={<div>login page</div>} />
          <Route path="/home" element={<div>home page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(page)).toBeInTheDocument();
  });

  it("covers every admin route, inside AuthGuard", () => {
    for (const path of ["/admin", "/admin/moderation/listings", "/admin/moderation/reports"]) {
      const guards = matchRoutes(routes, path)?.map(({ route }) => (route.element as { type?: unknown } | undefined)?.type);
      expect(guards?.filter((type) => type === AuthGuard || type === AdminGuard)).toEqual([AuthGuard, AdminGuard]);
    }
  });
});
