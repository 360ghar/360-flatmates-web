import { describe, it, expect, beforeEach } from "vitest";
import { mapStore } from "@/features/explore/store";

describe("mapStore", () => {
  beforeEach(() => {
    mapStore.setState(mapStore.getInitialState());
  });

  it("should have correct initial state", () => {
    const state = mapStore.getState();
    // The default map center has shifted from New Delhi to Gurgaon since
    // Gurgaon is the platform's primary market and the Explore page now also
    // re-seeds the viewport from the user's profile city on first load.
    expect(state.center).toEqual({ lat: 28.4595, lng: 77.0266 });
    expect(state.zoom).toBe(12);
    expect(state.hasSeededCenter).toBe(false);
  });

  it("markCenterSeeded flips hasSeededCenter to true", () => {
    mapStore.getState().markCenterSeeded();
    expect(mapStore.getState().hasSeededCenter).toBe(true);
  });

  it("setCenter updates center coordinates", () => {
    mapStore.getState().setCenter({ lat: 19.076, lng: 72.8777 });
    expect(mapStore.getState().center).toEqual({ lat: 19.076, lng: 72.8777 });
  });

  it("setZoom updates zoom level", () => {
    mapStore.getState().setZoom(15);
    expect(mapStore.getState().zoom).toBe(15);
  });
});
