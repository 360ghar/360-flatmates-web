import { Trash2, Search, Pencil, Copy, Bell, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { filtersSummary } from "@/features/listings/lib/search-params";
import type { SearchFilters, SavedSearch } from "@/lib/api/types";

export function SavedSearchRow({
  search,
  isRenaming,
  renameValue,
  onRenameValueChange,
  onCommitRename,
  onCancelRename,
  onBeginRename,
  onRerun,
  rerunDisabled,
  onClone,
  onSaveAsAlert,
  onRequestDelete,
  renamePending,
  clonePending,
  cloneIsThisRow,
  deletePending,
  deleteIsThisRow
}: {
  search: SavedSearch;
  isRenaming: boolean;
  renameValue: string;
  onRenameValueChange: (value: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onBeginRename: (id: number, currentName: string) => void;
  onRerun: (filters: SearchFilters) => void;
  rerunDisabled: boolean;
  onClone: (id: number) => void;
  onSaveAsAlert: (filters: SearchFilters) => void;
  onRequestDelete: (id: number) => void;
  renamePending: boolean;
  clonePending: boolean;
  cloneIsThisRow: boolean;
  deletePending: boolean;
  deleteIsThisRow: boolean;
}) {
  const summary = filtersSummary(search.filters);

  return (
    <Card
      as="li"
      className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1">
        {isRenaming ? (
          <Input
            aria-label={`Rename saved search ${search.name}`}
            value={renameValue}
            autoFocus
            onChange={(e) => onRenameValueChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onCommitRename();
              } else if (e.key === "Escape") {
                e.preventDefault();
                onCancelRename();
              }
            }}
            className="max-w-xs"
          />
        ) : (
          <h2 className="text-body-lg font-semibold text-ink">{search.name}</h2>
        )}
        {summary ? <p className="mt-1 text-body-md text-ink-2">{summary}</p> : null}
        {search.alert_enabled ? <Badge tone="success" className="mt-1">Alert on</Badge> : null}
        {search.new_results_count !== undefined && search.new_results_count > 0 && (
          <p className="text-caption text-accent mt-1">
            {search.new_results_count} new results
          </p>
        )}
      </div>
      <div
        className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1 sm:w-auto"
        role="group"
        aria-label={`Actions for ${search.name}`}
      >
        {isRenaming ? (
          <>
            <Button
              variant="icon"
              size="icon"
              aria-label="Confirm rename"
              disabled={!renameValue.trim() || renamePending}
              loading={renamePending}
              onClick={onCommitRename}
            >
              <Check aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="icon"
              size="icon"
              aria-label="Cancel rename"
              disabled={renamePending}
              onClick={onCancelRename}
            >
              <X aria-hidden="true" className="h-4 w-4 text-ink-3" />
            </Button>
          </>
        ) : (
          <>
            <Button
              size="compact"
              className="max-[389px]:w-full max-sm:mr-auto"
              leadingIcon={<Search aria-hidden="true" className="h-4 w-4" />}
              aria-label={`Run search: ${search.name}`}
              disabled={rerunDisabled}
              onClick={() => onRerun(search.filters)}
            >
              Run search
            </Button>
            <Button
              variant="icon"
              size="icon"
              aria-label={`Rename saved search: ${search.name}`}
              onClick={() => onBeginRename(search.id, search.name)}
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="icon"
              size="icon"
              aria-label={`Duplicate saved search: ${search.name}`}
              onClick={() => onClone(search.id)}
              disabled={clonePending}
              loading={clonePending && cloneIsThisRow}
            >
              <Copy aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="icon"
              size="icon"
              aria-label={`Create alert from saved search: ${search.name}`}
              onClick={() => onSaveAsAlert(search.filters)}
            >
              <Bell aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="icon"
              size="icon"
              aria-label={`Delete saved search: ${search.name}`}
              onClick={() => onRequestDelete(search.id)}
              loading={deletePending && deleteIsThisRow}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
