import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { streamResponse } from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { getTrail } from "@/lib/trails-data";
import { reliefStates } from "@/components/map/relief-data";
import {
  buildTrailPreview,
  tripAnswersSchema,
  validateTripDates,
  type PlannerPlace,
  type TripAnswers,
} from "./trail-planner";

const PAGE_SIZE = 200;
const FALLBACK_IMAGE = "/favicon.png";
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

function stateFromPlace(place: string, trailSlug: string): string | null {
  const text = place.toLocaleLowerCase();
  const fullName = reliefStates
    .map((state) => state.name)
    .sort((a, b) => b.length - a.length)
    .find((state) => text.includes(state.toLocaleLowerCase()));
  if (fullName) return fullName;

  const codeMatch = text.match(/(?:,|\s)\s*([a-z]{2})\s*$/i);
  const code = codeMatch?.[1]?.toLocaleLowerCase();
  if (code && STATE_CODES[code]) return STATE_CODES[code];
  return SINGLE_STATE_TRAILS[trailSlug] ?? null;
}

function staticDetails(trailSlug: string, stopIndex: number) {
  return getTrail(trailSlug)?.stops[stopIndex] ?? null;
}

async function loadPlannerPlaces(): Promise<PlannerPlace[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows: Database["public"]["Tables"]["heritage_sites"]["Row"][] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabaseAdmin
      .from("heritage_sites")
      .select("id, trail_slug, stop_index, name, place, lat, lng, category, state, district, tags, offbeat_score, avg_visit_minutes, best_time_of_day, weekly_off_days, opening_hours_note, dietary_tags, allergen_tags, cuisine_tags, spice_level, price_band, accessible, shopping_categories, verified, source_kind, short_heritage_note, local_phrase_id, coin_reward, radius_m")
      .order("trail_slug", { ascending: true })
      .order("stop_index", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error("The VIRSA place catalogue could not be loaded.");
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE_SIZE) break;
  }

  return rows.map((row) => {
    const details = staticDetails(row.trail_slug, row.stop_index);
    const trail = getTrail(row.trail_slug);
    return {
      id: row.id,
      trailSlug: row.trail_slug,
      stopIndex: row.stop_index,
      name: row.name,
      place: row.place,
      lat: row.lat,
      lng: row.lng,
      category: row.category,
      state: row.state ?? stateFromPlace(row.place, row.trail_slug),
      district: row.district,
      tags: [...new Set([...(row.tags ?? []), ...(trail?.kind ? [trail.kind] : [])])],
      offbeatScore: row.offbeat_score,
      avgVisitMinutes: row.avg_visit_minutes,
      bestTimeOfDay: row.best_time_of_day,
      weeklyOffDays: row.weekly_off_days ?? [],
      openingHoursNote: row.opening_hours_note,
      dietaryTags: row.dietary_tags ?? [],
      allergenTags: row.allergen_tags,
      cuisineTags: row.cuisine_tags ?? [],
      spiceLevel: row.spice_level,
      priceBand: row.price_band,
      accessible: row.accessible,
      shoppingCategories: row.shopping_categories ?? [],
      verified: row.verified,
      sourceKind: row.source_kind,
      shortHeritageNote: row.short_heritage_note ?? details?.story ?? null,
      localPhraseId: row.local_phrase_id,
      imageUrl: details?.imageUrl ?? trail?.coverImage ?? null,
      curatedBlurb: details?.blurb ?? null,
    };
  });
}

function validateAnswers(answers: TripAnswers) {
  const validStates = new Set(reliefStates.map((state) => state.name));
  if (answers.states.some((state) => !validStates.has(state))) throw new Error("Choose a state from the VIRSA map.");
  if (!validateTripDates(answers.startDate, answers.endDate)) throw new Error("Choose future dates for a trip of 1–21 days.");
}

async function aiOrderStops(answers: TripAnswers, places: PlannerPlace[]): Promise<{ ids: string[]; usedFallback: boolean }> {
  if (!places.length) return { ids: [], usedFallback: true };
  const ids = places.map((place) => place.id);
  const prompt = {
    preferences: {
      states: answers.states,
      vibes: answers.vibes,
      recognition: answers.recognition,
      pace: answers.pace,
      rhythm: answers.dayRhythm,
      accessibility: answers.accessibilityFlag,
      cuisine: answers.cuisines,
      diet: answers.diets,
      shopping: answers.shoppingCategories,
    },
    candidates: places.map(({ id, name, place, state, tags, shortHeritageNote, verified }) => ({ id, name, place, state, tags, shortHeritageNote, verified })),
  };
  const schema = {
    type: "object",
    properties: {
      stops: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string", enum: ids },
            whyItFits: { type: "string" },
          },
          required: ["id", "whyItFits"],
          additionalProperties: false,
        },
      },
    },
    required: ["stops"],
    additionalProperties: false,
  };

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      input: [
        { role: "system", content: "Order only candidate places for a heritage itinerary. Never add, rename, or infer venues or facts. Return every chosen place by its exact candidate id and a short reason grounded only in supplied preferences and candidate fields. If a preference has no matching data, do not claim a match." },
        { role: "user", content: JSON.stringify(prompt) },
      ],
      text: { format: { type: "json_schema", name: "virsa_trail_order", strict: true, schema } },
    });
    let output = "";
    for await (const event of stream) if (event.type === "response.output_text.delta") output += event.delta;
    const parsed: unknown = JSON.parse(output);
    const response = z.object({ stops: z.array(z.object({ id: z.string(), whyItFits: z.string().max(220) }).strict()).max(100) }).parse(parsed);
    const allowed = new Set(ids);
    const ordered = [...new Set(response.stops.filter((stop) => allowed.has(stop.id)).map((stop) => stop.id))];
    return ordered.length ? { ids: ordered, usedFallback: false } : { ids: [], usedFallback: true };
  } catch (error) {
    console.error("[trail-planner] structured ranking failed", error);
    return { ids: [], usedFallback: true };
  }
}

export const getPlannerCatalog = createServerFn({ method: "GET" })
  .handler(async () => {
    const places = await loadPlannerPlaces();
    const counts = new Map<string, number>();
    for (const place of places) if (place.state) counts.set(place.state, (counts.get(place.state) ?? 0) + 1);
    return {
      places,
      coverage: reliefStates.map((state) => ({ name: state.name, count: counts.get(state.name) ?? 0, region: state.region })),
    };
  });

export const getVerifiedTrailFacts = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ states: z.array(z.string().max(80)).max(4).default([]) }).parse(input ?? {}))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const query = supabaseAdmin.from("trail_fun_facts").select("id, text, state, source, verified").eq("verified", true);
    const { data: facts, error } = data.states.length ? await query.in("state", data.states).limit(12) : await query.limit(12);
    if (error) throw new Error("Verified travel notes are temporarily unavailable.");
    return facts ?? [];
  });

export const generateTrailPreview = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ answers: tripAnswersSchema }).parse(input))
  .handler(async ({ data }) => {
    validateAnswers(data.answers);
    const places = await loadPlannerPlaces();
    const preview = buildTrailPreview(places, data.answers);
    return { ...preview, aiRanked: false };
  });

export const createGeneratedTrail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ answers: tripAnswersSchema }).parse(input))
  .handler(async ({ data, context }) => {
    validateAnswers(data.answers);
    const places = await loadPlannerPlaces();
    const basePreview = buildTrailPreview(places, data.answers);
    const plannedIds = new Set(basePreview.days.flatMap((day) => day.stops.map((stop) => stop.place.id)));
    const candidates = places.filter((place) => plannedIds.has(place.id));
    const ranked = await aiOrderStops(data.answers, candidates);
    const preview = ranked.ids.length ? buildTrailPreview(places, data.answers, ranked.ids) : basePreview;
    if (!preview.days.some((day) => day.stops.length)) throw new Error("No mapped VIRSA stops are available in the selected area yet.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const firstStop = preview.days.flatMap((day) => day.stops)[0];
    const { data: trail, error: trailError } = await supabaseAdmin.from("generated_trails").insert({
      user_id: context.userId,
      answers: data.answers,
      title: preview.title,
      tagline: preview.tagline,
      start_place_id: firstStop?.place.id ?? null,
      start_date: data.answers.startDate,
      end_date: data.answers.endDate,
      status: "assigned",
      fallback_used: ranked.usedFallback,
      daily_summaries: preview.days.map(({ dayNumber, date, state, theme, totalTravelMinutes, spendBand, seasonNote }) => ({ dayNumber, date, state, theme, totalTravelMinutes, spendBand, seasonNote })),
    }).select("id").single();
    if (trailError || !trail) throw new Error("VIRSA could not save this trail. Please try again.");

    try {
      const stopRows = preview.days.flatMap((day) => day.stops.map((stop) => ({
        trail_id: trail.id,
        place_id: stop.place.id,
        day_number: day.dayNumber,
        stop_order: stop.stopOrder,
        planned_time: stop.plannedTime,
        travel_minutes_from_previous: stop.travelMinutesFromPrevious,
        why_it_fits: stop.whyItFits,
        required: stop.required,
        heritage_note: stop.heritageNote,
        safety_note: stop.safetyNote,
        local_phrase: stop.localPhrase,
        local_phrase_language: data.answers.translationLanguage,
      })));
      const { error: stopsError } = await supabaseAdmin.from("generated_trail_stops").insert(stopRows);
      if (stopsError) throw stopsError;
      const { error: progressError } = await supabaseAdmin.from("generated_trail_progress").insert({
        user_id: context.userId,
        trail_id: trail.id,
        status: "assigned",
      });
      if (progressError) throw progressError;
    } catch (error) {
      await supabaseAdmin.from("generated_trails").delete().eq("id", trail.id).eq("user_id", context.userId);
      console.error("[trail-planner] trail persistence failed", error);
      throw new Error("VIRSA could not finish saving this trail. Please try again.");
    }

    return { id: trail.id, fallbackUsed: ranked.usedFallback, warnings: preview.warnings };
  });

export const getMyGeneratedTrail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ trailId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: trail, error } = await context.supabase.from("generated_trails").select("*").eq("id", data.trailId).eq("user_id", context.userId).maybeSingle();
    if (error || !trail) return null;
    const { data: stops, error: stopsError } = await context.supabase
      .from("generated_trail_stops")
      .select("*, place:heritage_sites(id, trail_slug, stop_index, name, place, lat, lng, category, state, district, tags, verified, source_kind, short_heritage_note, opening_hours_note, dietary_tags, allergen_tags, cuisine_tags, accessible, shopping_categories, local_phrase_id)")
      .eq("trail_id", trail.id)
      .order("day_number", { ascending: true })
      .order("stop_order", { ascending: true });
    if (stopsError) throw new Error("The itinerary could not be loaded.");
    const { data: progress } = await context.supabase.from("generated_trail_progress").select("status, started_at, completed_at").eq("trail_id", trail.id).eq("user_id", context.userId).maybeSingle();
    const { data: checkins } = await context.supabase.from("generated_trail_checkins").select("stop_id, checked_at").eq("user_id", context.userId).in("stop_id", (stops ?? []).map((stop) => stop.id));
    const enrichedStops = (stops ?? []).map((stop) => {
      if (!stop.place) return { ...stop, place: null };
      const sourceTrail = getTrail(stop.place.trail_slug);
      const imageUrl = sourceTrail?.stops[stop.place.stop_index]?.imageUrl ?? sourceTrail?.coverImage ?? null;
      return { ...stop, place: { ...stop.place, image_url: imageUrl } };
    });
    return { trail, stops: enrichedStops, progress, checkins: checkins ?? [] };
  });

export const listMyGeneratedTrails = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: trails, error } = await context.supabase.from("generated_trails").select("id, title, tagline, status, answers, start_date, end_date, created_at, daily_summaries").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error("Your saved trails could not be loaded.");
    const ids = (trails ?? []).map((trail) => trail.id);
    const { data: progress } = ids.length ? await context.supabase.from("generated_trail_progress").select("trail_id, status").eq("user_id", context.userId).in("trail_id", ids) : { data: [] };
    const { data: stops } = ids.length ? await context.supabase.from("generated_trail_stops").select("trail_id, place_id, day_number, place:heritage_sites(state)").in("trail_id", ids) : { data: [] };
    const progressById = new Map((progress ?? []).map((row) => [row.trail_id, row.status]));
    const statesById = new Map<string, Set<string>>();
    for (const stop of stops ?? []) {
      const state = stop.place?.state;
      if (!state) continue;
      const list = statesById.get(stop.trail_id) ?? new Set<string>();
      list.add(state);
      statesById.set(stop.trail_id, list);
    }
    return (trails ?? []).map((trail) => ({ ...trail, progressStatus: progressById.get(trail.id) ?? trail.status, states: [...(statesById.get(trail.id) ?? [])] }));
  });

export const getGeneratedTrailEchoContext = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ trailId: z.string().uuid(), stopId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: trail, error: trailError } = await context.supabase
      .from("generated_trails").select("id, title").eq("id", data.trailId).eq("user_id", context.userId).maybeSingle();
    if (trailError || !trail) return null;
    const { data: stop, error: stopError } = await context.supabase
      .from("generated_trail_stops")
      .select("id, trail_id, place:heritage_sites(name, place, state)")
      .eq("id", data.stopId).eq("trail_id", trail.id).maybeSingle();
    if (stopError || !stop?.place) return null;
    return { trailId: trail.id, trailTitle: trail.title, stopId: stop.id, stopName: stop.place.name, place: stop.place.place, state: stop.place.state };
  });

export const startGeneratedTrail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ trailId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: trail, error } = await supabaseAdmin.from("generated_trails").select("id, status").eq("id", data.trailId).eq("user_id", context.userId).maybeSingle();
    if (error || !trail) throw new Error("Trail not found.");
    if (trail.status === "completed") return { status: "completed" as const };
    const { error: progressError } = await supabaseAdmin.from("generated_trail_progress").update({ status: "in_progress", started_at: new Date().toISOString() }).eq("trail_id", trail.id).eq("user_id", context.userId).eq("status", "assigned");
    if (progressError) throw new Error("The trail could not be started.");
    await supabaseAdmin.from("generated_trails").update({ status: "in_progress" }).eq("id", trail.id).eq("user_id", context.userId);
    return { status: "in_progress" as const };
  });

export const checkInGeneratedTrailStop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ stopId: z.string().uuid(), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("checkin_generated_stop", { _stop_id: data.stopId, _lat: data.lat, _lng: data.lng });
    if (error) throw new Error("Location check-in is temporarily unavailable.");
    const parsed = z.object({ ok: z.boolean(), reason: z.string().optional(), earned: z.number().optional(), balance: z.number().optional(), distance_m: z.number().optional(), required_m: z.number().optional(), trail_complete: z.boolean().optional() }).parse(result);
    return parsed;
  });