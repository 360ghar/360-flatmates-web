import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type {
  FlatmatesPeer,
  FlatmatesProfile,
  FlatmatesProfileUpdate,
  PeerCursorPage,
  PeerFilters,
} from "@/lib/api/types";
import type { QueryValue } from "@/lib/api/client";
import { flatmatesProfileSchema } from "@/lib/schemas/profile";
import { authStageOptions } from "@/hooks/queries/useAuthStage";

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

export function peerProfilesOptions(filters?: PeerFilters) {
  return queryOptions({
    queryKey: ["profiles", "peers", filters],
    queryFn: async () => {
      const response = await apiClient.request<PeerCursorPage>({
        method: "GET",
        path: "/flatmates/profiles",
        query: (filters ?? {}) as Record<string, QueryValue>
      });
      // Defense-in-depth against envelope shape drift (see RCA for the
      // notifications `h?.filter is not a function` regression). The previous
      // `response.items || []` only handled undefined, not a truthy non-array.
      return Array.isArray(response?.items) ? response.items : [];
    }
  });
}

export function useMyProfile() {
  return useQuery(myProfileOptions);
}

export function useProfile(id: number) {
  return useQuery(profileOptions(id));
}

export function usePeers(filters?: PeerFilters) {
  return useQuery(peerProfilesOptions(filters));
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
    onSuccess: (updated) => {
      // Seed the fresh server response straight into the cache so the profile
      // re-renders without a refetch flash, then revalidate in the background.
      // The cache holds the parsed profile, like `myProfileOptions` returns.
      queryClient.setQueryData(["profile", "me"], flatmatesProfileSchema.parse(updated));
      queryClient.invalidateQueries({ queryKey: ["profile", "me"] });
      // A save can complete the profile gate. Wait for the new stage, so the
      // caller can navigate without GateGuard sending the user back.
      return queryClient.invalidateQueries({ queryKey: authStageOptions.queryKey });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile", "me"] });
      return queryClient.invalidateQueries({ queryKey: authStageOptions.queryKey });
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
