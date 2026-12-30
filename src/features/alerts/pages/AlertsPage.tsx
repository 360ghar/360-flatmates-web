import { useState, useCallback, useEffect } from "react";
import { Page, PageHeader } from "@/components/ui/Layout";
import { useLocation, useNavigate } from "react-router";
import { Plus } from "lucide-react";
import { useSearchAlerts, useCreateSearchAlert, useUpdateSearchAlert, useDeleteSearchAlert } from "@/features/listings/hooks/useSearch";
import { uiStore } from "@/lib/stores/ui-store";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AsyncView, EmptyState, InlineError } from "@/components/ui/StateViews";
import { AlertCardSkeleton } from "@/features/alerts/components/AlertCardSkeleton";
import type { SearchAlertCreate, SearchFilters } from "@/lib/api/types";
import { AlertRow } from "@/features/alerts/components/AlertRow";
import { AlertFormModal, type AlertFormState } from "@/features/alerts/components/AlertFormModal";
import { buildFilters, EMPTY_FORM, formFromFilters } from "@/features/alerts/lib/alert-form";

export function AlertsPage() {
  const { data: alerts, isLoading, error, refetch } = useSearchAlerts();
  const createAlert = useCreateSearchAlert();
  const updateAlert = useUpdateSearchAlert();
  const deleteAlert = useDeleteSearchAlert();
  const navigate = useNavigate();
  // A saved search hands its filters over in the history entry: the page opens with the create form filled in.
  const seedFilters = (useLocation().state as { seedFilters?: SearchFilters } | null)?.seedFilters;
  const [showCreateModal, setShowCreateModal] = useState(seedFilters !== undefined);
  const [createForm, setCreateForm] = useState<AlertFormState>(() => formFromFilters("", seedFilters ?? {}));
  // The filters the open form started from: it shows only some of them, and must keep the rest.
  const [baseFilters, setBaseFilters] = useState<SearchFilters>(seedFilters ?? {});
  const [editingId, setEditingId] = useState<number | null>(null);

  // Confirmation modal for delete
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const confirmTarget = alerts?.find((a) => a.id === confirmDeleteId) ?? null;

  // Used once: a reload keeps the history entry and must not open the form again.
  useEffect(() => {
    if (seedFilters) navigate("/alerts", { replace: true, state: null });
  }, [seedFilters, navigate]);

  const openCreate = useCallback(() => {
    setEditingId(null);
    setCreateForm(EMPTY_FORM);
    setBaseFilters({});
    setShowCreateModal(true);
  }, []);

  const closeCreate = useCallback(() => {
    setShowCreateModal(false);
    setEditingId(null);
  }, []);

  const handleEdit = useCallback((alert: NonNullable<typeof alerts>[number]) => {
    setEditingId(alert.id);
    setCreateForm(formFromFilters(alert.name, alert.filters));
    setBaseFilters(alert.filters);
    setShowCreateModal(true);
  }, []);

  const handleSave = useCallback(() => {
    if (!createForm.name.trim()) return;

    const payload: SearchAlertCreate = {
      name: createForm.name.trim(),
      filters: buildFilters(createForm, baseFilters),
    };

    if (editingId !== null) {
      updateAlert.mutate(
        { id: editingId, payload },
        {
          onSuccess: () => {
            uiStore.getState().pushToast({
              type: "success",
              title: "Alert updated",
            });
            closeCreate();
          },
          onError: () => {
            uiStore.getState().pushToast({
              type: "error",
              title: "Could not update alert",
            });
          },
        }
      );
    } else {
      createAlert.mutate(payload, {
        onSuccess: () => {
          uiStore.getState().pushToast({
            type: "success",
            title: "Alert created",
          });
          closeCreate();
        },
        onError: () => {
          uiStore.getState().pushToast({
            type: "error",
            title: "Could not create alert",
          });
        },
      });
    }
  }, [createForm, baseFilters, createAlert, updateAlert, editingId, closeCreate]);

  const isSaving = createAlert.isPending || updateAlert.isPending;
  const canSave = createForm.name.trim().length > 0;

  return (
    <Page width="default">
      <PageHeader
        title="Search alerts"
        description="Kept in this browser only. We do not send notifications for them yet."
        actions={
          <Button size="compact" leadingIcon={<Plus aria-hidden="true" className="h-4 w-4" />} onClick={openCreate}>
            New alert
          </Button>
        }
      />

      <AsyncView
        data={alerts ?? []}
        isLoading={isLoading}
        error={error}
        isEmpty={(data) => data.length === 0}
        loading={<AlertCardSkeleton count={3} />}
        errorView={
          <InlineError
              title="Could not load alerts"
              description="Please retry. Your alert settings were not changed."
              actionLabel="Retry"
              onRetry={() => refetch()} />
        }
        empty={
          <EmptyState
            title="No alerts yet"
            description="Alerts are kept in this browser only. We do not send notifications for them yet."
            scene="bell"
            actionLabel="Create alert"
            onAction={openCreate}
          />
        }
        onRetry={() => refetch()}
      >
        {(data) => (
          <ul className="flex flex-col gap-3" aria-label="Search alerts">
            {data.map((alert) => (
              <AlertRow
                key={alert.id}
                alert={alert}
                onEdit={handleEdit}
                onTogglePause={(a) => {
                  updateAlert.mutate(
                    { id: a.id, payload: { enabled: !a.enabled } },
                    {
                      onSuccess: () => {
                        uiStore.getState().pushToast({
                          type: "success",
                          title: a.enabled ? "Alert disabled" : "Alert enabled",
                        });
                      },
                      onError: () => {
                        uiStore.getState().pushToast({
                          type: "error",
                          title: "Could not update alert",
                        });
                      },
                    }
                  );
                }}
                togglePending={updateAlert.isPending}
                onRequestDelete={setConfirmDeleteId}
                deletePending={deleteAlert.isPending}
                deleteIsThisRow={confirmDeleteId === alert.id}
              />
            ))}
          </ul>
        )}
      </AsyncView>

      {/* Create / edit alert modal */}
      <AlertFormModal
        open={showCreateModal}
        isEditing={editingId !== null}
        form={createForm}
        onFormChange={setCreateForm}
        isSaving={isSaving}
        canSave={canSave}
        onClose={closeCreate}
        onSave={handleSave}
      />

      {/* Delete confirmation modal */}
      <Modal
        open={confirmDeleteId !== null}
        title="Delete this alert?"
        description={confirmTarget ? `"${confirmTarget.name}" will be removed from this browser.` : "This alert will be permanently removed."}
        onClose={() => setConfirmDeleteId(null)}
        footer={
          <>
            <Button variant="tertiary" onClick={() => setConfirmDeleteId(null)}>
              Keep it
            </Button>
            <Button variant="destructive"
              
              loading={deleteAlert.isPending}
              onClick={() => {
                if (confirmDeleteId !== null) {
                  deleteAlert.mutate(confirmDeleteId, {
                    onSuccess: () => {
                      uiStore.getState().pushToast({
                        type: "success",
                        title: "Alert deleted",
                      });
                    },
                    onError: () => {
                      uiStore.getState().pushToast({
                        type: "error",
                        title: "Could not delete alert",
                      });
                    },
                    onSettled: () => {
                      setConfirmDeleteId(null);
                    },
                  });
                }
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
