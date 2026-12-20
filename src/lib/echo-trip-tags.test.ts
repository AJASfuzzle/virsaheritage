import { describe, expect, it } from "vitest";
import { echoTripTags } from "./echo-trip-tags";

describe("Echo trip context tags", () => {
  it("keeps generated trail and stop tags inside the publication limit", () => {
    const [trailTag, stopTag] = echoTripTags(
      "Tamil Nadu & Karnataka · Your VIRSA Trail with extra stops",
      "A very long heritage stop name that needs a shorter tag",
    );

    expect(trailTag?.startsWith("trail:")).toBe(true);
    expect(stopTag?.startsWith("stop:")).toBe(true);
    expect(trailTag?.length).toBeLessThanOrEqual(40);
    expect(stopTag?.length).toBeLessThanOrEqual(40);
  });
});