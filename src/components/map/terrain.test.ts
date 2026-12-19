import { describe, expect, it } from 'vitest';
import { densifyRing, elevationY, sampleMetres, subdivide, MAX_EDGE, type Dem, type Point } from './terrain';

describe('atlas terrain', () => {
  it('keeps the sea flat and raises mountains above plateaus', () => {
    expect(elevationY(0)).toBe(0);
    expect(elevationY(600)).toBeGreaterThan(0.05);
    expect(elevationY(6000)).toBeGreaterThan(elevationY(600) * 5);
  });
  it('reads elevation between samples', () => {
    const dem: Dem = { width: 2, height: 1, metres: new Float32Array([0, 1000]) };
    expect(sampleMetres(dem, 82, 21)).toBeCloseTo(500, 0);
  });
  it('splits triangles to the edge limit without cracks along a shared edge', () => {
    const a: Point = [0, 0], b: Point = [1, 0], c: Point = [0.4, 0.7], d: Point = [0.5, -0.9];
    const one = subdivide(a, b, c, []), two = subdivide(b, a, d, []);
    const onShared = (flat: number[]) => { const xs = new Set<number>(); for (let i = 0; i < flat.length; i += 2) if (flat[i + 1] === 0) xs.add(flat[i]!); return [...xs].sort(); };
    expect(onShared(one)).toEqual(onShared(two));
    for (let i = 0; i < one.length; i += 6) expect(Math.hypot(one[i]! - one[i + 2]!, one[i + 1]! - one[i + 3]!)).toBeLessThanOrEqual(MAX_EDGE + 1e-9);
    expect(densifyRing([[0, 0], [1, 0], [0, 1], [0, 0]]).length).toBeGreaterThan(30);
  });
});
