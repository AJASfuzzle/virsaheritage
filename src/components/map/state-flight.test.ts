import { describe, expect, it } from "vitest";
import states from "@/lib/atlas-states.json";
import { flightFrame, stateCamera } from "./state-flight";

describe("State drone approach", () => {
  const overview = { center: { lat: 22.6, lng: 80.3 }, zoom: 5 };
  const rings = [[[70, 20], [78, 20], [78, 26], [70, 26], [70, 20]]];
  it("zooms from the national view into the selected state and centers on it", () => {
    const target = stateCamera(rings, 1000, 700);
    expect(target.zoom).toBeGreaterThan(overview.zoom);
    expect(target.center.lng).toBe(74);
    expect(target.center.lat).toBeGreaterThan(20);
    expect(target.center.lat).toBeLessThan(26);
    expect(flightFrame(overview, target, 1).camera.zoom).toBe(target.zoom);
    expect(flightFrame(overview, target, 1).camera.center.lat).toBeCloseTo(target.center.lat);
  });
  it("moves and raises simultaneously using the same smooth progress", () => {
    const target = stateCamera(rings, 1000, 700);
    const halfway = flightFrame(overview, target, 0.5);
    expect(halfway.eased).toBe(0.5);
    expect(halfway.camera.zoom).toBeCloseTo((overview.zoom + target.zoom) / 2);
    expect(halfway.camera.center.lng).toBe((overview.center.lng + target.center.lng) / 2);
    expect(flightFrame(overview, target, 0).eased).toBe(0);
    expect(flightFrame(overview, target, 1).eased).toBe(1);
  });
  it("fits mobile screens and limits zoom for small states", () => {
    expect(stateCamera(rings, 390, 520).zoom).toBeLessThan(stateCamera(rings, 1000, 700).zoom);
    for (const state of states) {
      const camera = stateCamera(state.rings, 390, 520);
      expect(Number.isFinite(camera.zoom)).toBe(true);
      expect(camera.zoom).toBeLessThanOrEqual(9);
      expect(camera.zoom).toBeGreaterThanOrEqual(4);
    }
  });
  it("can smoothly return from a state to the national overview", () => {
    const from = stateCamera(rings, 1000, 700);
    expect(flightFrame(from, overview, 0.5).camera.zoom).toBeLessThan(from.zoom);
    expect(flightFrame(from, overview, 1).camera.zoom).toBe(overview.zoom);
  });
});