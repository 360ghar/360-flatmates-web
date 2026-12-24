import { useNavigate } from "react-router";
import { Page, PageHeader } from "@/components/ui/Layout";
import { useState, useCallback } from "react";
import { useSavedSearches, useDeleteSavedSearch, useCreateSavedSearch, useUpdateSavedSearch } from "@/features/listings/hooks/useSearch";
import { useCities } from "@/hooks/queries/useCatalogs";
import { savedSearchPath } from "@/features/listings/lib/search-params";
import { uiStore } from "@/lib/stores/ui-store";
import type { SearchFilters } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AsyncView, EmptyState, InlineError } from "@/components/ui/StateViews";
import { SavedSearchCardSkeleton } from "@/features/alerts/components/SavedSearchCardSkeleton";
import { SavedSearchRow } from "@/features/alerts/components/SavedSearchRow";

export function SavedSearchesPage() {
  const navigate = useNavigate();
  const { data: savedSearches, isLoading, error, refetch } = useSavedSearches();
  const deleteSavedSearch = useDeleteSavedSearch();
  const createSavedSearch = useCreateSavedSearch();
  const updateSavedSearch = useUpdateSavedSearch();
  const { data: cities, isLoading: citiesLoading } = useCities();
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [pendingCloneId, setPendingCloneId] = useState<number | null>(null);

  // Confirmation modal state
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const confirmTarget = savedSearches?.find((s) => s.id === confirmDeleteId) ?? null;

  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const beginRename = useCallback((id: number, currentName: string) => {
    setRenamingId(id);
    setRenameValue(currentName);
  }, []);

  const cancelRename = useCallback(() => {
    setRenamingId(null);
    setRenameValue("");
  }, []);

  const commitRename = useCallback(() => {
    if (renamingId === null || updateSavedSearch.isPending) return;
    const trimmed = renameValue.trim();
    const target = savedSearches?.find((s) => s.id === renamingId);
    if (!trimmed || !target || target.name === trimmed) {
      cancelRename();
      return;
    }
    updateSavedSearch.mutate(
      {
        id: renamingId,
        payload: { name: trimmed }
      },
      {
        onSuccess: () => {
          uiStore.getState().pushToast({
            type: "success",
            title: "Saved search renamed"
          });
          cancelRename();
        },
        onError: () => {
          uiStore.getState().pushToast({
            type: "error",
            title: "Could not rename saved search"
          });
        }
      }
    );
  }, [renamingId, renameValue, savedSearches, updateSavedSearch, cancelRename]);

  const handleClone = useCallback(
    (id: number) => {
      const target = savedSearches?.find((s) => s.id === id);
      if (!target) return;
      const clonedName = `${target.name} (Copy)`;
      setPendingCloneId(id);
      createSavedSearch.mutate(
        {
          name: clonedName,
          filters: target.filters,
          alert_enabled: false
        },
        {
          onSuccess: () => {
            uiStore.getState().pushToast({
              type: "success",
              title: "Saved search duplicated"
            });
          },
          onError: () => {
            uiStore.getState().pushToast({
              type: "error",
              title: "Could not duplicate saved search"
            });
          },
          onSettled: () => {
            setPendingCloneId(null);
          }
        }
      );
    },
    [savedSearches, createSavedSearch]
  );

  const handleSaveAsAlert = useCallback(
    (filters: SearchFilters) => {
      const params = new URLSearchParams();
      params.set("seedOpen", "1");
      if (filters.city) params.set("seedCity", filters.city);
      if (filters.locality) params.set("seedLocality", filters.locality);
      if (filters.price_min !== undefined) {
        params.set("seedPriceMin", String(filters.price_min));
      }
      if (filters.price_max !== undefined) {
        params.set("seedPriceMax", String(filters.price_max));
      }
      navigate(`/alerts?${params.toString()}`);
    },
    [navigate]
  );

  const handleDelete = useCallback(
    (id: number) => {
      setPendingDeleteId(id);
      deleteSavedSearch.mutate(id, {
        onSuccess: () => {
          uiStore.getState().pushToast({
            type: "success",
            title: "Saved search deleted"
          });
        },
        onError: () => {
          uiStore.getState().pushToast({
            type: "error",
            title: "Could not delete saved search"
          });
        },
        onSettled: () => {
          setPendingDeleteId(null);
          setConfirmDeleteId(null);
        }
      });
    },
    [deleteSavedSearch]
  );

  const handleRerun = useCallback(
    (filters: SearchFilters) => {
      const path = savedSearchPath(filters, cities);
      if (filters.city && !/[?&]city=/.test(path)) {
        uiStore.getState().pushToast({
          type: "info",
          title: `Could not apply the city ${filters.city}`,
          description: "Pick a city on the search page."
        });
      }
      navigate(path);
    },
    [navigate, cities]
  );

  // TODO(edit-filters): Add an "Edit filters" action that opens a re-filter
  // modal pre-populated from the saved search. This requires reusing the
  // search filter panel and a PATCH on the saved-search endpoint with the
  // new filters object. Tracked for a follow-up.

  return (
    <Page width="default">
      <PageHeader title="Saved searches" description="Run a search again in one tap. Kept in this browser only." />

      <AsyncView
        data={savedSearches ?? []}
        isLoading={isLoading}
        error={error}
        isEmpty={(data) => data.length === 0}
        loading={<SavedSearchCardSkeleton count={4} />}
        errorView={
          <InlineError
              title="Could not load saved searches"
              description="Your saved searches are still here. Retry to load them again."
              actionLabel="Retry"
              onRetry={() => refetch()} />
        }
        empty={
          <EmptyState
            title="No saved searches yet"
            description="Save a search from the search results page to revisit it later."
            scene="magnifier"
            actionLabel="Start searching"
            onAction={() => navigate("/search")}
          />
        }
        onRetry={() => refetch()}
      >
        {(data) => (
          <ul className="flex flex-col gap-3" aria-label="Saved searches">
            {data.map((search) => (
              <SavedSearchRow
                key={search.id}
                search={search}
                isRenaming={renamingId === search.id}
                renameValue={renameValue}
                onRenameValueChange={setRenameValue}
                onCommitRename={commitRename}
                onCancelRename={cancelRename}
                onBeginRename={beginRename}
                onRerun={handleRerun}
                rerunDisabled={citiesLoading}
                onClone={handleClone}
                onSaveAsAlert={handleSaveAsAlert}
                onRequestDelete={setConfirmDeleteId}
                renamePending={updateSavedSearch.isPending}
                clonePending={createSavedSearch.isPending}
                cloneIsThisRow={pendingCloneId === search.id}
                deletePending={deleteSavedSearch.isPending}
                deleteIsThisRow={pendingDeleteId === search.id}
              />
            ))}
          </ul>
        )}
      </AsyncView>

      {/* Delete confirmation modal */}
      <Modal
        open={confirmDeleteId !== null}
        title="Delete saved search?"
        description={confirmTarget ? `"${confirmTarget.name}" will be permanently removed. This cannot be undone.` : "This saved search will be permanently removed."}
        onClose={() => {
          if (!deleteSavedSearch.isPending) setConfirmDeleteId(null);
        }}
        footer={
          <>
            <Button
              variant="tertiary"
              disabled={deleteSavedSearch.isPending}
              onClick={() => setConfirmDeleteId(null)}
            >
              Keep it
            </Button>
            <Button
              variant="destructive"
              loading={deleteSavedSearch.isPending}
              onClick={() => {
                if (confirmDeleteId !== null) handleDelete(confirmDeleteId);
              }}
            >
              Delete
            </Button>
          </>
        }
      />
    </Page>
  );
}
