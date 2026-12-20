import { reliefStates } from "@/components/map/relief-data";

const STATE_NAMES = reliefStates.map((state) => state.name).sort((a, b) => b.length - a.length);
const STATE_CODES: Record<string, string> = {
  tn: "Tamil Nadu", ka: "Karnataka", mp: "Madhya Pradesh", cg: "Chhattisgarh",
  pb: "Punjab", uk: "Uttarakhand", gj: "Gujarat", ar: "Arunachal Pradesh",
  as: "Assam", mn: "Manipur", ml: "Meghalaya", mz: "Mizoram", nl: "Nagaland",
  tr: "Tripura", wb: "West Bengal", od: "Odisha", br: "Bihar", jh: "Jharkhand",
  mh: "Maharashtra", rj: "Rajasthan", up: "Uttar Pradesh", hp: "Himachal Pradesh",
  hr: "Haryana", dl: "Delhi", jk: "Jammu and Kashmir", la: "Ladakh", ga: "Goa",
  kl: "Kerala", ap: "Andhra Pradesh", ts: "Telangana", sk: "Sikkim",
};
const SINGLE_STATE_TRAILS: Record<string, string> = {
  "chettinad-spice-trail": "Tamil Nadu",
  "bhuj-craft-villages": "Gujarat",
  "kumaoni-festival-loop": "Uttarakhand",
  "five-rivers-heritage": "Punjab",
};

export function inferPlaceState(place: string, trailSlug: string): string | null {
  const text = place.toLocaleLowerCase();
  const fullName = STATE_NAMES.find((name) => text.includes(name.toLocaleLowerCase()));
  if (fullName) return fullName;

  const codeMatch = text.match(/(?:,|\s)\s*([a-z]{2})\s*$/i);
  const code = codeMatch?.[1]?.toLocaleLowerCase();
  return (code ? STATE_CODES[code] : undefined) ?? SINGLE_STATE_TRAILS[trailSlug] ?? null;
}

export type TrailPlaceState = { state: string | null; place: string; trailSlug: string };

export function statesByTrailFromPlaces(rows: Array<{ trailId: string; place: TrailPlaceState | null }>) {
  const states = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!row.place) continue;
    const state = row.place.state ?? inferPlaceState(row.place.place, row.place.trailSlug);
    if (!state) continue;
    const trailStates = states.get(row.trailId) ?? new Set<string>();
    trailStates.add(state);
    states.set(row.trailId, trailStates);
  }
  return new Map([...states].map(([trailId, trailStates]) => [trailId, [...trailStates]]));
}