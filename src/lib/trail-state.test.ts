import { describe, expect, it } from "vitest";
import { inferPlaceState, statesByTrailFromPlaces } from "./trail-state";

describe("saved trail state derivation", () => {
  it("uses stored state first and infers missing state from the real place record", () => {
    const states = statesByTrailFromPlaces([
      { trailId: "suggested", place: { state: null, place: "Thanjavur, TN", trailSlug: "chettinad-spice-trail" } },
      { trailId: "suggested", place: { state: "Karnataka", place: "Hampi", trailSlug: "other" } },
      { trailId: "suggested", place: { state: null, place: "Unknown", trailSlug: "other" } },
      { trailId: "suggested", place: null },
    ]);

    expect(states.get("suggested")).toEqual(["Tamil Nadu", "Karnataka"]);
    expect(inferPlaceState("Thanjavur, TN", "unknown-trail")).toBe("Tamil Nadu");
  });
});