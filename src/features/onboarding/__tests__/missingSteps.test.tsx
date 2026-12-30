import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/queries/useProfiles", () => ({
  useMyProfile: () => ({ data: undefined }),
  useCreateProfile: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateProfile: () => ({ mutate: vi.fn(), isPending: false })
}));
vi.mock("@/lib/api", () => ({ apiClient: { request: () => new Promise(() => {}) } }));

import { OnboardingPage } from "@/features/onboarding/pages/OnboardingPage";
import { onboardingStore, ONBOARDING_STEPS, type OnboardingStepKey } from "@/features/onboarding/store";
import type { OnboardingDraft } from "@/lib/schemas";

/** Every step that asks for something: its name, its key and good answers. */
const ASKING: Array<[string, OnboardingStepKey, Partial<OnboardingDraft>]> = [
  ["Where you live", "location", { location: { city: "Gurugram" } }],
  ["About you", "basic_info", { basic_info: { full_name: "Asha", age: 27, profession: "Designer" } }],
  ["Lifestyle", "lifestyle", { lifestyle: { sleep_schedule: "early_bird", cleanliness: "minimal", food_habits: "vegetarian" } }],
  ["Smoking and drinking", "smoking_drinking", { lifestyle: { smoking: "never", drinking: "never" } }],
  ["Guests", "guests", { lifestyle: { guests_policy: "occasional_ok" } }],
  ["Work", "work_style", { lifestyle: { work_style: "hybrid" } }],
  ["Budget and move-in", "budget_timeline", { budget_timeline: { budget_min: 5000, budget_max: 20000, move_in_timeline: "flexible" } }]
];

beforeEach(() => onboardingStore.getState().clearDraft());

// A direct link can skip any of the steps: all 128 ways to have done some and not others.
it("names every missing step on the last one, and each name opens its step", () => {
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/onboarding/preferences"]}>
        <Routes><Route path="/onboarding/:step" element={<OnboardingPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const links = () => [...container.querySelectorAll<HTMLButtonElement>("[role=alert] li button")];
  const { clearDraft, patchDraft, setStep } = onboardingStore.getState();

  for (let done = 0; done < 2 ** ASKING.length; done++) {
    const isDone = (bit: number) => Boolean(done & (1 << bit));
    act(() => {
      clearDraft();
      ASKING.forEach(([, , answers], bit) => {
        const { draft } = onboardingStore.getState();
        if (isDone(bit)) patchDraft({ ...answers, lifestyle: { ...draft.lifestyle, ...answers.lifestyle } });
      });
      setStep(ONBOARDING_STEPS.length - 1);
    });
    const missing = ASKING.filter((_, bit) => !isDone(bit));
    expect(links().map((link) => link.textContent)).toEqual(missing.map(([name]) => name));
    const finish = screen.getByText("Complete Setup").closest("button")!;
    expect(finish.disabled).toBe(missing.length > 0);

    if (missing.length === 0) continue;
    const pick = done % missing.length;
    fireEvent.click(links()[pick]);
    expect(ONBOARDING_STEPS[onboardingStore.getState().currentStep]).toBe(missing[pick][1]);
    expect(links()).toEqual([]);
  }
}, 30_000); // 2 s alone, more than the default 5 s when the machine is busy
