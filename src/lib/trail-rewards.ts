export const COINS_PER_STOP = 25;
export const COINS_TRAIL_BONUS = 100;
export const GENERATED_STOP_CHECKIN_RADIUS_METRES = 200;

export function generatedTrailCoins(earnedStops: number, completedAllRequiredStops: boolean) {
  return Math.max(0, earnedStops) * COINS_PER_STOP + (completedAllRequiredStops ? COINS_TRAIL_BONUS : 0);
}