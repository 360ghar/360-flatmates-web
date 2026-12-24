import { createStore } from "zustand/vanilla";

export interface MapViewport {
  lat: number;
  lng: number;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface MapStoreState {
  center: MapViewport;
  zoom: number;
  /** True once the Explore page has seeded the viewport from the user's city. */
  hasSeededCenter: boolean;
  setCenter: (center: MapViewport) => void;
  setZoom: (zoom: number) => void;
  /** Mark the center as seeded so we stop overwriting the user's pan/zoom. */
  markCenterSeeded: () => void;
}

export const DEFAULT_CENTER: MapViewport = { lat: 28.4595, lng: 77.0266 }; // Gurgaon (primary market)
const DEFAULT_ZOOM = 12;

export const mapStore = createStore<MapStoreState>()((set) => ({
  center: DEFAULT_CENTER,
  zoom: DEFAULT_ZOOM,
  hasSeededCenter: false,

  setCenter: (center) =>
    set((state) => (state.center.lat === center.lat && state.center.lng === center.lng ? state : { center })),
  setZoom: (zoom) =>
    set((state) => (state.zoom === zoom ? state : { zoom })),

  markCenterSeeded: () => set({ hasSeededCenter: true })
}));
