import { type HTMLAttributes, type ReactNode, useState, useCallback } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FilterPanel, type FilterSection } from "./FilterPanel";
import type { ListingCardData } from "./ListingCard";
import { ListingGrid } from "./ListingGrid";
import { BottomSheet } from "@/components/ui/Modal";
import { cn } from "@/components/ui/component-utils";

export interface SearchResultsProps extends HTMLAttributes<HTMLElement> {
  listings: ListingCardData[];
  filters: FilterSection[];
  resultCount?: number;
  /** The button that fetches the next page, shown under the grid. */
  loadMore?: ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onFilterToggle?: (sectionId: string, value: string) => void;
  onClearFilters?: () => void;
  onApplyFilters?: () => void;
  onSaveSearch?: () => void;
}

export function SearchResults({
  listings,
  filters,
  resultCount = listings.length,
  loadMore,
  searchValue,
  onSearchChange,
  onFilterToggle,
  onClearFilters,
  onApplyFilters,
  onSaveSearch,
  className,
  ...props
}: SearchResultsProps) {
  // Mobile filter sheet
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const handleMobileApply = useCallback(() => {
    setMobileFiltersOpen(false);
    onApplyFilters?.();
  }, [onApplyFilters]);

  return (
    <section className={cn("grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]", className)} {...props}>
      <FilterPanel
        className="hidden lg:flex"
        sections={filters}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        onApply={onApplyFilters}
        onClear={onClearFilters}
        onFilterToggle={onFilterToggle}
      />
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p
            className="text-body-md tabular-nums text-ink-2"
            aria-live="polite"
            aria-atomic="true"
          >
            {resultCount} {resultCount === 1 ? "room" : "rooms"}
          </p>
          <div className="flex items-center gap-2">
            <Button
              className="lg:hidden"
              leadingIcon={<SlidersHorizontal aria-hidden="true" className="h-4 w-4" />}
              size="compact"
              variant="secondary"
              onClick={() => setMobileFiltersOpen(true)}
            >
              Filters
            </Button>
          </div>
        </div>
        <ListingGrid
          listings={listings}
          onClearFilters={onClearFilters}
          emptyTitle="Nothing matches that yet"
          emptyDescription="Try describing it differently, or clear the amenities."
        />

        {loadMore}

        {onSaveSearch && (
          <div className="mt-6 flex items-center justify-center">
            <Button onClick={onSaveSearch}>Save this search</Button>
          </div>
        )}
      </div>

      {/* Mobile filter sheet */}
      <BottomSheet
        open={mobileFiltersOpen}
        title="Filters"
        onClose={() => setMobileFiltersOpen(false)}
      >
        <FilterPanel
          sections={filters}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          onFilterToggle={onFilterToggle}
          onClear={onClearFilters}
          onApply={handleMobileApply}
        />
      </BottomSheet>
    </section>
  );
}
