import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GUIDE_TRAILS, getGuideTrail, legInputSchema, stopInputSchema, type GuideLeg, type GuideStop } from "./guide-trails";

const STOP_COLUMNS = "id,trail_slug,day_number,stop_order,stop_type,name,short_story,lat,lng,cost_note,open_days,best_time,nearest_metro,wheelchair_access,safety_notes,photo_url,verified_by_research,budget_tier,fssai_seen,hygiene_notes,diet_options,allergen_notes,craft_type,handmade_note,fair_price_note";
const LEG_COLUMNS = "id,from_stop_id,mode,duration_note,cost_note,route_note,safety_note";
const slugSchema = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,80}$/) });

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadStops(slug?: string): Promise<GuideStop[]> {
  const db = await admin();
  let query = db.from("trail_stops").select(STOP_COLUMNS).order("trail_slug").order("stop_order").order("id").limit(1000);
  if (slug) query = query.eq("trail_slug", slug);
  const { data, error } = await query;
  if (error) throw new Error("Trail stops could not be loaded.");
  return (data ?? []) as GuideStop[];
}

async function loadLegs(stopIds: string[]): Promise<GuideLeg[]> {
  if (!stopIds.length) return [];
  const db = await admin();
  const { data, error } = await db.from("trail_legs").select(LEG_COLUMNS).in("from_stop_id", stopIds);
  if (error) throw new Error("Trail legs could not be loaded.");
  return (data ?? []) as GuideLeg[];
}

/** Public: one guide trail with its stops, legs, rating summary and approved reviews. */
export const getGuideTrailPage = createServerFn({ method: "GET" })
  .inputValidator((input) => slugSchema.parse(input))
  .handler(async ({ data }) => {
    const trail = getGuideTrail(data.slug);
    if (!trail) return null;
    const stops = await loadStops(trail.slug);
    const stopIds = stops.map((stop) => stop.id);
    const db = await admin();
    const [legs, summary, approved] = await Promise.all([
      loadLegs(stopIds),
      db.rpc("trail_stop_rating_summary", { _trail_slug: trail.slug }),
      stopIds.length
        ? db.from("trail_stop_reviews").select("id,stop_id,rating,review,created_at").in("stop_id", stopIds).eq("status", "approved").not("review", "is", null).order("created_at", { ascending: false }).limit(200)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const ratings: Record<string, { count: number; average: number | null }> = {};
    for (const row of summary.data ?? []) ratings[row.stop_id] = { count: row.rating_count, average: row.average === null ? null : Number(row.average) };
    const reviews: Record<string, Array<{ id: string; rating: number; review: string; created_at: string }>> = {};
    for (const row of approved.data ?? []) {
      if (!row.review) continue;
      const list = reviews[row.stop_id] ?? (reviews[row.stop_id] = []);
      if (list.length < 3) list.push({ id: row.id, rating: row.rating, review: row.review, created_at: row.created_at });
    }
    return { trail, stops, legs, ratings, reviews, affiliateTemplate: (process.env["AFFILIATE_LINK_TEMPLATE"] ?? "").trim() };
  });

/** Public: every guide-trail stop, for the Atlas. */
export const listGuideStopsForAtlas = createServerFn({ method: "GET" }).handler(async () => {
  const known = new Set(GUIDE_TRAILS.map((trail) => trail.slug));
  return (await loadStops()).filter((stop) => known.has(stop.trail_slug));
});

/** Counts a flight-button click. Stores only the trail and the direction. */
export const logFlightClick = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ slug: slugSchema.shape.slug, direction: z.enum(["arrival", "departure"]) }).parse(input))
  .handler(async ({ data }) => {
    if (!getGuideTrail(data.slug)) return { ok: false };
    const db = await admin();
    const { error } = await db.from("flight_clicks").insert({ trail_slug: data.slug, direction: data.direction });
    if (error) console.error("flight click not logged", error.message);
    return { ok: !error };
  });

export const getMyStopReviews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("trail_stop_reviews").select("stop_id,rating,review,status").eq("user_id", context.userId).limit(500);
    if (error) throw new Error("Your reviews could not be loaded.");
    return data ?? [];
  });

/** One rating per user per stop. Every new or edited review returns to moderation. */
export const submitStopReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ stopId: z.string().uuid(), rating: z.number().int().min(1).max(5), review: z.string().trim().max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: stop } = await db.from("trail_stops").select("id").eq("id", data.stopId).maybeSingle();
    if (!stop) throw new Error("This stop no longer exists.");
    const { error } = await context.supabase.from("trail_stop_reviews").upsert({
      stop_id: data.stopId, user_id: context.userId, rating: data.rating, review: data.review || null, status: "pending", updated_at: new Date().toISOString(),
    }, { onConflict: "stop_id,user_id" });
    if (error) throw new Error("Your review could not be saved.");
    return { ok: true };
  });

type AuthContext = { supabase: { from: (table: "user_roles") => any }; userId: string };
async function isAdmin(context: AuthContext): Promise<boolean> {
  const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
  return !error && ((data ?? []) as Array<{ role: string }>).some((row) => row.role === "admin");
}
async function requireAdmin(context: AuthContext) {
  if (!(await isAdmin(context))) throw new Error("Only administrators can edit trails.");
}

export const getGuideAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context))) return { authorized: false as const, stops: [], legs: [], pendingReviews: [] };
    const stops = await loadStops();
    const legs = await loadLegs(stops.map((stop) => stop.id));
    const db = await admin();
    const { data: pending, error } = await db.from("trail_stop_reviews").select("id,stop_id,rating,review,created_at").eq("status", "pending").order("created_at").limit(100);
    if (error) throw new Error("Pending reviews could not be loaded.");
    return { authorized: true as const, stops, legs, pendingReviews: pending ?? [] };
  });

export const saveGuideStop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid().nullable(), stop: stopInputSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (!getGuideTrail(data.stop.trail_slug)) throw new Error("Unknown trail.");
    const db = await admin();
    const row = { ...data.stop, updated_at: new Date().toISOString() };
    const result = data.id
      ? await db.from("trail_stops").update(row).eq("id", data.id).select("id").maybeSingle()
      : await db.from("trail_stops").insert(row).select("id").maybeSingle();
    if (result.error || !result.data) throw new Error("The stop could not be saved.");
    return { id: result.data.id };
  });

export const deleteGuideStop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const db = await admin();
    const { error } = await db.from("trail_stops").delete().eq("id", data.id);
    if (error) throw new Error("The stop could not be deleted.");
    return { ok: true };
  });

export const saveGuideLeg = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => legInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const db = await admin();
    const { error } = await db.from("trail_legs").upsert({ ...data, updated_at: new Date().toISOString() }, { onConflict: "from_stop_id" });
    if (error) throw new Error("The leg could not be saved.");
    return { ok: true };
  });

export const importGuideStops = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ stops: z.array(stopInputSchema).min(1).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.stops.some((stop) => !getGuideTrail(stop.trail_slug))) throw new Error("Unknown trail.");
    const db = await admin();
    const { error } = await db.from("trail_stops").insert(data.stops);
    if (error) throw new Error("The stops could not be imported.");
    return { imported: data.stops.length };
  });

export const moderateStopReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), decision: z.enum(["approved", "rejected"]) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const db = await admin();
    const { error } = await db.from("trail_stop_reviews").update({ status: data.decision }).eq("id", data.id);
    if (error) throw new Error("The review could not be updated.");
    return { ok: true };
  });
