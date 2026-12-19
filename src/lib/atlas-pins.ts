import { heritageSites, type HeritageSite } from "./heritage-sites";

export type TrailSite = {
  id: string; name: string; lat: number; lng: number; trail_slug: string;
  place: string; radius_m: number; coin_reward: number; stop_index: number;
};
export type AtlasPin = {
  id: string; name: string; lat: number; lng: number;
  heritage?: HeritageSite; trail?: TrailSite;
};
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
export function unifiedAtlasPins(trailSites: TrailSite[]): AtlasPin[] {
  const pins: AtlasPin[] = heritageSites.map((heritage) => ({
    id: heritage.id, name: heritage.name, lat: heritage.lat, lng: heritage.lon, heritage,
  }));
  for (const trail of trailSites) {
    const match = pins.find((pin) => normalize(pin.name) === normalize(trail.name)
      && Math.abs(pin.lat - trail.lat) < 0.1 && Math.abs(pin.lng - trail.lng) < 0.1);
    if (match && !match.trail) match.trail = trail;
    else pins.push({ id: trail.id, name: trail.name, lat: trail.lat, lng: trail.lng, trail });
  }
  return pins;
}
