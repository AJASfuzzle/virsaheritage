export type Camera = { center: { lat: number; lng: number }; zoom: number };

const worldY = (lat: number) => {
  const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
};
const latitude = (y: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;

// Fit each state's own bounds, keeping context around even the smallest UTs.
export function stateCamera(rings: number[][][], width: number, height: number): Camera {
  const points = rings.flat().filter((point) => point[0] !== undefined && point[1] !== undefined);
  const west = Math.min(...points.map((point) => point[0]!));
  const east = Math.max(...points.map((point) => point[0]!));
  const top = Math.min(...points.map((point) => worldY(point[1]!)));
  const bottom = Math.max(...points.map((point) => worldY(point[1]!)));
  const zoom = Math.log2(Math.min(
    Math.max(120, width - 120) / (256 * Math.max((east - west) / 360, 0.00001)),
    Math.max(120, height - 160) / (256 * Math.max(bottom - top, 0.00001)),
  ));
  return { center: { lat: latitude((top + bottom) / 2), lng: (west + east) / 2 }, zoom: Math.max(4, Math.min(9, zoom)) };
}

// Shared eased progress drives both the camera approach and state elevation.
export function flightFrame(from: Camera, to: Camera, progress: number) {
  const t = Math.max(0, Math.min(1, progress));
  const eased = t * t * t * (t * (t * 6 - 15) + 10);
  return {
    eased,
    camera: {
      center: {
        lat: latitude(worldY(from.center.lat) + (worldY(to.center.lat) - worldY(from.center.lat)) * eased),
        lng: from.center.lng + (to.center.lng - from.center.lng) * eased,
      },
      zoom: from.zoom + (to.zoom - from.zoom) * eased,
    },
  };
}