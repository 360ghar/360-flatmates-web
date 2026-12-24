import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useStore } from "zustand";
import { getAuthState } from "@/lib/api/auth";
import { withinAutoRetryWait } from "@/lib/api/retry";
import { authStore } from "@/lib/stores/auth-store";
import { useAuth } from "@/hooks/useAuth";

export const authStageOptions = queryOptions({
  queryKey: ["auth-state", "flatmates"],
  queryFn: ({ signal }) => getAuthState("flatmates", signal),
  staleTime: 5 * 60 * 1000,
  // One retry, but not behind a long `Retry-After`: the gate spinner would wait it out.
  retry: (failureCount, error) => failureCount < 1 && withinAutoRetryWait(error)
});

/**
 * The backend-computed auth gate stage. `stage` is undefined until it is known.
 *
 * It is not read during a multi-step sign-in or password reset, because the
 * answer changes when the flow ends (see the reset in providers.tsx).
 */
export function useAuthStage() {
  const { user, loading } = useAuth();
  const midAuthFlow = useStore(authStore, (s) => s.midAuthFlow);
  const queryClient = useQueryClient();
  const { data, error } = useQuery({
    ...authStageOptions,
    enabled: !loading && Boolean(user) && !midAuthFlow
  });

  return {
    midAuthFlow,
    stage: data?.stage,
    // A failed re-check never locks out a user who is already past the gates.
    error: data?.stage === "active" ? null : error,
    retry: () => queryClient.resetQueries({ queryKey: authStageOptions.queryKey })
  };
}
