import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { createOnboardingStore, ONBOARDING_STEPS } from "@/features/onboarding/store";
import { ONBOARDING_DRAFT_STORAGE_KEY } from "@/lib/schemas";

beforeEach(() => localStorage.clear());

// The old answers no longer validate, so an unmigrated draft leaves the person stuck on its step.
describe("a draft from the first version", () => {
  const habits = [
    ["neither", "never", "never"],
    ["smoke_outside", "regularly", "never"],
    ["drink_occasionally", "never", "occasionally"],
    ["both_fine", "regularly", "occasionally"]
  ];
  const timelines = [
    ["immediate", "immediately"],
    ["this_month", "within_1_month"],
    ["next_month", "within_2_months"],
    ["flexible", "flexible"]
  ];

  it.each(habits.flatMap((habit) => timelines.map((timeline) => [...habit, ...timeline])))(
    "keeps its answers in current values: %s is %s and %s, %s is %s",
    (habit, smoking, drinking, timeline, moveIn) => {
      const draft = { mode: "seeker", lifestyle: { smoking_drinking: habit }, budget_timeline: { move_in_timeline: timeline } };
      localStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, JSON.stringify({ state: { currentStep: 8, draft }, version: 1 }));

      const { currentStep, draft: kept } = createOnboardingStore().getState();

      expect(currentStep).toBe(8);
      expect(kept.mode).toBe("seeker");
      expect(kept.lifestyle).not.toHaveProperty("smoking_drinking");
      expect(kept.lifestyle).toMatchObject({ smoking, drinking });
      expect(kept.budget_timeline?.move_in_timeline).toBe(moveIn);
    }
  );
});

it("stays on a real step, and resumes there after a reload, whatever is tapped", async () => {
  await fc.assert(
    fc.property(fc.array(fc.oneof(fc.constantFrom("next", "back"), fc.integer({ min: -20, max: 20 }))), (taps) => {
      const store = createOnboardingStore();
      store.getState().clearDraft();
      for (const tap of taps) {
        const { nextStep, previousStep, setStep } = store.getState();
        if (tap === "next") nextStep();
        else if (tap === "back") previousStep();
        else setStep(tap as number);
        expect(ONBOARDING_STEPS[store.getState().currentStep]).toBeDefined();
      }
      expect(store.getState().draft.current_step).toBe(store.getState().currentStep);
      expect(createOnboardingStore().getState().currentStep).toBe(store.getState().currentStep);
    })
  );
});
