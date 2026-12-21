import { z } from "zod";

export const STOP_TYPES = ["monument", "eat", "shop", "stay", "transport", "arrival", "departure"] as const;
export type StopType = (typeof STOP_TYPES)[number];
export const WHEELCHAIR = ["yes", "no", "partial", "unknown"] as const;
export type WheelchairAccess = (typeof WHEELCHAIR)[number];
export const BUDGET_TIERS = ["free", "low", "mid", "premium"] as const;
export type BudgetTier = (typeof BUDGET_TIERS)[number];
export const LEG_MODES = ["walk", "metro", "bus", "auto", "cab"] as const;
export type LegMode = (typeof LEG_MODES)[number];
export const DIET_OPTIONS = ["veg", "non-veg", "jain"] as const;
export type DietOption = (typeof DIET_OPTIONS)[number];

export const STOP_TYPE_LABEL: Record<StopType, string> = {
  monument: "Monument", eat: "Eat", shop: "Shop", stay: "Stay", transport: "Transport", arrival: "Arrival", departure: "Departure",
};
export const LEG_MODE_LABEL: Record<LegMode, string> = { walk: "Walk", metro: "Metro", bus: "Bus", auto: "Auto", cab: "Cab" };
export const BUDGET_LABEL: Record<BudgetTier, string> = { free: "Free", low: "Low", mid: "Mid", premium: "Premium" };

/** Guide trails are researched templates; their stops live in the trail_stops table. */
export type GuideTrailMeta = { slug: string; title: string; days: number; city: string; tagline: string };
export const GUIDE_TRAILS: GuideTrailMeta[] = [
  {
    slug: "hidden-delhi-arrival-to-departure",
    title: "Hidden Delhi: Arrival to Departure",
    days: 2,
    city: "Delhi",
    tagline: "A two-day route from landing to take-off. Details appear here as VIRSA Research confirms them.",
  },
];
export const getGuideTrail = (slug: string) => GUIDE_TRAILS.find((trail) => trail.slug === slug);

export type GuideStop = {
  id: string; trail_slug: string; day_number: number; stop_order: number; stop_type: StopType; name: string;
  short_story: string | null; lat: number | null; lng: number | null; cost_note: string | null; open_days: string | null;
  best_time: string | null; nearest_metro: string | null; wheelchair_access: WheelchairAccess; safety_notes: string | null;
  photo_url: string | null; verified_by_research: boolean; budget_tier: BudgetTier | null; fssai_seen: boolean;
  hygiene_notes: string | null; diet_options: DietOption[]; allergen_notes: string | null; craft_type: string | null;
  handmade_note: string | null; fair_price_note: string | null;
};
export type GuideLeg = {
  id: string; from_stop_id: string; mode: LegMode | null; duration_note: string | null; cost_note: string | null;
  route_note: string | null; safety_note: string | null;
};

const note = (max: number) => z.string().trim().max(max).nullable();
const photo = z.string().trim().max(600).refine((value) => /^https:\/\/\S+$/.test(value), "Photo must be an https link").nullable();

export const stopInputSchema = z.object({
  trail_slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  day_number: z.number().int().min(1).max(30),
  stop_order: z.number().int().min(1).max(999),
  stop_type: z.enum(STOP_TYPES),
  name: z.string().trim().min(1).max(160),
  short_story: note(1200),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  cost_note: note(300), open_days: note(300), best_time: note(300), nearest_metro: note(200),
  wheelchair_access: z.enum(WHEELCHAIR),
  safety_notes: note(800),
  photo_url: photo,
  verified_by_research: z.boolean(),
  budget_tier: z.enum(BUDGET_TIERS).nullable(),
  fssai_seen: z.boolean(),
  hygiene_notes: note(600),
  diet_options: z.array(z.enum(DIET_OPTIONS)).max(3),
  allergen_notes: note(600),
  craft_type: note(200), handmade_note: note(600), fair_price_note: note(600),
}).refine((value) => (value.lat === null) === (value.lng === null), "Give both latitude and longitude, or neither");
export type StopInput = z.infer<typeof stopInputSchema>;

export const legInputSchema = z.object({
  from_stop_id: z.string().uuid(),
  mode: z.enum(LEG_MODES).nullable(),
  duration_note: note(200), cost_note: note(200), route_note: note(400), safety_note: note(400),
});
export type LegInput = z.infer<typeof legInputSchema>;

export function emptyStop(trailSlug: string, stopOrder: number, dayNumber = 1): StopInput {
  return {
    trail_slug: trailSlug, day_number: dayNumber, stop_order: stopOrder, stop_type: "monument", name: "", short_story: null,
    lat: null, lng: null, cost_note: null, open_days: null, best_time: null, nearest_metro: null, wheelchair_access: "unknown",
    safety_notes: null, photo_url: null, verified_by_research: false, budget_tier: null, fssai_seen: false, hygiene_notes: null,
    diet_options: [], allergen_notes: null, craft_type: null, handmade_note: null, fair_price_note: null,
  };
}

/** Stops above the chosen tier are hidden. A stop with no recorded tier is not "above" anything, so it stays. */
export function visibleByBudget<T extends { budget_tier: BudgetTier | null }>(stops: T[], maxTier: BudgetTier | null): T[] {
  if (!maxTier) return stops;
  const limit = BUDGET_TIERS.indexOf(maxTier);
  return stops.filter((stop) => stop.budget_tier === null || BUDGET_TIERS.indexOf(stop.budget_tier) <= limit);
}

export const MIN_RATINGS_FOR_AVERAGE = 3;
/** The average shows only from three ratings; before that the stop is "New". */
export function ratingLabel(count: number, average: number | null): string {
  if (count < MIN_RATINGS_FOR_AVERAGE || average === null) return "New";
  return `${average.toFixed(1)} · ${count} ratings`;
}

/** A food-safety label needs both an FSSAI licence seen and research verification. */
export function canShowFoodSafetyLabel(stop: Pick<GuideStop, "stop_type" | "fssai_seen" | "verified_by_research">): boolean {
  return stop.stop_type === "eat" && stop.fssai_seen && stop.verified_by_research;
}

export const hasCoordinates = <T extends { lat: number | null; lng: number | null }>(stop: T): stop is T & { lat: number; lng: number } =>
  typeof stop.lat === "number" && typeof stop.lng === "number";

/** Route lines join consecutive stops only when both ends have coordinates. */
export function routeSegments<T extends { stop_order: number; lat: number | null; lng: number | null }>(stops: T[]): Array<[T & { lat: number; lng: number }, T & { lat: number; lng: number }]> {
  const ordered = [...stops].sort((a, b) => a.stop_order - b.stop_order);
  const segments: Array<[T & { lat: number; lng: number }, T & { lat: number; lng: number }]> = [];
  for (let index = 0; index < ordered.length - 1; index += 1) {
    const from = ordered[index];
    const to = ordered[index + 1];
    if (from && to && hasCoordinates(from) && hasCoordinates(to)) segments.push([from, to]);
  }
  return segments;
}

export type AtlasChip = "monuments" | "eat" | "shop" | "transport";
export const ATLAS_CHIPS: Array<{ id: AtlasChip; label: string }> = [
  { id: "monuments", label: "Monuments" }, { id: "eat", label: "Eat" }, { id: "shop", label: "Shop" }, { id: "transport", label: "Transport" },
];
export function atlasChipFor(type: StopType): AtlasChip | null {
  if (type === "monument") return "monuments";
  if (type === "eat") return "eat";
  if (type === "shop") return "shop";
  if (type === "transport" || type === "arrival" || type === "departure") return "transport";
  return null;
}

export const googleMapsUrl = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

export type FlightDirection = "arrival" | "departure";
export const flightSubid = (trailSlug: string, direction: FlightDirection) => `${trailSlug}-${direction}`;

/**
 * Fills the partner link template. Only the city, the date and the trail sub-id are sent:
 * nothing about the visitor. Returns null when the template is missing or not a web link.
 */
export function buildAffiliateLink(template: string | null | undefined, values: { from: string; to: string; date: string; subid: string }): string | null {
  const base = (template ?? "").trim();
  if (!/^https:\/\//i.test(base)) return null;
  const from = values.from.trim();
  const to = values.to.trim();
  if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(values.date) || !/^[a-z0-9-]+$/.test(values.subid)) return null;
  const filled = base
    .replaceAll("{from}", encodeURIComponent(from))
    .replaceAll("{to}", encodeURIComponent(to))
    .replaceAll("{date}", encodeURIComponent(values.date))
    .replaceAll("{subid}", encodeURIComponent(values.subid));
  try { return new URL(filled).protocol === "https:" ? filled : null; } catch { return null; }
}

function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { cell += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

const truthy = (value: string) => ["true", "yes", "y", "1"].includes(value.trim().toLowerCase());

export const CSV_COLUMNS = ["day", "order", "type", "name", "short_story", "lat", "lng", "cost_note", "open_days", "best_time", "nearest_metro", "wheelchair_access", "safety_notes", "photo", "verified_by_research", "budget_tier", "fssai_seen", "hygiene_notes", "diet_options", "allergen_notes", "craft_type", "handmade", "fair_price_note"] as const;

/** Reads stops from a CSV with a header row. `name` and `type` are required; `order` continues after `startOrder` when blank. */
export function parseStopsCsv(text: string, trailSlug: string, startOrder: number): { stops: StopInput[]; errors: string[] } {
  const rows = splitCsv(text.replace(/^\uFEFF/, ""));
  const header = (rows[0] ?? []).map((value) => value.trim().toLowerCase());
  const errors: string[] = [];
  if (!header.includes("name") || !header.includes("type")) return { stops: [], errors: ["The first row must include the columns: name, type."] };
  const stops: StopInput[] = [];
  let nextOrder = startOrder;
  rows.slice(1).forEach((cells, rowIndex) => {
    const get = (column: string) => (cells[header.indexOf(column)] ?? "").trim();
    const text_ = (column: string) => get(column) || null;
    const number = (column: string) => { const raw = get(column); if (!raw) return null; const value = Number(raw); return Number.isFinite(value) ? value : Number.NaN; };
    const order = number("order");
    const candidate = {
      ...emptyStop(trailSlug, order ?? nextOrder, number("day") ?? 1),
      stop_type: get("type").toLowerCase(), name: get("name"), short_story: text_("short_story"), lat: number("lat"), lng: number("lng"),
      cost_note: text_("cost_note"), open_days: text_("open_days"), best_time: text_("best_time"), nearest_metro: text_("nearest_metro"),
      wheelchair_access: get("wheelchair_access").toLowerCase() || "unknown", safety_notes: text_("safety_notes"), photo_url: text_("photo"),
      verified_by_research: truthy(get("verified_by_research")), budget_tier: get("budget_tier").toLowerCase() || null,
      fssai_seen: truthy(get("fssai_seen")), hygiene_notes: text_("hygiene_notes"),
      diet_options: get("diet_options").toLowerCase().split(/[|;]/).map((value) => value.trim()).filter(Boolean),
      allergen_notes: text_("allergen_notes"), craft_type: text_("craft_type"), handmade_note: text_("handmade"), fair_price_note: text_("fair_price_note"),
    };
    const parsed = stopInputSchema.safeParse(candidate);
    if (parsed.success) { stops.push(parsed.data); nextOrder = Math.max(nextOrder, parsed.data.stop_order) + 1; }
    else errors.push(`Row ${rowIndex + 2}: ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "row"} ${issue.message}`).join("; ")}`);
  });
  return { stops, errors };
}
