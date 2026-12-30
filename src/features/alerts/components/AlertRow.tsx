import { Bell, BellOff, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { filtersSummary } from "@/features/listings/lib/search-params";
import type { SearchAlert } from "@/lib/api/types";

export function AlertRow({
  alert,
  onEdit,
  onTogglePause,
  togglePending,
  onRequestDelete,
  deletePending,
  deleteIsThisRow
}: {
  alert: SearchAlert;
  onEdit: (alert: SearchAlert) => void;
  onTogglePause: (alert: SearchAlert) => void;
  togglePending: boolean;
  onRequestDelete: (id: number) => void;
  deletePending: boolean;
  deleteIsThisRow: boolean;
}) {
  const summary = filtersSummary(alert.filters);

  return (
    <Card as="li" className="flex items-center justify-between gap-4 p-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-body-lg font-semibold text-ink">{alert.name}</h2>
        {summary ? <p className="mt-1 text-body-md text-ink-2">{summary}</p> : null}
        <Badge tone={alert.enabled ? "success" : "neutral"} className="mt-1">{alert.enabled ? "Active" : "Paused"}</Badge>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="icon"
          size="icon"
          aria-label={`Edit alert: ${alert.name}`}
          onClick={() => onEdit(alert)}
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </Button>
        <Button
          variant="icon"
          size="icon"
          aria-label={alert.enabled ? `Pause alert: ${alert.name}` : `Resume alert: ${alert.name}`}
          onClick={() => onTogglePause(alert)}
          loading={togglePending}
        >
          {alert.enabled ? (
            <BellOff aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Bell aria-hidden="true" className="h-4 w-4" />
          )}
        </Button>
        <Button
          variant="icon"
          size="icon"
          aria-label={`Delete alert: ${alert.name}`}
          onClick={() => onRequestDelete(alert.id)}
          loading={deletePending && deleteIsThisRow}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
}
