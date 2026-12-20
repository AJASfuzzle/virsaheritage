import { z } from "zod";

export const tripAnswersSchema = z.object({
  travelerType: z.enum(["Solo", "Couple", "Friends", "Family with kids", "Family with elders"]),
  travelerCount: z.enum(["1", "2", "3–4", "5–8", "9+"]),
  accessibilityFlag: z.boolean(),
  states: z.array(z.string().trim().min(2).max(80)).max(4),
  suggestStates: z.boolean(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  datesFlexible: z.boolean(),
  startCity: z.string().trim().min(1).max(100),
  vibes: z.array(z.string().max(60)).max(3),
  shoppingDays: z.array(z.number().int().min(1).max(21)).max(21),
  shoppingCategories: z.array(z.string().max(60)).max(7),
  adventureIntensity: z.enum(["Gentle", "Moderate", "Thrilling", ""]).default(""),
  nightActivities: z.array(z.string().max(60)).max(4),
  recognition: z.enum(["Iconic highlights", "A mix", "Hidden gems only"]),
  dayRhythm: z.enum(["Early bird", "Easy mornings", "Afternoon person", "Night owl"]),
  includeRestBreak: z.boolean(),
  pace: z.enum(["Slow", "Balanced", "Packed"]),
  budget: z.enum(["Shoestring", "Comfortable", "Treat myself"]),
  stayStyle: z.string().max(60),
  transport: z.enum(["Hired car with driver", "Trains and buses", "Self-drive or scooter", "Mix of everything", "Mostly walking and autos"]),
  diets: z.array(z.string().max(40)).max(8),
  allergies: z.array(z.string().max(40)).max(5),
  allergyOther: z.string().trim().max(160),
  cuisines: z.array(z.string().max(60)).max(4),
  spice: z.enum(["Mild", "Medium", "Bring the heat"]),
  translationLanguage: z.string().min(2).max(24),
  addLocalPhraseAudio: z.boolean(),
}).superRefine((answers, context) => {
  if (!answers.suggestStates && answers.states.length === 0) {
    context.addIssue({ code: "custom", path: ["states"], message: "Choose at least one state or ask VIRSA to suggest one." });
  }
});

export type TripAnswers = z.infer<typeof tripAnswersSchema>;

export type PlannerPlace = {
  id: string;
  trailSlug: string;
  stopIndex: number;
  name: string;
  place: string;
  lat: number;
  lng: number;
  category: string;
  state: string | null;
  district: string | null;
  tags: string[];
  offbeatScore: number | null;
  avgVisitMinutes: number | null;
  bestTimeOfDay: string | null;
  weeklyOffDays: string[];
  openingHoursNote: string | null;
  dietaryTags: string[];
  allergenTags: string[] | null;
  cuisineTags: string[];
  spiceLevel: string | null;
  priceBand: number | null;
  accessible: boolean | null;
  shoppingCategories: string[];
  verified: boolean;
  sourceKind: string;
  shortHeritageNote: string | null;
  localPhraseId: string | null;
  imageUrl: string | null;
  curatedBlurb: string | null;
};

export type PlannedStop = {
  place: PlannerPlace;
  dayNumber: number;
  stopOrder: number;
  plannedTime: string;
  travelMinutesFromPrevious: number;
  whyItFits: string;
  required: boolean;
  heritageNote: string | null;
  safetyNote: string | null;
  localPhrase: string | null;
};

export type PlannedDay = {
  dayNumber: number;
  date: string;
  state: string | null;
  theme: string;
  totalTravelMinutes: number;
  spendBand: string;
  seasonNote: string;
  stops: PlannedStop[];
};

export type TrailPreview = {
  title: string;
  tagline: string;
  selectedStates: string[];
  days: PlannedDay[];
  warnings: string[];
  fallbackUsed: boolean;
};

const RHYTHM_START_MINUTES: Record<TripAnswers["dayRhythm"], number> = {
  "Early bird": 7 * 60,
  "Easy mornings": 9 * 60 + 30,
  "Afternoon person": 12 * 60 + 30,
  "Night owl": 17 * 60,
};

const DAILY_DISTANCE_CAP_KM: Record<TripAnswers["transport"], number> = {
  "Hired car with driver": 250,
  "Trains and buses": 300,
  "Self-drive or scooter": 220,
  "Mix of everything": 180,
  "Mostly walking and autos": 30,
};

const STOPS_PER_DAY: Record<TripAnswers["pace"], number> = {
  Slow: 3,
  Balanced: 4,
  Packed: 5,
};

export function inclusiveTripDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function validateTripDates(startDate: string, endDate: string, now = new Date()): boolean {
  const days = inclusiveTripDays(startDate, endDate);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  return days >= 1 && days <= 21 && Number.isFinite(start) && start >= today.getTime();
}

export function haversineKm(a: Pick<PlannerPlace, "lat" | "lng">, b: Pick<PlannerPlace, "lat" | "lng">): number {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const value = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function normalized(value: string) {
  return value.trim().toLocaleLowerCase();
}

function scorePlace(place: PlannerPlace, answers: TripAnswers): number {
  let score = place.verified ? 2 : 0;
  const tags = place.tags.map(normalized);
  for (const vibe of answers.vibes) {
    const key = normalized(vibe.replace(/ and /g, " "));
    if (tags.includes(key) || tags.some((tag) => tag.includes(key) || key.includes(tag))) score += 4;
  }
  if (answers.recognition === "Hidden gems only" && place.offbeatScore !== null) score += place.offbeatScore * 10;
  if (answers.recognition === "Iconic highlights" && place.offbeatScore !== null) score += (1 - place.offbeatScore) * 4;
  if (answers.accessibilityFlag && place.accessible === true) score += 8;
  if (answers.shoppingCategories.some((category) => place.shoppingCategories.map(normalized).includes(normalized(category)))) score += 5;
  return score;
}

const FOOD_CATEGORIES = new Set(["restaurant", "street_food", "cafe", "experience"]);
const SHOPPING_CATEGORIES = new Set(["artisan", "workshop", "market"]);

function isFoodPlace(place: PlannerPlace) {
  const placeText = normalized(`${place.name} ${place.place}`);
  const visiblyFoodRelated = /\b(restaurant|food|cooking|cookery|chai|cafe|café|sweets?|dessert|street[- ]food|stall)\b/.test(placeText);
  return visiblyFoodRelated || FOOD_CATEGORIES.has(normalized(place.category).replaceAll(" ", "_"))
    || place.cuisineTags.length > 0 || place.dietaryTags.length > 0;
}

function isShoppingPlace(place: PlannerPlace, requested: string[]) {
  const category = normalized(place.category).replaceAll(" ", "_");
  return SHOPPING_CATEGORIES.has(category)
    && (requested.length === 0 || requested.some((item) => place.shoppingCategories.map(normalized).includes(normalized(item))));
}

function isMarketOpenOnDate(place: PlannerPlace, date: string) {
  if (normalized(place.category) !== "market" || place.weeklyOffDays.length === 0) return true;
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00.000Z`)).toLocaleLowerCase();
  return !place.weeklyOffDays.some((closed) => {
    const day = normalized(closed);
    return day === weekday || day === weekday.slice(0, 3);
  });
}

function foodPlaceMatches(place: PlannerPlace, answers: TripAnswers) {
  if (!isFoodPlace(place)) return true;
  const dietTerms: Record<string, string[]> = {
    "Non-vegetarian": ["nonveg", "non-vegetarian"], Eggetarian: ["egg", "eggetarian"],
    Vegetarian: ["vegetarian", "veg"], Vegan: ["vegan"], Jain: ["jain"],
    Halal: ["halal"], Pescatarian: ["pescatarian"],
  };
  const diets = answers.diets.filter((diet) => diet !== "No preference").flatMap((diet) => dietTerms[diet] ?? [normalized(diet)]);
  const recordedDiets = place.dietaryTags.map(normalized);
  if (diets.length && !diets.some((diet) => recordedDiets.includes(diet))) return false;
  const requestedCuisines = answers.cuisines.filter((cuisine) => cuisine !== "Surprise me").map(normalized);
  const recordedCuisines = place.cuisineTags.map(normalized);
  if (requestedCuisines.length && !requestedCuisines.some((cuisine) => recordedCuisines.includes(cuisine))) return false;
  const requestedAllergens = [
    ...answers.allergies.filter((allergen) => allergen !== "Other").map(normalized),
    ...(answers.allergyOther.trim() ? [normalized(answers.allergyOther)] : []),
  ];
  if (answers.allergies.includes("Other") && !answers.allergyOther.trim()) return false;
  if (requestedAllergens.length) {
    if (place.allergenTags === null) return false;
    const recordedAllergens = place.allergenTags.map(normalized);
    if (requestedAllergens.some((allergen) => recordedAllergens.some((recorded) => recorded.includes(allergen) || allergen.includes(recorded)))) return false;
  }
  return true;
}

function chooseStates(places: PlannerPlace[], answers: TripAnswers): string[] {
  if (!answers.suggestStates) return answers.states;
  const counts = new Map<string, number>();
  for (const place of places) if (place.state) counts.set(place.state, (counts.get(place.state) ?? 0) + 1);
  const suggested = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  return suggested ? [suggested] : [];
}

function nearestFirst(places: PlannerPlace[], startCity: string): PlannerPlace[] {
  const remaining = [...places];
  const city = normalized(startCity);
  let currentIndex = remaining.findIndex((place) => normalized(place.place).includes(city) || normalized(place.name).includes(city));
  if (currentIndex < 0) currentIndex = 0;
  const result: PlannerPlace[] = [];
  let previous: PlannerPlace | null = null;
  while (remaining.length) {
    if (previous) {
      currentIndex = 0;
      for (let index = 1; index < remaining.length; index += 1) {
        if (haversineKm(previous, remaining[index]!) < haversineKm(previous, remaining[currentIndex]!)) currentIndex = index;
      }
    }
    const next = remaining.splice(currentIndex, 1)[0];
    if (next) {
      result.push(next);
      previous = next;
    }
  }
  return result;
}

function timeLabel(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function estimatedTravelMinutes(distanceKm: number, transport: TripAnswers["transport"]): number {
  const speedKph = transport === "Mostly walking and autos" ? 16 : transport === "Trains and buses" ? 38 : 32;
  return Math.round(distanceKm / speedKph * 60);
}

function formatUtcDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function buildTrailPreview(places: PlannerPlace[], answers: TripAnswers, orderedIds?: string[]): TrailPreview {
  const selectedStates = chooseStates(places, answers);
  const daysCount = inclusiveTripDays(answers.startDate, answers.endDate);
  const warnings: string[] = [];
  if (answers.suggestStates && !selectedStates.length) warnings.push("The current VIRSA catalogue has no mapped state suggestions yet.");

  const knownStateSet = new Set(selectedStates.map(normalized));
  let candidates = places.filter((place) => place.state && knownStateSet.has(normalized(place.state)));
  if (answers.accessibilityFlag) candidates = candidates.filter((place) => place.accessible !== false);

  const requestedFoodPreferences = answers.diets.some((diet) => diet !== "No preference")
    || answers.cuisines.some((cuisine) => cuisine !== "Surprise me")
    || answers.allergies.length > 0 || !!answers.allergyOther.trim();
  const missingAllergenEvidence = (answers.allergies.length > 0 || !!answers.allergyOther.trim())
    && candidates.some((place) => isFoodPlace(place) && place.allergenTags === null);
  if (requestedFoodPreferences) {
    const foodPlaces = candidates.filter(isFoodPlace);
    candidates = candidates.filter((place) => foodPlaceMatches(place, answers));
    if (!foodPlaces.some((place) => foodPlaceMatches(place, answers))) {
      warnings.push("No mapped food stop has verified diet, cuisine, and allergen details that match every selected restriction; no food match is claimed.");
    }
  }

  if (answers.recognition === "Hidden gems only" && candidates.every((place) => place.offbeatScore === null)) {
    warnings.push("Hidden-gem ratings have not been verified for these places; the archive order is used instead.");
  }
  if (missingAllergenEvidence) {
    warnings.push("Some food stops lack verified allergen records and were excluded from this itinerary.");
  }
  if (answers.accessibilityFlag && candidates.some((place) => place.accessible === null)) {
    warnings.push("Accessibility details are not recorded for some places; confirm access locally before travelling.");
  }

  if (answers.shoppingCategories.length && !candidates.some((place) => place.shoppingCategories.length)) {
    warnings.push("Shopping categories and market closing days are not verified in the current catalogue.");
  }
  if ((answers.shoppingCategories.length || answers.vibes.includes("Shopping and markets"))
    && !candidates.some((place) => isShoppingPlace(place, answers.shoppingCategories))) {
    warnings.push("No mapped market, artisan, or workshop record matches your shopping choices, so no shopping stop is invented.");
  }
  if (candidates.some((place) => !place.verified)) {
    warnings.push("Some VIRSA archive locations are not independently verified; confirm current details locally.");
  }
  warnings.push("Live weather, event calendars, opening hours, and venue prices are not connected; confirm them before departure.");

  const requestedOrder = orderedIds?.length ? new Map(orderedIds.map((id, index) => [id, index])) : null;
  candidates.sort((a, b) => {
    const ai = requestedOrder?.get(a.id);
    const bi = requestedOrder?.get(b.id);
    if (ai !== undefined || bi !== undefined) return (ai ?? Number.MAX_SAFE_INTEGER) - (bi ?? Number.MAX_SAFE_INTEGER);
    return scorePlace(b, answers) - scorePlace(a, answers) || a.stopIndex - b.stopIndex;
  });

  const maxPerDay = STOPS_PER_DAY[answers.pace];
  const dailyCap = Math.min(DAILY_DISTANCE_CAP_KM[answers.transport], answers.pace === "Slow" ? 120 : answers.pace === "Balanced" ? 220 : 320);
  const parsedStart = Date.parse(`${answers.startDate}T00:00:00.000Z`);
  const plannedDays: PlannedDay[] = [];
  let previous: PlannerPlace | null = null;
  let marketsSkippedForWeeklyClosure = false;
  const used = new Set<string>();

  for (let dayNumber = 1; dayNumber <= daysCount; dayNumber += 1) {
    const dayCandidates = candidates.filter((place) => !used.has(place.id));
    const date = formatUtcDate(new Date(parsedStart + (dayNumber - 1) * 86_400_000));
    const shoppingDay = answers.shoppingDays.includes(dayNumber)
      || (answers.shoppingDays.length === 0 && dayNumber === 1 && answers.vibes.includes("Shopping and markets"));
    const shoppingPreference = answers.vibes.includes("Shopping and markets") || answers.shoppingCategories.length > 0;
    const shoppingCandidates = dayCandidates.filter((place) => isShoppingPlace(place, answers.shoppingCategories));
    const openShoppingCandidates = shoppingCandidates.filter((place) => isMarketOpenOnDate(place, date));
    if (shoppingDay && shoppingCandidates.some((place) => normalized(place.category) === "market" && !isMarketOpenOnDate(place, date))) {
      marketsSkippedForWeeklyClosure = true;
    }
    const nonShoppingCandidates = dayCandidates.filter((place) => !isShoppingPlace(place, []));
    const dayPool = shoppingDay
      ? openShoppingCandidates.length ? [...openShoppingCandidates, ...nonShoppingCandidates] : nonShoppingCandidates
      : shoppingPreference ? nonShoppingCandidates : dayCandidates;
    const dayState = dayPool[0]?.state ?? null;
    const sameState = dayState ? dayPool.filter((place) => place.state === dayState) : [];
    let order = nearestFirst(sameState, dayNumber === 1 ? answers.startCity : "");
    if (shoppingDay && openShoppingCandidates.length) {
      const preferredIds = new Set(openShoppingCandidates.filter((place) => place.state === dayState).map((place) => place.id));
      order = order.sort((a, b) => Number(!preferredIds.has(a.id)) - Number(!preferredIds.has(b.id)));
    }
    order = order.slice(0, maxPerDay);
    let travelTotalKm = 0;
    const selected: PlannerPlace[] = [];
    for (const place of order) {
      const distance = previous ? haversineKm(previous, place) : 0;
      if (travelTotalKm + distance > dailyCap && selected.length > 0) continue;
      travelTotalKm += distance;
      selected.push(place);
      used.add(place.id);
      previous = place;
    }

    let clock = RHYTHM_START_MINUTES[answers.dayRhythm];
    const stops = selected.map((place, index) => {
      const before = index > 0 ? selected[index - 1] : null;
      const travel = before ? estimatedTravelMinutes(haversineKm(before, place), answers.transport) : 0;
      clock += travel;
      const plannedTime = timeLabel(clock);
      clock += Math.max(45, place.avgVisitMinutes ?? 90) + (answers.includeRestBreak && index === 1 ? 60 : 0);
      return {
        place,
        dayNumber,
        stopOrder: index + 1,
        plannedTime,
        travelMinutesFromPrevious: travel,
        whyItFits: place.tags.length ? `Matches your ${answers.vibes[0] ?? "heritage"} interests in ${place.state ?? "this region"}.` : `A real VIRSA catalogue stop in ${place.state ?? "your selected region"}.`,
        required: true,
        heritageNote: place.shortHeritageNote ?? place.curatedBlurb,
        safetyNote: answers.adventureIntensity ? "Confirm conditions and local guidance before outdoor activities." : null,
        localPhrase: null,
      } satisfies PlannedStop;
    });

    plannedDays.push({
      dayNumber,
      date,
      state: dayState,
      theme: selected.length ? `${dayState ?? "India"} · ${answers.vibes[0] ?? "heritage"}` : "Open day · no verified catalogue stops",
      totalTravelMinutes: stops.reduce((total, stop) => total + stop.travelMinutesFromPrevious, 0),
      spendBand: `${answers.budget} · venue prices unavailable`,
      seasonNote: "Forecast and festival dates have not been checked.",
      stops,
    });
  }

  if (!candidates.length) warnings.push("No mapped VIRSA stops are currently recorded for the selected state. No substitute venue has been invented.");
  if (marketsSkippedForWeeklyClosure) warnings.push("A market recorded as closed on your selected shopping day was skipped; no alternate day was invented.");
  if (used.size < candidates.length) warnings.push("Some catalogue stops were left out to respect your pace and estimated travel-distance preference.");

  const title = selectedStates.length ? `${selectedStates.join(" & ")} · Your VIRSA Trail` : "Your VIRSA Trail";
  const tagline = candidates.length
    ? `A ${daysCount}-day plan shaped around ${answers.vibes[0] ?? "your interests"}, using existing VIRSA locations.`
    : "Your answers are saved in this browser; the selected areas need more mapped VIRSA locations.";

  return { title, tagline, selectedStates, days: plannedDays, warnings: [...new Set(warnings)], fallbackUsed: false };
}

export function canMarkGeneratedTrailComplete(requiredStops: number, checkedStops: number): boolean {
  return requiredStops > 0 && checkedStops >= requiredStops;
}