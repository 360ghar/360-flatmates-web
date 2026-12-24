import type { QueryClient } from "@tanstack/react-query";
import { bootstrapOptions } from "@/hooks/queries/useBootstrap";
import { myPropertiesOptions } from "@/features/listings/hooks/useProperties";
import { myProfileOptions } from "@/hooks/queries/useProfiles";
import { swipeDeckOptions } from "@/features/swipe/hooks/useSwipes";
import { matchesOptions } from "@/features/matches/hooks/useMatches";
import { catalogsOptions } from "@/hooks/queries/useCatalogs";

/** Only queries whose key the target page (or its shell) reads. */
const ROUTE_PREFETCH_MAP: Record<string, ((qc: QueryClient) => Promise<void>)[]> = {
  "/home": [(qc) => qc.prefetchQuery(bootstrapOptions), (qc) => qc.prefetchQuery(myProfileOptions)],
  "/swipe": [(qc) => qc.prefetchQuery(swipeDeckOptions())],
  "/likes": [(qc) => qc.prefetchQuery(matchesOptions)],
  "/explore": [(qc) => qc.prefetchQuery(catalogsOptions)],
  "/manage": [(qc) => qc.prefetchQuery(myPropertiesOptions)],
  "/profile": [(qc) => qc.prefetchQuery(myProfileOptions)],
  "/search": [(qc) => qc.prefetchQuery(catalogsOptions)]
};

interface NetworkConnection {
  saveData?: boolean;
  effectiveType?: "2g" | "3g" | "4g" | "slow-2g";
  addEventListener?: (type: string, listener: EventListener) => void;
  removeEventListener?: (type: string, listener: EventListener) => void;
}

function getConnection(): NetworkConnection | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & {
    connection?: NetworkConnection;
    mozConnection?: NetworkConnection;
    webkitConnection?: NetworkConnection;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

/**
 * Returns true if the current connection is too slow/expensive to justify
 * a speculative route prefetch. We bail on save-data mode and on any
 * connection slower than 4g (which includes 2g, 3g, and slow-2g).
 */
export function shouldPrefetch(): boolean {
  const conn = getConnection();
  if (!conn) return true;
  if (conn.saveData) return false;
  if (conn.effectiveType && conn.effectiveType !== "4g") return false;
  return true;
}

export async function prefetchRouteQueries(
  queryClient: QueryClient,
  pathname: string
): Promise<void> {
  if (!shouldPrefetch()) return;
  // prefetchQuery never rejects; a failed load runs again when the page mounts.
  await Promise.all((ROUTE_PREFETCH_MAP[pathname] ?? []).map((prefetch) => prefetch(queryClient)));
}
