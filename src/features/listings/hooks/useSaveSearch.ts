import { useCreateSavedSearch } from "@/features/listings/hooks/useSearch";
import { savedSearchName } from "@/features/listings/lib/search-params";
import type { SearchFilters } from "@/lib/api/types";
import { uiStore } from "@/lib/stores/ui-store";

/** Save the current filters in this browser and say so. */
export function useSaveSearch() {
  const { mutate } = useCreateSavedSearch();
  return (filters: SearchFilters) =>
    mutate(
      { name: savedSearchName(filters), filters },
      {
        onSuccess: () =>
          uiStore.getState().pushToast({
            type: "success",
            title: "Search saved",
            description: "Kept in this browser only. Find it under Saved searches."
          }),
        onError: () =>
          uiStore.getState().pushToast({
            type: "error",
            title: "Could not save the search",
            description: "This browser did not allow it."
          })
      }
    );
}
