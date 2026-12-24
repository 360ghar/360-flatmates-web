import { useEffect, useEffectEvent, useMemo, useRef } from "react";

import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents
} from "react-leaflet";
import type L from "leaflet";
import type { MapPin } from "@/lib/api/types";
import type { MapBounds } from "@/features/explore/store";
import { cn } from "@/components/ui/component-utils";
import { createPinIcon } from "@/features/explore/lib/map-icons";
import { MapFilterBar, MapZoomControls } from "./MapControls";
import "leaflet/dist/leaflet.css";

// ── Props ──────────────────────────────────────────────────────

export interface MapViewProps {
  /** Individual pin data from the API */
  pins: MapPin[];
  /** Active filter labels displayed as chips */
  filters?: string[];
  /** Initial map center [lat, lng] */
  center?: [number, number];
  /** Initial zoom level */
  zoom?: number;
  /** Called when a pin is selected (shows detail card, does not navigate) */
  onPinSelect?: (pin: MapPin) => void;
  /** Called when filters button is clicked */
  onFilterClick?: () => void;
  /** Called when the map viewport changes (pan/zoom) */
  onViewportChange?: (bounds: MapBounds, zoom: number) => void;
  /** Called when the locate-me button is clicked */
  onLocate?: () => void;
  /** True while viewport listings are being (re)fetched; shows a non-blocking indicator */
  isFetching?: boolean;
  /** HTML class overrides */
  className?: string;
}

// ── Default center: New Delhi (matches map-store) ──────────────

import { DEFAULT_CENTER as DEFAULT_CENTER_OBJECT } from "@/features/explore/store";
const DEFAULT_CENTER: [number, number] = [DEFAULT_CENTER_OBJECT.lat, DEFAULT_CENTER_OBJECT.lng];
const DEFAULT_ZOOM = 12;

// ── Map event handler component ────────────────────────────────

function MapEventHandler({
  onViewportChange
}: {
  onViewportChange?: (bounds: MapBounds, zoom: number) => void;
}) {
  const map = useMap();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear any pending debounce timer on unmount so a fired callback can't run
  // against a torn-down map (avoids a setState-after-unmount / stale-closure leak).
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useMapEvents({
    moveend: () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const bounds = map.getBounds();
        const zoom = map.getZoom();
        onViewportChange?.(
          {
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest()
          },
          zoom
        );
      }, 300);
    }
  });

  return null;
}

// ── Center/zoom sync: MapContainer only reads center/zoom on mount, so an
//   external change (locate-me, profile-city seed) needs an explicit setView.
//   Reduced motion jumps instead of flying.
function MapCenterSync({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  const mountedRef = useRef(false);

  useEffect(() => {
    // Mount is already correct: MapContainer initialised from these props.
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    // The map's own pan/zoom flows back here through the store: skip a view it already shows.
    if (map.getZoom() === zoom && map.getCenter().distanceTo(center) < 50) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      map.setView(center, zoom, { animate: false });
    } else {
      map.flyTo(center, zoom, { duration: 0.5 });
    }
    // Compare by value: the parent builds a fresh tuple every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, center[0], center[1], zoom]);

  return null;
}

// ── Main MapView Component ─────────────────────────────────────

export function MapView({
  pins,
  filters = [],
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  onPinSelect,
  onFilterClick,
  onViewportChange,
  onLocate,
  isFetching = false,
  className
}: MapViewProps) {
  // Night styling is a CSS filter on the tile pane (globals.css), so one tile set serves both themes.
  const tileUrl = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const attribution =
    import.meta.env.VITE_MAP_TILE_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  // Memoize icons to avoid re-creation on every render
  const pinIconMap = useMemo(() => {
    const map = new Map<number, L.DivIcon>();
    for (const pin of pins) {
      map.set(pin.id, createPinIcon(pin));
    }
    return map;
  }, [pins]);

  /* ----- Keyboard a11y: activate a pin with Enter/Space -----
   * Leaflet divIcons are mounted outside React's render tree, so React's
   * synthetic onKeyDown doesn't reach them. We delegate via a single
   * container-level keydown listener that checks for our `data-*` hooks
   * added in the icon HTML and forwards Enter / Space as a click. */
  const containerRef = useRef<HTMLDivElement>(null);
  const handleContainerKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const root = containerRef.current;
    if (!root) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    const active = document.activeElement as HTMLElement | null;
    if (!active || !root.contains(active)) return;
    const pinId = active.getAttribute("data-pin-id");
    if (pinId !== null) {
      event.preventDefault();
      const numericId = Number(pinId);
      const pin = pins.find((p) => p.id === numericId);
      if (pin) onPinSelect?.(pin);
    }
  });
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    root.addEventListener("keydown", handleContainerKeyDown);
    return () => root.removeEventListener("keydown", handleContainerKeyDown);
  }, []);

  return (
    <section
      className={cn(
        "relative flex flex-1 flex-col overflow-hidden bg-surface-soft",
        className
      )}
    >

      <MapFilterBar filters={filters} onFilterClick={onFilterClick} />

      {/* Map */}
      <div ref={containerRef} className="relative flex-1">
        <MapContainer
          center={center}
          zoom={zoom}
          className="h-full w-full"
          aria-label="Map of listings in the current area"
          zoomControl={false}
          attributionControl={true}
          scrollWheelZoom={true}
          style={{ height: "100%" }}
        >
          <TileLayer attribution={attribution} url={tileUrl} />
          <MapEventHandler onViewportChange={onViewportChange} />
          <MapZoomControls onLocate={onLocate} />
          <MapCenterSync center={center} zoom={zoom} />

          {/* Pin markers */}
          {pins.map((pin) => (
            <Marker
              key={`pin-${pin.id}`}
              position={[pin.lat, pin.lng]}
              icon={pinIconMap.get(pin.id)!}
              // The tag inside the icon is the button; a focusable Leaflet wrapper would nest two.
              keyboard={false}
              eventHandlers={{
                click: () => onPinSelect?.(pin)
              }}
            />
          ))}
        </MapContainer>

        <p className="paper-grain pointer-events-none absolute left-3 top-3 z-[1000] rounded-cut-md bg-paper-3 px-3 py-1.5 text-label-md text-ink shadow-xs sm:left-4 sm:top-4">
          <span className="tabular">{pins.length}</span> {pins.length === 1 ? "place" : "places"} in view
          {isFetching ? <span className="text-ink-3"> · updating</span> : null}
        </p>
      </div>
    </section>
  );
}
