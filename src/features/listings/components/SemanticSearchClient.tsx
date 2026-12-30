import { userMessage } from "@/lib/api/errors";
import { useState, useMemo, useCallback, useEffect } from "react";
import { useQueryStates } from "nuqs";

import { useAuth } from "@/hooks/useAuth";
import { useInfiniteWebSearch } from "@/features/listings/hooks/useSearch";
import { useSaveSearch } from "@/features/listings/hooks/useSaveSearch";
import { searchPageParams } from "@/features/listings/lib/search-params";
import { propertyToListingCardProps } from "@/features/listings/lib/adapters";
import type { SearchFilters } from "@/lib/api/types";
import { SearchResults } from "./SearchResults";
import { LoadMoreRooms } from "./LoadMoreRooms";
import { type FilterSection } from "./FilterPanel";
import { type ListingCardData } from "./ListingCard";
import { SearchResultsSkeleton } from "@/features/listings/components/SearchResultsSkeleton";
import { PageBand, PageContainer } from "@/components/ui/Layout";
import { InlineError } from "@/components/ui/StateViews";
import { PaperMiniScene } from "@/components/paper/PaperMiniScene";

export default function SemanticSearchClient() {
  // A saved search opens this page with its text and amenities in the URL.
  const [initial] = useQueryStates({ q: searchPageParams.q, amenities: searchPageParams.amenities });
  const { user } = useAuth();
  const saveSearch = useSaveSearch();

  const [searchQuery, setSearchQuery] = useState(initial.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initial.q);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(initial.amenities);

  // Debounce the query so we don't fire a semantic search on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const filters: SearchFilters = useMemo(
    () => ({
      q: debouncedQuery || undefined,
      semantic_search: true,
      amenities: selectedAmenities.length > 0 ? selectedAmenities : undefined,
      limit: 20,
    }),
    [debouncedQuery, selectedAmenities]
  );

  const roomsQuery = useInfiniteWebSearch(filters);
  const { data: searchResults, isLoading, isError, error, refetch } = roomsQuery;

  const listings: ListingCardData[] = useMemo(
    () => (searchResults?.pages ?? []).flatMap((page) => page.results.map(propertyToListingCardProps)),
    [searchResults]
  );

  const filterSections: FilterSection[] = useMemo(
    () => [
      {
        id: "amenities",
        title: "Must-have amenities",
        hint: "Select amenities that are non-negotiable for you",
        options: [
          "WiFi",
          "Washing machine",
          "AC",
          "Parking",
          "Gym",
          "Power backup",
          "Cook",
          "Pets allowed",
        ].map((a) => ({
          value: a,
          label: a,
          selected: selectedAmenities.includes(a),
        })),
      },
    ],
    [selectedAmenities]
  );

  const handleFilterToggle = useCallback(
    (_sectionId: string, value: string) => {
      setSelectedAmenities((prev) =>
        prev.includes(value) ? prev.filter((a) => a !== value) : [...prev, value]
      );
    },
    []
  );

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedAmenities([]);
  }, []);

  const band = (
    <PageBand
      title="Describe your ideal home"
      description="Type it the way you would say it, like a quiet room near Koramangala under ₹15,000 with vegetarian flatmates."
      aside={<PaperMiniScene prop="magnifier" />}
    />
  );

  if (isLoading) {
    return (
      <>
        {band}
        <PageContainer className="py-8">
          <SearchResultsSkeleton />
        </PageContainer>
      </>
    );
  }

  return (
    <>
      {band}
      <PageContainer className="page-fade py-8">
        {isError && !searchResults ? (
          <InlineError
            title="Could not load rooms"
            description={userMessage(error, "Check your connection and try again.")}
            onRetry={() => refetch()}
          />
        ) : (
          <SearchResults
            listings={listings}
            filters={filterSections}
            resultCount={searchResults?.pages[0]?.total ?? listings.length}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            onFilterToggle={handleFilterToggle}
            onClearFilters={handleClearFilters}
            onApplyFilters={() => refetch()}
            loadMore={<LoadMoreRooms query={roomsQuery} />}
            onSaveSearch={
              // The Saved searches page needs a sign-in.
              user
                ? () => saveSearch({ q: searchQuery || undefined, semantic_search: true, amenities: filters.amenities })
                : undefined
            }
          />
        )}
      </PageContainer>
    </>
  );
}
