import { describe, expect, it } from "vitest";
import { heritageSites } from "./heritage-sites";
import { unifiedAtlasPins, type TrailSite } from "./atlas-pins";
import states from "./atlas-states.json";
const trail: TrailSite = { id: "trail-1", name: "Trail stop", lat: 20, lng: 75, trail_slug: "test", place: "India", radius_m: 100, coin_reward: 10, stop_index: 1 };
describe("Unified Atlas", () => {
  it("keeps every former curated pin alongside main-map trail stops", () => {
    const pins = unifiedAtlasPins([trail]);
    for (const site of heritageSites) expect(pins.find((pin) => pin.heritage?.id === site.id)).toBeDefined();
    expect(pins.find((pin) => pin.trail?.id === trail.id)).toBeDefined();
    expect(pins).toHaveLength(heritageSites.length + 1);
  });
  it("combines the same named location without losing check-in data", () => {
    const site = heritageSites[0]!;
    const pins = unifiedAtlasPins([{ ...trail, name: site.name, lat: site.lat, lng: site.lon }]);
    expect(pins).toHaveLength(heritageSites.length);
    expect(pins.find((pin) => pin.id === site.id)?.trail?.id).toBe(trail.id);
  });
  it("includes selectable outlines for all 36 states and union territories", () => {
    expect(new Set(states.map((state) => state.name)).size).toBe(36);
    for (const state of states) expect(state.rings.length).toBeGreaterThan(0);
  });
});
