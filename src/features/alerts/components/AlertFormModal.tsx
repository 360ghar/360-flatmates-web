import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

export interface AlertFormState {
  name: string;
  city: string;
  locality: string;
  priceMin: string;
  priceMax: string;
}

export function AlertFormModal({
  open,
  isEditing,
  form,
  onFormChange,
  isSaving,
  canSave,
  onClose,
  onSave
}: {
  open: boolean;
  isEditing: boolean;
  form: AlertFormState;
  onFormChange: (updater: (prev: AlertFormState) => AlertFormState) => void;
  isSaving: boolean;
  canSave: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Search Alert" : "Create Search Alert"}
      description="Kept in this browser only. We do not send notifications for it yet."
      onClose={onClose}
      footer={
        <>
          <Button variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={onSave}
            loading={isSaving}
            disabled={!canSave}
          >
            {isEditing ? "Save changes" : "Create alert"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input
          label="Alert name"
          placeholder="e.g. 1BHK in Koramangala under 15k"
          value={form.name}
          onChange={(e) =>
            onFormChange((prev) => ({ ...prev, name: e.target.value }))
          }
        />

        <div className="flex flex-col gap-2">
          <p className="text-label-md font-semibold text-ink">
            Filters
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="City"
              placeholder="Gurugram"
              value={form.city}
              onChange={(e) =>
                onFormChange((prev) => ({ ...prev, city: e.target.value }))
              }
            />
            <Input
              label="Locality"
              placeholder="DLF Phase 1"
              value={form.locality}
              onChange={(e) =>
                onFormChange((prev) => ({ ...prev, locality: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Min price (₹)"
              type="number"
              placeholder="10000"
              value={form.priceMin}
              onChange={(e) =>
                onFormChange((prev) => ({ ...prev, priceMin: e.target.value }))
              }
            />
            <Input
              label="Max price (₹)"
              type="number"
              placeholder="20000"
              value={form.priceMax}
              onChange={(e) =>
                onFormChange((prev) => ({ ...prev, priceMax: e.target.value }))
              }
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
