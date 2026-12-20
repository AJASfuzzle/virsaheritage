import boundaries from '@/lib/atlas-states.json';

export const REGIONS = ['All India', 'North', 'North-East', 'East', 'West', 'Central', 'South', 'Islands'] as const;
export type Region = typeof REGIONS[number];
const MEMBERS: Record<string, string[]> = {
  North: ['Ladakh', 'Jammu and Kashmir', 'Himachal Pradesh', 'Punjab', 'Haryana', 'Chandigarh', 'Delhi', 'Uttarakhand', 'Uttar Pradesh'],
  'North-East': ['Arunachal Pradesh', 'Assam', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura'],
  East: ['Bihar', 'Jharkhand', 'Odisha', 'West Bengal'],
  West: ['Rajasthan', 'Gujarat', 'Maharashtra', 'Goa', 'Dadra and Nagar Haveli and Daman and Diu'],
  Central: ['Madhya Pradesh', 'Chhattisgarh'],
  South: ['Karnataka', 'Kerala', 'Tamil Nadu', 'Andhra Pradesh', 'Telangana', 'Puducherry'],
  Islands: ['Andaman and Nicobar Islands', 'Lakshadweep'],
};
export const PALETTE = ['#d6aa68', '#b9be94', '#d4a09b', '#8fac9f', '#c77556', '#e1be86', '#cf9168'];
export const projectPoint = (lng: number, lat: number): [number, number] => [(lng - 82) * 0.87, 23 - lat];
export const reliefStates = boundaries.map((state, index) => {
  const points = state.rings.flat().map(([lng, lat]) => projectPoint(lng!, lat!));
  const xs = points.map(p => p[0]); const zs = points.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  return { ...state, color: PALETTE[index % PALETTE.length]!, region: (Object.keys(MEMBERS).find(r => MEMBERS[r]!.includes(state.name)) ?? 'North') as Region,
    center: [(minX + maxX) / 2, (minZ + maxZ) / 2] as [number, number], size: Math.max(maxX - minX, maxZ - minZ) };
});
export function regionCentroid(region: Region): [number, number] {
  const states = reliefStates.filter((state) => state.region === region);
  if (!states.length) return [0, 0];
  return [
    states.reduce((sum, state) => sum + state.center[0], 0) / states.length,
    states.reduce((sum, state) => sum + state.center[1], 0) / states.length,
  ];
}
export function containsPoint(name: string, lng: number, lat: number) {
  const state = reliefStates.find(s => s.name === name);
  return state?.rings.some(ring => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]!, b = ring[j]!;
      if ((a[1]! > lat) !== (b[1]! > lat) && lng < (b[0]! - a[0]!) * (lat - a[1]!) / (b[1]! - a[1]!) + a[0]!) inside = !inside;
    }
    return inside;
  }) ?? false;
}
export function focusFrame(names: string[], aspect = 1.5) {
  const states = reliefStates.filter(s => names.includes(s.name));
  if (!states.length) return { target: [0, 0, 0] as [number, number, number], distance: aspect < 1 ? 56 : 40 };
  const points = states.flatMap(s => s.rings.flat().map(([lng, lat]) => projectPoint(lng!, lat!)));
  const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
  const width = Math.max(...xs) - Math.min(...xs), height = Math.max(...zs) - Math.min(...zs);
  return { target: [(Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2] as [number, number, number], distance: Math.max(7, Math.max(height, width / aspect) * 2.1) };
}
