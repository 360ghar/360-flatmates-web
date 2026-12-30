import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type {
  PeerCursorPage,
  SwipeDeckParams,
  SwipeRequest,
  SwipeResult,
  FlatmatesPeer
} from "@/lib/api/types";
import type { QueryValue } from "@/lib/api/client";

const SWIPE_MUTATION_KEY = ["swipes", "action"];

export function swipeDeckOptions(filters?: SwipeDeckParams) {
  return queryOptions({
    queryKey: ["swipes", "deck", filters],
    // `GET /flatmates/profiles` returns a cursor page; the deck reads the first page and refills near its end.
    queryFn: async ({ signal, client }) => {
      const response = await apiClient.request<PeerCursorPage>({
        method: "GET",
        path: "/flatmates/profiles",
        query: (filters ?? {}) as Record<string, QueryValue>,
        signal
      });
      // Defense-in-depth against envelope shape drift (see RCA for the
      // notifications `h?.filter is not a function` regression).
      const people = Array.isArray(response?.items) ? response.items : [];
      // A swipe that is still saving is not known to the server yet: its card must not come back.
      const saving = client
        .getMutationCache()
        .findAll({ mutationKey: SWIPE_MUTATION_KEY, status: "pending" })
        .map((mutation) => (mutation.state.variables as SwipeRequest | undefined)?.target_user_id);
      return people.filter((person) => !saving.includes(person.id));
    }
  });
}

export function useSwipeDeck(filters?: SwipeDeckParams, extra?: { enabled?: boolean }) {
  return useQuery({ ...swipeDeckOptions(filters), enabled: extra?.enabled });
}


/**
 * Resolve the active deck query key(s) under `["swipes", "deck"]`.
 *
 * Swipe decks are keyed by their filter object (`["swipes", "deck", filters]`),
 * but a swipe may happen before the active filters are known (e.g. when the
 * caller passes no filters at all). To stay safe we optimistically update
 * every cached deck entry under the prefix, which is cheap because there is
 * typically only one active deck at a time.
 */
function getAllDeckKeys(queryClient: ReturnType<typeof useQueryClient>): readonly (readonly unknown[])[] {
  return queryClient
    .getQueryCache()
    .findAll({ queryKey: ["swipes", "deck"] })
    .map((q) => q.queryKey);
}

type SwipeMutationContext = {
  /** Per deck key: the removed card and where it was, to put back on error. */
  removed: Array<{ key: readonly unknown[]; card: FlatmatesPeer; index: number }>;
};

/** Refill a deck when this many cards or fewer are left. */
const REFILL_AT = 3;

/**
 * Post a swipe action to the backend.
 *
 * Optimistic flow:
 *   1. `onMutate` removes the swiped profile from every cached deck under
 *      `["swipes", "deck"]`. This lets SwipeDeck's AnimatePresence start the
 *      exit animation immediately, with the next card already in place behind it.
 *   2. On error, we put back only the failed card (swipes can overlap).
 *   3. When a swipe settles and a deck is nearly empty, we fetch that deck
 *      again. The next swipe cancels a refill that is still running, and then
 *      asks for its own. A deck with plenty of cards is left alone, because the
 *      optimistic removal is the source of truth.
 */
export function useSwipeAction() {
  const queryClient = useQueryClient();

  return useMutation<SwipeResult, Error, SwipeRequest, SwipeMutationContext>({
    mutationKey: SWIPE_MUTATION_KEY,
    mutationFn: (payload) =>
      apiClient.request<SwipeResult>({
        method: "POST",
        path: "/flatmates/swipes",
        body: payload
      }),

    onMutate: async (payload) => {
      // Cancel any in-flight deck refetches so they don't clobber our
      // data while the swipe animation is playing.
      await queryClient.cancelQueries({ queryKey: ["swipes", "deck"] });

      const targetId =
        payload.target_type === "user"
          ? payload.target_user_id
          : payload.property_id;

      const removed: SwipeMutationContext["removed"] = [];
      if (targetId === undefined) return { removed };

      for (const key of getAllDeckKeys(queryClient)) {
        const previous = queryClient.getQueryData<FlatmatesPeer[]>(key);
        const index = previous?.findIndex((profile) => profile.id === targetId) ?? -1;
        if (!previous || index < 0) continue;
        removed.push({ key, card: previous[index], index });
        queryClient.setQueryData<FlatmatesPeer[]>(
          key,
          previous.filter((profile) => profile.id !== targetId)
        );
      }

      return { removed };
    },

    onError: (_err, _payload, context) => {
      // Swipes can overlap, so put back only the card that failed; a whole
      // snapshot would also resurrect cards swiped since (W24).
      for (const { key, card, index } of context?.removed ?? []) {
        queryClient.setQueryData<FlatmatesPeer[]>(key, (current) => {
          if (!current || current.some((p) => p.id === card.id)) return current;
          const next = [...current];
          next.splice(Math.min(index, next.length), 0, card);
          return next;
        });
      }
    },

    onSuccess: (result, payload) => {
      if (payload.action === "like" || payload.action === "super_like") {
        queryClient.invalidateQueries({ queryKey: ["incoming-likes"] });
        if (result.did_match) {
          queryClient.invalidateQueries({ queryKey: ["matches"] });
          queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      }
    },

    onSettled: () => {
      for (const key of getAllDeckKeys(queryClient)) {
        const left = queryClient.getQueryData<FlatmatesPeer[]>(key)?.length;
        if (left !== undefined && left <= REFILL_AT) void queryClient.invalidateQueries({ queryKey: key, exact: true });
      }
    }
  });
}
