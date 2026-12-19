// Real elevation for the Atlas relief. Pure helpers, no three.js or React.
// Elevation: Mapzen/AWS Terrain Tiles (SRTM, GMTED2010, ETOPO1). Imagery: NASA Blue Marble Next Generation.
export const TERRAIN_BOUNDS = { west: 58, east: 106, south: -1, north: 43 } as const;
/** Thickness of the land slab below sea-level terrain. */
export const SLAB = 0.3;
/** Largest triangle edge of the terrain mesh, in map units (about 11 km). */
export const MAX_EDGE = 0.1;
export type Dem = { width: number; height: number; metres: Float32Array };
export type Point = [number, number];

/** Vertical exaggeration: gentle on plains and plateaus, tall on the Himalaya. */
export const elevationY = (metres: number) => (metres <= 0 ? 0 : 0.21 * Math.pow(metres / 1000, 0.88));

export function decodeDem(rgba: Uint8ClampedArray, width: number, height: number): Dem {
  const metres = new Float32Array(width * height);
  for (let i = 0; i < metres.length; i++) metres[i] = (rgba[i * 4] ?? 0) * 256 + (rgba[i * 4 + 1] ?? 0);
  return { width, height, metres };
}
/** Bilinear elevation in metres at a longitude/latitude; 0 outside the covered area. */
export function sampleMetres(dem: Dem, lng: number, lat: number) {
  const b = TERRAIN_BOUNDS;
  const fx = Math.min(Math.max((lng - b.west) / (b.east - b.west) * dem.width - 0.5, 0), dem.width - 1);
  const fy = Math.min(Math.max((b.north - lat) / (b.north - b.south) * dem.height - 0.5, 0), dem.height - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, dem.width - 1), y1 = Math.min(y0 + 1, dem.height - 1);
  const tx = fx - x0, ty = fy - y0, m = dem.metres, w = dem.width;
  const top = (m[y0 * w + x0] ?? 0) * (1 - tx) + (m[y0 * w + x1] ?? 0) * tx;
  const bottom = (m[y1 * w + x0] ?? 0) * (1 - tx) + (m[y1 * w + x1] ?? 0) * tx;
  return top * (1 - ty) + bottom * ty;
}
export const terrainUv = (lng: number, lat: number): Point => [
  (lng - TERRAIN_BOUNDS.west) / (TERRAIN_BOUNDS.east - TERRAIN_BOUNDS.west),
  (lat - TERRAIN_BOUNDS.south) / (TERRAIN_BOUNDS.north - TERRAIN_BOUNDS.south),
];
/** Insert points so no boundary edge is longer than maxEdge; drops a repeated closing point. */
export function densifyRing(ring: Point[], maxEdge = MAX_EDGE): Point[] {
  const first = ring[0], last = ring[ring.length - 1];
  const open = first && last && ring.length > 1 && first[0] === last[0] && first[1] === last[1] ? ring.slice(0, -1) : ring;
  const out: Point[] = [];
  open.forEach((a, i) => {
    const b = open[(i + 1) % open.length]!;
    const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxEdge));
    for (let k = 0; k < parts; k++) out.push([a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts]);
  });
  return out;
}
/**
 * Longest-edge bisection until every edge fits maxEdge. Whether an edge splits depends only on its
 * length, so neighbouring triangles split shared edges at the same points and the surface has no cracks.
 */
export function subdivide(a: Point, b: Point, c: Point, out: number[], maxEdge = MAX_EDGE) {
  const stack: [Point, Point, Point][] = [[a, b, c]];
  const limit = maxEdge * maxEdge;
  while (stack.length) {
    const [p, q, r] = stack.pop()!;
    const pq = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2, qr = (q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2, rp = (r[0] - p[0]) ** 2 + (r[1] - p[1]) ** 2;
    const longest = Math.max(pq, qr, rp);
    if (longest <= limit) { out.push(p[0], p[1], q[0], q[1], r[0], r[1]); continue; }
    if (longest === pq) { const m: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; stack.push([p, m, r], [m, q, r]); }
    else if (longest === qr) { const m: Point = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; stack.push([p, q, m], [p, m, r]); }
    else { const m: Point = [(r[0] + p[0]) / 2, (r[1] + p[1]) / 2]; stack.push([p, q, m], [m, q, r]); }
  }
  return out;
}
