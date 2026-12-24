import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { userMessage } from "@/lib/api/errors";

/** The button under a list of rooms that fetches the next page. Shows nothing on the last page. */
export function LoadMoreRooms({ query }: { query: UseInfiniteQueryResult }) {
  if (!query.hasNextPage) return null;
  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      {query.isFetchNextPageError ? (
        <p role="alert" className="text-body-sm text-danger">
          {userMessage(query.error, "Could not load more rooms.")}
        </p>
      ) : null}
      <Button
        variant="secondary"
        size="compact"
        loading={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
      >
        {query.isFetchNextPageError ? "Try again" : "Load more rooms"}
      </Button>
    </div>
  );
}
