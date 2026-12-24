import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type {
  FlatmatesPeer,
  FlatmatesProfile,
  FlatmatesProfileUpdate,
} from "@/lib/api/types";
import { flatmatesProfileSchema } from "@/lib/schemas/profile";
import { authStageOptions } from "@/hooks/queries/useAuthStage";
import { bootstrapOptions } from "@/hooks/queries/useBootstrap";

export const myProfileOptions = queryOptions({
  queryKey: ["profile", "me"],
  queryFn: async () => {
    // Parse through the zod schema so `.catch("")` and other coercions run
    // on the API response. Without this, a backend `full_name: null` (partial
    // onboarding, legacy account, schema drift) flows downstream untyped and
    // crashes `AppShell`'s `user.name.split(" ")` greeting.
    const raw = await apiClient.request<FlatmatesProfile>({
      method: "GET",
      path: "/flatmates/profile"
    });
    return flatmatesProfileSchema.parse(raw);
  }
});

export function profileOptions(id: number) {
  return queryOptions({
    queryKey: ["profiles", id],
    queryFn: () =>
      apiClient.request<FlatmatesPeer>({
        method: "GET",
        path: `/flatmates/profiles/${id}`
      }),
    enabled: id > 0
  });
}

export function useMyProfile() {
  return useQuery(myProfileOptions);
}

export function useProfile(id: number) {
  return useQuery(profileOptions(id));
}

/**
 * A save can complete a gate, so ask for the stage again. Only a user who is
 * still behind a gate waits for the answer: without it GateGuard would send
 * them back. Finished onboarding is the last gate, so it opens at once.
 */
function refreshAuthStage(queryClient: QueryClient, saved: FlatmatesProfileUpdate) {
  const { queryKey } = authStageOptions;
  if (saved.onboarding_completed) queryClient.setQueryData(queryKey, { stage: "active", next_action: "grant_access" });
  const behindGate = queryClient.getQueryData(queryKey)?.stage !== "active";
  const refetch = queryClient.invalidateQueries({ queryKey });
  return behindGate ? refetch : undefined;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: FlatmatesProfileUpdate) =>
      apiClient.request<FlatmatesProfile>({
        method: "PATCH",
        path: "/flatmates/profile",
        body: payload
      }),
    onSuccess: (updated, payload) => {
      // Seed the fresh server response straight into the cache so the profile
      // re-renders without a refetch flash, then revalidate in the background.
      // The cache holds the parsed profile, like `myProfileOptions` returns.
      queryClient.setQueryData(["profile", "me"], flatmatesProfileSchema.parse(updated));
      queryClient.invalidateQueries({ queryKey: ["profile", "me"] });
      // The bootstrap answer carries a copy of the profile, which the swipe deck scores against.
      queryClient.invalidateQueries({ queryKey: bootstrapOptions.queryKey });
      return refreshAuthStage(queryClient, payload);
    }
  });
}

export function useCreateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: FlatmatesProfileUpdate) =>
      apiClient.request<FlatmatesProfile>({
        method: "POST",
        path: "/flatmates/profile",
        body: payload
      }),
    onSuccess: (_created, payload) => {
      queryClient.invalidateQueries({ queryKey: ["profile", "me"] });
      // The bootstrap answer carries a copy of the profile, which the swipe deck scores against.
      queryClient.invalidateQueries({ queryKey: bootstrapOptions.queryKey });
      return refreshAuthStage(queryClient, payload);
    }
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    // 204, no body.
    mutationFn: () =>
      apiClient.request<void>({
        method: "DELETE",
        path: "/users/me"
      }),
    onSuccess: () => {
      // The whole session is gone — drop all cached queries rather than
      // invalidating a single one. The caller handles sign-out + redirect.
      queryClient.clear();
    }
  });
}
