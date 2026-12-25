import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { clampLat, radiusForZoom, wrapLng } from "@/features/explore/hooks/useMapView";

// W6 regression: radius follows the zoom level instead of a fixed 10 km.
describe("radiusForZoom", () => {
  it("shrinks as the map zooms in and stays within 1..100 km", () => {
    expect(radiusForZoom(10, 28.6)).toBeGreaterThan(radiusForZoom(14, 28.6));
    expect(radiusForZoom(3, 28.6)).toBe(100);
    expect(radiusForZoom(19, 28.6)).toBe(1);
    expect(radiusForZoom(undefined)).toBe(10);
  });
});

// The backend answers 422 outside lat -90..90 and lng -180..180.
describe("map centre in the backend range", () => {
  it("wraps a longitude past the date line and keeps one inside the range", () => {
    expect(wrapLng(77.59)).toBe(77.59);
    expect(wrapLng(190)).toBeCloseTo(-170);
    expect(wrapLng(-190)).toBeCloseTo(170);
    expect(wrapLng(540)).toBeCloseTo(-180);
    expect(wrapLng(180)).toBe(180);
  });

  it("clamps a latitude", () => {
    expect(clampLat(95)).toBe(90);
    expect(clampLat(-95)).toBe(-90);
    expect(clampLat(12.9)).toBe(12.9);
  });
});

const number = fc.double({ noNaN: true, noDefaultInfinity: true });

it("asks for a whole radius of 1 to 100 km that never grows while zooming in", async () => {
  await fc.assert(
    fc.property(fc.double({ min: 0, max: 22, noNaN: true }), fc.double({ min: 0, max: 22, noNaN: true }), fc.double({ min: -90, max: 90, noNaN: true }), (a, b, lat) => {
      const [far, near] = [radiusForZoom(Math.min(a, b), lat), radiusForZoom(Math.max(a, b), lat)];
      expect(Number.isInteger(near) && near >= 1 && far <= 100).toBe(true);
      expect(near).toBeLessThanOrEqual(far);
    })
  );
});

it("moves any centre into the backend range, on the same meridian", async () => {
  await fc.assert(
    fc.property(number, fc.double({ min: -2000, max: 2000, noNaN: true }), (lat, lng) => {
      expect(Math.abs(clampLat(lat))).toBeLessThanOrEqual(90);
      expect(Math.abs(wrapLng(lat))).toBeLessThanOrEqual(180);
      const turns = (wrapLng(lng) - lng) / 360;
      expect(turns).toBeCloseTo(Math.round(turns), 6);
    })
  );
});
