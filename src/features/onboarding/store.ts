import { createStore } from "zustand/vanilla";
import { persist } from "zustand/middleware";
import type { OnboardingDraft } from "@/lib/schemas";
import { ONBOARDING_DRAFT_STORAGE_KEY } from "@/lib/schemas";
import { createSafeJsonStorage } from "@/lib/stores/storage";

export const ONBOARDING_STEPS = [
  // Phase 1 — Your Information
  "splash",
  "mode",
  "location",
  "basic_info",
  "profile_photo",
  "phase_transition",
  // Phase 2 — Your Preferences
  "lifestyle",
  "smoking_drinking",
  "guests",
  "work_style",
  "budget_timeline",
  "preferences"
] as const;

export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_STEP_LABELS: Record<OnboardingStepKey, string> = {
  splash: "Welcome",
  mode: "How you use 360",
  location: "Where you live",
  basic_info: "About you",
  profile_photo: "Photo",
  phase_transition: "Your preferences",
  lifestyle: "Lifestyle",
  smoking_drinking: "Smoking and drinking",
  guests: "Guests",
  work_style: "Work",
  budget_timeline: "Budget and move-in",
  preferences: "Flatmate preferences"
};

export interface OnboardingStoreState {
  currentStep: number;
  draft: OnboardingDraft;
  setStep: (step: number) => void;
  nextStep: () => void;
  previousStep: () => void;
  patchDraft: (patch: Partial<OnboardingDraft>) => void;
  clearDraft: () => void;
}

function clampStep(step: number): number {
  return Math.min(Math.max(Math.trunc(step), 0), ONBOARDING_STEPS.length - 1);
}

const EMPTY_DRAFT: OnboardingDraft = {
  current_step: 0
};

export function createOnboardingStore() {
  return createStore<OnboardingStoreState>()(
    persist(
      (set) => ({
        currentStep: 0,
        draft: EMPTY_DRAFT,
        setStep: (step) =>
          set((state) => {
            const currentStep = clampStep(step);
            return {
              currentStep,
              draft: { ...state.draft, current_step: currentStep }
            };
          }),
        nextStep: () =>
          set((state) => {
            const currentStep = clampStep(state.currentStep + 1);
            return {
              currentStep,
              draft: { ...state.draft, current_step: currentStep }
            };
          }),
        previousStep: () =>
          set((state) => {
            const currentStep = clampStep(state.currentStep - 1);
            return {
              currentStep,
              draft: { ...state.draft, current_step: currentStep }
            };
          }),
        patchDraft: (patch) =>
          set((state) => {
            const draft = {
              ...state.draft,
              ...patch
            };
            return {
              draft,
              currentStep: draft.current_step ?? state.currentStep
            };
          }),
        clearDraft: () =>
          set({
            currentStep: 0,
            draft: EMPTY_DRAFT
          })
      }),
      {
        name: ONBOARDING_DRAFT_STORAGE_KEY,
        version: 2,
        // v1 -> v2: the lifestyle step split `smoking_drinking` into
        // `smoking` + `drinking` and MOVE_IN_TIMELINE_VALUES replaced
        // immediate/this_month/next_month with the expanded set. Migrate
        // persisted drafts so in-flight users don't lose their answers or
        // get stuck on a step whose stored values no longer validate.
        migrate: (persistedState, version) => {
          if (version >= 2) {
            return persistedState as OnboardingStoreState;
          }
          const state = (persistedState ?? {}) as {
            currentStep?: number;
            draft?: Record<string, unknown>;
            lastSavedAt?: string | null;
          };
          const draft = { ...(state.draft ?? {}) } as Record<string, unknown>;
          const lifestyle = draft.lifestyle as
            | Record<string, unknown>
            | undefined;
          if (lifestyle && typeof lifestyle === "object") {
            const combined = lifestyle.smoking_drinking;
            if (typeof combined === "string") {
              switch (combined) {
                case "neither":
                  lifestyle.smoking = "never";
                  lifestyle.drinking = "never";
                  break;
                case "smoke_outside":
                  lifestyle.smoking = "regularly";
                  lifestyle.drinking = "never";
                  break;
                case "drink_occasionally":
                  lifestyle.smoking = "never";
                  lifestyle.drinking = "occasionally";
                  break;
                case "both_fine":
                  lifestyle.smoking = "regularly";
                  lifestyle.drinking = "occasionally";
                  break;
              }
              delete lifestyle.smoking_drinking;
            }
          }
          const budgetTimeline = draft.budget_timeline as
            | Record<string, unknown>
            | undefined;
          if (budgetTimeline && typeof budgetTimeline === "object") {
            const moveIn = budgetTimeline.move_in_timeline;
            const legacyMoveIn: Record<string, string> = {
              immediate: "immediately",
              this_month: "within_1_month",
              next_month: "within_2_months"
            };
            if (typeof moveIn === "string" && moveIn in legacyMoveIn) {
              budgetTimeline.move_in_timeline = legacyMoveIn[moveIn];
            }
          }
          return {
            currentStep: state.currentStep ?? 0,
            draft: draft as OnboardingStoreState["draft"]
          };
        },
        storage: createSafeJsonStorage(),
        partialize: (state) => ({
          currentStep: state.currentStep,
          draft: state.draft
        })
      }
    )
  );
}

export const onboardingStore = createOnboardingStore();
