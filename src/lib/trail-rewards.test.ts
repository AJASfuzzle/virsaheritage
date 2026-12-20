import { describe, expect, it } from "vitest";
import { COINS_PER_STOP, COINS_TRAIL_BONUS, GENERATED_STOP_CHECKIN_RADIUS_METRES, generatedTrailCoins } from "./trail-rewards";

describe("generated VIRSA trail rewards", () => {
  it("awards one base amount per new stop and the bonus only after required completion", () => {
    expect(generatedTrailCoins(1, false)).toBe(COINS_PER_STOP);
    expect(generatedTrailCoins(3, true)).toBe(3 * COINS_PER_STOP + COINS_TRAIL_BONUS);
    expect(generatedTrailCoins(0, true)).toBe(COINS_TRAIL_BONUS);
  });

  it("uses the requested default generated-stop check-in radius", () => {
    expect(GENERATED_STOP_CHECKIN_RADIUS_METRES).toBe(200);
  });
});