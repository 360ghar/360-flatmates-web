import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import type { Session } from "@supabase/supabase-js";

import { authStore } from "@/lib/stores/auth-store";
import { chatStore } from "@/features/chat/store";
import { mapStore } from "@/features/explore/store";
import { saveDraft } from "@/features/hosting/pages/PostPage";
import { onboardingStore } from "@/features/onboarding/store";
import { PUSH_TOKEN_KEY } from "@/lib/push/token";
import {
  LEGACY_SAVED_SEARCHES_KEY,
  LEGACY_SEARCH_ALERTS_KEY,
  createSavedSearch,
  createSearchAlert
} from "@/lib/storage/saved-searches";
import { searchStore } from "@/lib/stores/search-store";

const { getAuthState, request } = vi.hoisted(() => ({ getAuthState: vi.fn(), request: vi.fn() }));

vi.mock("@/hooks/useAuth", async () => {
  const { useStore } = await import("zustand");
  const { authStore: store } = await import("@/lib/stores/auth-store");
  return {
    useAuth: () => ({
      user: useStore(store, (s) => s.user),
      session: useStore(store, (s) => s.session),
      loading: false,
      signOut: vi.fn()
    })
  };
});
vi.mock("@/hooks/useFlatmatesRealtime", () => ({ useFlatmatesRealtime: vi.fn() }));
vi.mock("@/lib/api/auth", async (original) => ({
  ...(await original<typeof import("@/lib/api/auth")>()),
  getAuthState
}));
vi.mock("@/lib/api", async (original) => {
  const actual = await original<typeof import("@/lib/api")>();
  return { ...actual, apiClient: { request } };
});

import { AuthRedirectGuard, GateGuard } from "@/app/guards";
import { Providers } from "@/app/providers";
import { useCreateProfile, useUpdateProfile } from "@/hooks/queries/useProfiles";

const session = { access_token: "t", user: { id: "user-1" } } as unknown as Session;
const stage = (name: string) => ({ stage: name, missing_fields: [] });

function LoginStub() {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/home")}>finish login</button>;
}

function EditStub() {
  const navigate = useNavigate();
  const save = useUpdateProfile();
  return (
    <button onClick={() => save.mutate({ full_name: "A" }, { onSuccess: () => navigate("/profile") })}>save</button>
  );
}

/** The last onboarding step: the first save creates the profile, a later one updates it. */
function OnboardingStub() {
  const navigate = useNavigate();
  const create = useCreateProfile();
  const update = useUpdateProfile();
  const finish = { onSuccess: () => navigate("/home") };
  return (
    <>
      <button onClick={() => create.mutate({ onboarding_completed: true }, finish)}>create</button>
      <button onClick={() => update.mutate({ onboarding_completed: true }, finish)}>update</button>
    </>
  );
}

function renderApp(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Providers>
        <Routes>
          <Route element={<AuthRedirectGuard />}>
            <Route path="/login" element={<LoginStub />} />
          </Route>
          <Route element={<GateGuard />}>
            <Route path="/home" element={<p>home page</p>} />
            <Route path="/profile" element={<p>profile page</p>} />
            <Route path="/profile/edit" element={<EditStub />} />
            <Route path="/onboarding" element={<OnboardingStub />} />
          </Route>
        </Routes>
      </Providers>
    </MemoryRouter>
  );
}

/** What the auth pages do when their last step completes: navigate, then unmount and drop the hold. */
async function finishLogin() {
  await act(async () => screen.getByText("finish login").click());
  await act(async () => authStore.getState().setMidAuthFlow(false));
}

describe("auth stage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })
    });
    request.mockResolvedValue({ id: 1, full_name: "A" });
    authStore.getState().setSession(null);
    authStore.getState().setSession(session);
  });

  it("lets the user in after a sign-in with a mid-flow step", async () => {
    getAuthState.mockResolvedValue(stage("active"));
    authStore.getState().setMidAuthFlow(true);
    renderApp("/login");
    await act(async () => {});

    await finishLogin();

    expect(await screen.findByText("home page")).toBeInTheDocument();
  });

  it("starts bootstrap without waiting for the stage, but not in the middle of a sign-in", async () => {
    const bootstrapCalls = () => request.mock.calls.filter(([call]) => call.path === "/flatmates/bootstrap").length;
    getAuthState.mockReturnValue(new Promise(() => {}));
    authStore.getState().setMidAuthFlow(true);
    renderApp("/login");
    await act(async () => {});
    expect(bootstrapCalls()).toBe(0);

    await finishLogin();
    expect(bootstrapCalls()).toBe(1);
  });

  it("asks for the stage again once the password is set", async () => {
    getAuthState.mockResolvedValue(stage("password_setup"));
    renderApp("/login?flow=set-password");
    const button = await screen.findByText("finish login");
    await act(async () => authStore.getState().setMidAuthFlow(true));
    expect(button).toBeInTheDocument();

    getAuthState.mockResolvedValue(stage("active"));
    await finishLogin();

    expect(await screen.findByText("home page")).toBeInTheDocument();
  });

  it("leaves the profile gate after the missing fields are saved", async () => {
    getAuthState.mockResolvedValue(stage("profile_completion"));
    renderApp("/profile/edit");
    const save = await screen.findByText("save");

    // Late, so a save that does not wait for the new stage is sent back to the edit page.
    getAuthState.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(stage("active")), 100))
    );
    await act(async () => save.click());

    expect(await screen.findByText("profile page")).toBeInTheDocument();
  });

  describe.each([
    ["hangs", () => new Promise(() => {})],
    ["fails", () => Promise.reject(new Error("down"))]
  ])("when the stage check after a save %s", (_name, answer) => {
    it.each([
      ["a profile edit", "active", "/profile/edit", "save", "profile page"],
      ["the first onboarding save", "app_onboarding", "/onboarding", "create", "home page"],
      ["an onboarding update", "profile_completion", "/onboarding", "update", "home page"]
    ])("%s still finishes", async (_save, before, path, button, page) => {
      getAuthState.mockResolvedValue(stage(before));
      renderApp(path);
      const save = await screen.findByText(button);

      getAuthState.mockImplementation(answer);
      await act(async () => save.click());
      expect(await screen.findByText(page, {}, { timeout: 500 })).toBeInTheDocument();

      // The check has a retry after one second. Its failure must not close the page.
      await act(() => new Promise((resolve) => setTimeout(resolve, 1300)));
      expect(getAuthState.mock.calls.length).toBeGreaterThan(1);
      expect(screen.getByText(page)).toBeInTheDocument();
    });
  });

  it("offers a retry on /login when the stage request fails", async () => {
    getAuthState.mockRejectedValue(new Error("down"));
    renderApp("/login");

    const retry = await screen.findByText("Try again", {}, { timeout: 4000 });
    getAuthState.mockResolvedValue(stage("active"));
    await act(async () => retry.click());

    await waitFor(() => expect(screen.getByText("home page")).toBeInTheDocument());
  });

  // W17: a store or key without a cleanup shows one person's data to the next one on this browser.
  it("leaves nothing of the last person in the browser after a sign-out", async () => {
    const MINE = "typed by the last person";
    localStorage.clear();
    getAuthState.mockResolvedValue(stage("active"));
    renderApp("/home");
    await screen.findByText("home page");
    act(() => {
      searchStore.getState().setFilters({ q: MINE });
      searchStore.getState().addRecentSearch(MINE);
      onboardingStore.getState().patchDraft({ location: { city: MINE } } as never);
      chatStore.getState().putUnsent({ id: -1, conversation_id: 1, body: MINE } as never);
      createSavedSearch({ name: MINE, filters: {} });
      createSearchAlert({ name: MINE, filters: {}, frequency: "daily", channels: [] } as never);
      saveDraft({ form: { title: MINE }, currentStep: 1 });
      for (const key of [LEGACY_SAVED_SEARCHES_KEY, LEGACY_SEARCH_ALERTS_KEY, PUSH_TOKEN_KEY]) localStorage.setItem(key, MINE);
    });
    const kept = () => Object.keys(localStorage).filter((key) => localStorage.getItem(key)!.includes(MINE));
    expect(kept().length).toBeGreaterThanOrEqual(8);

    await act(async () => authStore.getState().setSession(null));

    expect(kept()).toEqual([]);
    for (const store of [searchStore, onboardingStore, chatStore]) {
      expect(JSON.stringify(store.getState())).toBe(JSON.stringify(store.getInitialState()));
    }
  });

  it("forgets the map position on sign-out", async () => {
    getAuthState.mockResolvedValue(stage("active"));
    renderApp("/home");
    await screen.findByText("home page");
    act(() => {
      mapStore.getState().setCenter({ lat: 18.52, lng: 73.85 });
      mapStore.getState().markCenterSeeded();
    });

    await act(async () => authStore.getState().setSession(null));

    expect(mapStore.getState()).toMatchObject(mapStore.getInitialState());
  });
});
